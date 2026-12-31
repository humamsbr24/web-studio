import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Star, Trash2, X } from 'lucide-react';
import { buildZipBlob, exportProjectAsZip, safeUnzipAsync } from './io/ArchiveEngine';
import { formatBytes, getPlatformKind, saveBlobToDevice } from './platform/PlatformAdapter';
import { isTextExtension, safeFileName, sanitizeRelativePath } from './security/SecurityLayer';
import {
  PROJECT_TEMPLATES,
  getStarterProjectFiles,
  getTemplateTitle,
  type ProjectTemplate
} from './services/ProjectTemplates';
import { tr } from './services/i18n';
import { StorageEngine } from './storage/StorageEngine';
import type {
  FavoriteItem,
  Language,
  ProjectMeta,
  RecentItem,
  SectionId,
  StorageStats,
  ThemeMode,
  VirtualFileEntry
} from './types/studio';
import { AppShell } from './ui/components/AppShell';
import { CommandPalette } from './ui/components/CommandPalette';
import { DialogProvider, useDialog } from './ui/components/DialogProvider';
import { OfflineIndicator, PWAUpdateBanner } from './ui/components/PWAHelpers';
import { DashboardView } from './ui/views/DashboardView';
import { FileManagerView } from './ui/views/FileManagerView';

const CodeEditorView = lazy(() =>
  import('./ui/views/CodeEditorView').then((m) => ({ default: m.CodeEditorView }))
);
const WebRuntimeView = lazy(() =>
  import('./ui/views/WebRuntimeView').then((m) => ({ default: m.WebRuntimeView }))
);
const DatabaseManagerView = lazy(() =>
  import('./ui/views/DatabaseManagerView').then((m) => ({ default: m.DatabaseManagerView }))
);
const SpreadsheetView = lazy(() =>
  import('./ui/views/SpreadsheetView').then((m) => ({ default: m.SpreadsheetView }))
);
const DocumentViewerView = lazy(() =>
  import('./ui/views/DocumentViewerView').then((m) => ({ default: m.DocumentViewerView }))
);
const MediaCenterView = lazy(() =>
  import('./ui/views/MediaCenterView').then((m) => ({ default: m.MediaCenterView }))
);
const ArchiveManagerView = lazy(() =>
  import('./ui/views/ArchiveManagerView').then((m) => ({ default: m.ArchiveManagerView }))
);
const AppAnalyzerView = lazy(() =>
  import('./ui/views/AppAnalyzerView').then((m) => ({ default: m.AppAnalyzerView }))
);
const SettingsView = lazy(() =>
  import('./ui/views/SettingsView').then((m) => ({ default: m.SettingsView }))
);

function safeGetStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage restrictions (e.g. Safari Private Browsing)
  }
}

interface AppInnerProps {
  lang: Language;
  setLang: React.Dispatch<React.SetStateAction<Language>>;
  theme: ThemeMode;
  setTheme: React.Dispatch<React.SetStateAction<ThemeMode>>;
}

const AppInner: React.FC<AppInnerProps> = ({ lang, setLang, theme, setTheme }) => {
  const { toast, promptDialog, alertDialog } = useDialog();

  const [section, setSection] = useState<SectionId>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  const [projects, setProjects] = useState<ProjectMeta[]>([]);
  const [activeProject, setActiveProject] = useState<ProjectMeta | null>(null);
  const [entries, setEntries] = useState<VirtualFileEntry[]>([]);
  const [recentItems, setRecentItems] = useState<RecentItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [storageStats, setStorageStats] = useState<StorageStats | null>(null);

  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [editorContent, setEditorContent] = useState<string>('');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const saveTimerRef = useRef<number | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const refreshWorkspace = useCallback(async () => {
    try {
      const [projs, rec, fav, stats] = await Promise.all([
        StorageEngine.listProjects(),
        StorageEngine.listRecent(),
        StorageEngine.listFavorites(),
        StorageEngine.getStorageStats(getPlatformKind())
      ]);
      setProjects(projs);
      setRecentItems(rec);
      setFavorites(fav);
      setStorageStats(stats);
      setStorageError(null);
      return projs;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStorageError(msg);
      return [];
    }
  }, []);

  const initializeWorkspace = useCallback(async () => {
    try {
      await StorageEngine.migrateLegacyProjectsIfNeeded();
      let projs = await refreshWorkspace();
      if (projs.length === 0) {
        const created = await StorageEngine.createProject('My First Project', getStarterProjectFiles());
        projs = await refreshWorkspace();
        setActiveProject(created);
      } else {
        setActiveProject((cur) => cur || projs[0]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStorageError(msg);
    }
  }, [refreshWorkspace]);

  useEffect(() => {
    initializeWorkspace();
  }, [initializeWorkspace]);

  const loadProjectEntries = useCallback(async (proj: ProjectMeta | null) => {
    if (!proj) {
      setEntries([]);
      return;
    }
    try {
      const list = await StorageEngine.listFiles(proj.id);
      setEntries(list);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }, [toast]);

  useEffect(() => {
    loadProjectEntries(activeProject);
  }, [activeProject, loadProjectEntries]);

  const openFileInEditor = async (proj: ProjectMeta, path: string) => {
    try {
      const txt = await StorageEngine.readFileText(proj.id, path);
      if (txt === null) {
        toast(lang === 'ar' ? 'تعذر العثور على الملف' : 'File not found', 'error');
        return;
      }
      setActiveProject(proj);
      setOpenTabs((prev) => (prev.includes(path) ? prev : [...prev, path]));
      setActiveTab(path);
      setEditorContent(txt);
      setSection('editor');
      await StorageEngine.addRecent({
        id: `file:${proj.id}:${path}`,
        kind: 'file',
        name: path.split('/').pop() || path,
        path,
        projectId: proj.id,
        openedAt: Date.now()
      });
      refreshWorkspace();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleOpenProject = async (proj: ProjectMeta) => {
    setActiveProject(proj);
    setOpenTabs([]);
    setActiveTab(null);
    setSection('files');
    try {
      await StorageEngine.addRecent({
        id: `proj:${proj.id}`,
        kind: 'project',
        name: proj.name,
        projectId: proj.id,
        openedAt: Date.now()
      });
      refreshWorkspace();
    } catch {
      // non-fatal
    }
  };

  const handleCreateFromTemplate = async (template: ProjectTemplate) => {
    setTemplateModalOpen(false);
    const defaultName = `${getTemplateTitle(template, lang)}`;
    const name = await promptDialog(tr(lang, 'projectNamePrompt'), defaultName, `Project ${projects.length + 1}`);
    if (!name) return;
    try {
      const created = await StorageEngine.createProject(name.trim(), template.files());
      await refreshWorkspace();
      await handleOpenProject(created);
      toast(lang === 'ar' ? 'تم إنشاء المشروع بنجاح' : 'Project created', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleToggleFavoriteProject = async (proj: ProjectMeta) => {
    try {
      const added = await StorageEngine.toggleFavorite({
        id: `proj:${proj.id}`,
        kind: 'project',
        name: proj.name,
        projectId: proj.id,
        addedAt: Date.now()
      });
      await refreshWorkspace();
      toast(
        added
          ? lang === 'ar' ? 'أُضيف للمفضلة' : 'Added to favorites'
          : lang === 'ar' ? 'أُزيل من المفضلة' : 'Removed from favorites',
        'info'
      );
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleToggleFavoriteFile = async (entry: VirtualFileEntry) => {
    if (!activeProject) return;
    try {
      const added = await StorageEngine.toggleFavorite({
        id: `file:${activeProject.id}:${entry.path}`,
        kind: 'file',
        name: entry.name,
        path: entry.path,
        projectId: activeProject.id,
        addedAt: Date.now()
      });
      await refreshWorkspace();
      toast(
        added
          ? lang === 'ar' ? 'أُضيف الملف للمفضلة' : 'File starred'
          : lang === 'ar' ? 'أُزيل الملف من المفضلة' : 'File unstarred',
        'info'
      );
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleOpenRecent = async (item: RecentItem) => {
    if (item.kind === 'database') {
      setSection('database');
      return;
    }
    const targetProj = projects.find((p) => p.id === item.projectId);
    if (!targetProj) {
      toast(lang === 'ar' ? 'المشروع لم يعد موجوداً' : 'Project no longer exists', 'error');
      return;
    }
    if (item.kind === 'file' && item.path) {
      await openFileInEditor(targetProj, item.path);
    } else {
      await handleOpenProject(targetProj);
    }
  };

  const handleOpenFavorite = async (item: FavoriteItem) => {
    const targetProj = projects.find((p) => p.id === item.projectId);
    if (!targetProj) {
      toast(lang === 'ar' ? 'المشروع لم يعد موجوداً' : 'Project no longer exists', 'error');
      return;
    }
    if (item.kind === 'file' && item.path) {
      await openFileInEditor(targetProj, item.path);
    } else {
      await handleOpenProject(targetProj);
    }
  };

  const handleImportFiles = async (files: FileList) => {
    try {
      for (const file of Array.from(files)) {
        if (/\.zip$/i.test(file.name)) {
          const buf = new Uint8Array(await file.arrayBuffer());
          const unpacked = await safeUnzipAsync(buf);
          const created = await StorageEngine.createProject(file.name.replace(/\.zip$/i, '') || 'Imported ZIP', unpacked);
          await refreshWorkspace();
          await handleOpenProject(created);
          toast(lang === 'ar' ? `تم استيراد ${file.name}` : `Imported ${file.name}`, 'success');
        } else {
          const target = activeProject || (await StorageEngine.createProject(file.name.replace(/\.[^.]+$/, '') || 'Imported'));
          const content = isTextExtension(file.name) ? await file.text() : file;
          await StorageEngine.writeFile(target.id, file.name, content);
          await refreshWorkspace();
          setActiveProject(target);
          await loadProjectEntries(target);
          setSection('files');
          toast(lang === 'ar' ? `تم استيراد ${file.name}` : `Imported ${file.name}`, 'success');
        }
      }
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleRestoreBackup = async (file: File) => {
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const unpacked = await safeUnzipAsync(buf);
      const grouped = new Map<string, Record<string, Uint8Array | string>>();

      for (const [fullPath, data] of Object.entries(unpacked)) {
        const slash = fullPath.indexOf('/');
        if (slash <= 0) {
          const fallback = grouped.get('Restored Backup') || {};
          fallback[fullPath] = data;
          grouped.set('Restored Backup', fallback);
        } else {
          const projName = fullPath.slice(0, slash);
          const relPath = fullPath.slice(slash + 1);
          const bucket = grouped.get(projName) || {};
          bucket[relPath] = data;
          grouped.set(projName, bucket);
        }
      }

      let restored = 0;
      for (const [projName, filesMap] of grouped.entries()) {
        await StorageEngine.createProject(projName, filesMap);
        restored++;
      }
      await refreshWorkspace();
      toast(
        lang === 'ar'
          ? `تمت استعادة ${restored} مشروع من النسخة الاحتياطية`
          : `Restored ${restored} project(s) from backup`,
        'success'
      );
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleOpenLocalFolder = async () => {
    if (!('showDirectoryPicker' in window)) {
      await alertDialog(
        tr(lang, 'openFolder'),
        lang === 'ar'
          ? 'متصفحك الحالي لا يدعم فتح المجلدات مباشرة — استخدم استيراد الملفات أو ملف ZIP.'
          : 'Your browser does not support direct folder picking — use Import Files or ZIP.'
      );
      return;
    }
    try {
      // @ts-expect-error File System Access API
      const dirHandle = await window.showDirectoryPicker();
      const proj = await StorageEngine.createProject(dirHandle.name || 'Local Folder');
      const walk = async (handle: FileSystemDirectoryHandle, prefix = '') => {
        for await (const [name, child] of (handle as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }).entries()) {
          if (name === 'node_modules' || name === '.git') continue;
          const rel = prefix ? `${prefix}/${name}` : name;
          if (child.kind === 'directory') {
            await walk(child as FileSystemDirectoryHandle, rel);
          } else {
            const f = await (child as FileSystemFileHandle).getFile();
            await StorageEngine.writeFile(proj.id, rel, f);
          }
        }
      };
      await walk(dirHandle);
      await refreshWorkspace();
      await handleOpenProject(proj);
      toast(lang === 'ar' ? 'تم استيراد المجلد المحلي' : 'Local folder imported', 'success');
    } catch {
      // user cancelled
    }
  };

  const handleChangeEditorContent = (path: string, value: string) => {
    if (!activeProject) return;
    setEditorContent(value);
    setSaveStatus('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await StorageEngine.writeFile(activeProject.id, path, value);
        setSaveStatus('saved');
        loadProjectEntries(activeProject);
        refreshWorkspace();
      } catch (err) {
        setStorageError((err as Error).message);
        toast(lang === 'ar' ? 'فشل حفظ الملف محلياً' : 'Failed to save locally', 'error');
      }
    }, 450);
  };

  const usagePct =
    storageStats && storageStats.quotaBytes > 0 ? (storageStats.usageBytes / storageStats.quotaBytes) * 100 : 0;
  const storageLabel = storageStats ? `${formatBytes(storageStats.usageBytes)}` : '—';

  return (
    <>
      <input
        ref={importInputRef}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) handleImportFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <AppShell
        activeSection={section}
        onSelectSection={setSection}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        storagePercent={usagePct}
        storageLabel={storageLabel}
        onOpenCommandPalette={() => setPaletteOpen(true)}
      >
        {storageError && (
          <div
            className="ws-card"
            style={{
              marginBottom: 12,
              borderColor: 'var(--danger)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '10px 14px',
              fontSize: 13
            }}
          >
            <span style={{ color: 'var(--danger)' }}>
              {lang === 'ar' ? `تنبيه التخزين المحلي: ${storageError}` : `Local storage error: ${storageError}`}
            </span>
            <button type="button" className="ws-btn" style={{ height: 30 }} onClick={initializeWorkspace}>
              <RefreshCw size={13} />
              {lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
            </button>
          </div>
        )}

        <Suspense
          fallback={
            <div className="ws-card" style={{ textAlign: 'center', padding: 32, color: 'var(--fg-muted)' }}>
              {lang === 'ar' ? 'جارٍ تحميل الوحدة...' : 'Loading module...'}
            </div>
          }
        >
          {section === 'dashboard' && (
            <DashboardView
              lang={lang}
              projects={projects}
              recentItems={recentItems}
              favorites={favorites}
              storageStats={storageStats}
              searchQuery={searchQuery}
              onCreateProject={() => setTemplateModalOpen(true)}
              onImportFiles={() => importInputRef.current?.click()}
              onOpenLocalFolder={handleOpenLocalFolder}
              onOpenDatabase={() => setSection('database')}
              onOpenProject={handleOpenProject}
              onRunProject={(p) => {
                setActiveProject(p);
                setSection('runtime');
              }}
              onToggleFavoriteProject={handleToggleFavoriteProject}
              onOpenRecent={handleOpenRecent}
              onOpenFavorite={handleOpenFavorite}
              onNavigate={setSection}
            />
          )}

          {section === 'files' && (
            <FileManagerView
              lang={lang}
              project={activeProject}
              entries={entries}
              searchQuery={searchQuery}
              favoriteIds={favoriteIds}
              onToggleFavoriteFile={handleToggleFavoriteFile}
              onOpenFile={(entry) => {
                if (!activeProject) return;
                if (isTextExtension(entry.path)) {
                  openFileInEditor(activeProject, entry.path);
                } else {
                  StorageEngine.readFileBlob(activeProject.id, entry.path).then((b) => {
                    if (b) saveBlobToDevice(b, entry.name);
                  });
                }
              }}
              onCreateFile={async (path) => {
                if (!activeProject) return;
                const clean = sanitizeRelativePath(path);
                await StorageEngine.writeFile(activeProject.id, clean, '');
                await loadProjectEntries(activeProject);
                openFileInEditor(activeProject, clean);
              }}
              onCreateFolder={async (path) => {
                if (!activeProject) return;
                const clean = sanitizeRelativePath(path);
                await StorageEngine.writeFile(activeProject.id, `${clean}/.keep`, '');
                await loadProjectEntries(activeProject);
              }}
              onRenameEntry={async (entry) => {
                if (!activeProject) return;
                const nextName = await promptDialog(tr(lang, 'renamePrompt'), entry.path);
                if (!nextName || nextName === entry.path) return;
                const clean = sanitizeRelativePath(nextName);
                const blob = await StorageEngine.readFileBlob(activeProject.id, entry.path);
                if (blob) {
                  await StorageEngine.writeFile(activeProject.id, clean, blob);
                  await StorageEngine.deleteFile(activeProject.id, entry.path);
                  await loadProjectEntries(activeProject);
                  toast(lang === 'ar' ? 'تمت إعادة التسمية' : 'Renamed', 'success');
                }
              }}
              onDeleteEntries={async (paths) => {
                if (!activeProject) return;
                for (const p of paths) {
                  await StorageEngine.deleteFile(activeProject.id, p);
                }
                await loadProjectEntries(activeProject);
                await refreshWorkspace();
                toast(lang === 'ar' ? 'تم الحذف' : 'Deleted', 'info');
              }}
              onCopyEntry={async (entry) => {
                if (!activeProject) return;
                const blob = await StorageEngine.readFileBlob(activeProject.id, entry.path);
                if (blob) {
                  await StorageEngine.writeFile(activeProject.id, `copy_${entry.path}`, blob);
                  await loadProjectEntries(activeProject);
                  toast(lang === 'ar' ? 'تم النسخ' : 'Copied', 'success');
                }
              }}
              onUploadFiles={async (files, targetDir) => {
                if (!activeProject) return;
                for (const f of Array.from(files)) {
                  const dest = targetDir ? `${targetDir}/${f.name}` : f.name;
                  await StorageEngine.writeFile(activeProject.id, dest, f);
                }
                await loadProjectEntries(activeProject);
                await refreshWorkspace();
                toast(lang === 'ar' ? 'تم رفع الملفات' : 'Files uploaded', 'success');
              }}
              onExportZip={async () => {
                if (!activeProject) return;
                const blob = await exportProjectAsZip(activeProject.id);
                await saveBlobToDevice(blob, `${safeFileName(activeProject.name)}.zip`);
              }}
              onExportSingle={async (entry) => {
                if (!activeProject) return;
                const blob = await StorageEngine.readFileBlob(activeProject.id, entry.path);
                if (blob) await saveBlobToDevice(blob, entry.name);
              }}
              onRunProject={() => setSection('runtime')}
            />
          )}

          {section === 'editor' && (
            <CodeEditorView
              lang={lang}
              theme={theme}
              openTabs={openTabs}
              activeTab={activeTab}
              content={editorContent}
              saveStatus={saveStatus}
              onSelectTab={(p) => activeProject && openFileInEditor(activeProject, p)}
              onCloseTab={(p) => {
                const next = openTabs.filter((x) => x !== p);
                setOpenTabs(next);
                if (activeTab === p) {
                  const nextActive = next[next.length - 1] || null;
                  if (nextActive && activeProject) {
                    openFileInEditor(activeProject, nextActive);
                  } else {
                    setActiveTab(null);
                    setEditorContent('');
                  }
                }
              }}
              onChangeContent={handleChangeEditorContent}
              onRun={() => setSection('runtime')}
            />
          )}

          {section === 'runtime' && <WebRuntimeView lang={lang} project={activeProject} />}

          {section === 'database' && (
            <DatabaseManagerView
              lang={lang}
              onRecordRecentDb={(name, engine) => {
                StorageEngine.addRecent({
                  id: `db:${name}`,
                  kind: 'database',
                  name,
                  meta: engine,
                  openedAt: Date.now()
                }).then(() => refreshWorkspace());
              }}
            />
          )}

          {section === 'spreadsheet' && <SpreadsheetView lang={lang} />}
          {section === 'documents' && <DocumentViewerView lang={lang} />}
          {section === 'media' && <MediaCenterView lang={lang} />}

          {section === 'archives' && (
            <ArchiveManagerView
              lang={lang}
              onImportAsProject={async (name, files) => {
                const created = await StorageEngine.createProject(name, files);
                await refreshWorkspace();
                await handleOpenProject(created);
              }}
            />
          )}

          {section === 'analyzer' && <AppAnalyzerView lang={lang} />}

          {section === 'recent' && (
            <div className="ws-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <strong style={{ fontSize: 15 }}>{tr(lang, 'recent')}</strong>
              {recentItems.length === 0 ? (
                <div style={{ color: 'var(--fg-muted)', fontSize: 13 }}>{tr(lang, 'noRecent')}</div>
              ) : (
                recentItems.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleOpenRecent(r)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)',
                      cursor: 'pointer',
                      textAlign: 'start'
                    }}
                  >
                    <strong>{r.name}</strong>
                    <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
                      {r.kind} · {new Date(r.openedAt).toLocaleString(lang)}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}

          {section === 'favorites' && (
            <div className="ws-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <strong style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Star size={16} color="var(--warning)" />
                {tr(lang, 'favorites')}
              </strong>
              {favorites.length === 0 ? (
                <div style={{ color: 'var(--fg-muted)', fontSize: 13 }}>{tr(lang, 'noFavorites')}</div>
              ) : (
                favorites.map((f) => (
                  <div
                    key={f.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)',
                      gap: 10
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenFavorite(f)}
                      style={{ flex: 1, border: 0, background: 'transparent', textAlign: 'start', cursor: 'pointer', padding: 0 }}
                    >
                      <strong>{f.name}</strong>
                      <div style={{ fontSize: 11.5, color: 'var(--fg-muted)' }}>{f.path || f.kind}</div>
                    </button>
                    <button
                      type="button"
                      className="ws-icon-btn"
                      style={{ width: 30, height: 30, color: 'var(--danger)' }}
                      onClick={async () => {
                        await StorageEngine.toggleFavorite(f);
                        await refreshWorkspace();
                      }}
                      title={tr(lang, 'delete')}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {section === 'settings' && (
            <SettingsView
              lang={lang}
              theme={theme}
              storageStats={storageStats}
              onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
              onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              onRequestPersist={async () => {
                const ok = await StorageEngine.requestPersistence();
                await refreshWorkspace();
                toast(
                  ok
                    ? lang === 'ar' ? 'تم تفعيل التخزين الدائم' : 'Persistent storage enabled'
                    : lang === 'ar' ? 'المتصفح لم يمنح التخزين الدائم' : 'Persistence not granted',
                  ok ? 'success' : 'info'
                );
              }}
              onExportBackup={async () => {
                const bundle: Record<string, Uint8Array | string> = {};
                for (const p of projects) {
                  const files = await StorageEngine.exportProjectMap(p.id);
                  for (const [k, v] of Object.entries(files)) {
                    bundle[`${safeFileName(p.name)}/${k}`] = v;
                  }
                }
                await saveBlobToDevice(buildZipBlob(bundle), `web-studio-backup-${Date.now()}.zip`);
                toast(lang === 'ar' ? 'تم تصدير النسخة الاحتياطية' : 'Backup exported', 'success');
              }}
              onRestoreBackup={handleRestoreBackup}
            />
          )}
        </Suspense>
      </AppShell>

      {/* Template Picker Modal */}
      {templateModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 130,
            background: 'rgba(0,0,0,0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => setTemplateModalOpen(false)}
        >
          <div
            className="ws-card"
            style={{ width: '100%', maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 12 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 16 }}>
                {lang === 'ar' ? 'اختر قالب المشروع الجديد' : 'Choose a Project Template'}
              </strong>
              <button
                type="button"
                className="ws-icon-btn"
                style={{ width: 30, height: 30 }}
                onClick={() => setTemplateModalOpen(false)}
              >
                <X size={14} />
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
              {PROJECT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleCreateFromTemplate(tpl)}
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    border: '1px solid var(--border)',
                    background: 'var(--bg-elevated)',
                    textAlign: 'start',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4
                  }}
                >
                  <strong style={{ fontSize: 14, color: 'var(--primary)' }}>
                    {getTemplateTitle(tpl, lang)}
                  </strong>
                  <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
                    {lang === 'ar' ? tpl.descAr : tpl.descEn}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        lang={lang}
        projects={projects}
        entries={entries}
        onNavigate={setSection}
        onOpenProject={handleOpenProject}
        onOpenFile={(path) => activeProject && openFileInEditor(activeProject, path)}
        onCreateProject={() => setTemplateModalOpen(true)}
        onImportFiles={() => importInputRef.current?.click()}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
      />

      <PWAUpdateBanner lang={lang} />
      <OfflineIndicator lang={lang} />
    </>
  );
};

export const App: React.FC = () => {
  const [lang, setLang] = useState<Language>(() => (safeGetStorage('wsLang') as Language) || 'ar');
  const [theme, setTheme] = useState<ThemeMode>(() => (safeGetStorage('wsTheme') as ThemeMode) || 'dark');

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    safeSetStorage('wsLang', lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    safeSetStorage('wsTheme', theme);
  }, [theme]);

  return (
    <DialogProvider lang={lang}>
      <AppInner lang={lang} setLang={setLang} theme={theme} setTheme={setTheme} />
    </DialogProvider>
  );
};
