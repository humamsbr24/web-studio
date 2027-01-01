import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { buildZipBlob, exportProjectAsZip, unpackSmartZipAsync } from './io/ArchiveEngine';
import { getPlatformKind, saveBlobToDevice } from './platform/PlatformAdapter';
import {
  isLikelyTextBlob,
  isTextExtension,
  safeFileName,
  sanitizeRelativePath
} from './security/SecurityLayer';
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
import { ErrorBoundary } from './ui/components/ErrorBoundary';
import { OfflineIndicator, PWAUpdateBanner } from './ui/components/PWAHelpers';
import { DashboardView } from './ui/views/DashboardView';
import { FileManagerView } from './ui/views/FileManagerView';

const CodeEditorView = lazy(() =>
  import('./ui/views/CodeEditorView').then((m) => ({ default: m.CodeEditorView }))
);
const WebRuntimeView = lazy(() =>
  import('./ui/views/WebRuntimeView').then((m) => ({ default: m.WebRuntimeView }))
);
const ConvertView = lazy(() =>
  import('./ui/views/ConvertView').then((m) => ({ default: m.ConvertView }))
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
  const { toast, promptDialog } = useDialog();

  const [section, setSection] = useState<SectionId>('projects');
  const [searchQuery, setSearchQuery] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  const [projects, setProjects] = useState<ProjectMeta[]>([]);
  const [activeProject, setActiveProject] = useState<ProjectMeta | null>(null);
  const [runtimeEntryPoint, setRuntimeEntryPoint] = useState<string | undefined>(undefined);
  const [entries, setEntries] = useState<VirtualFileEntry[]>([]);
  const [recentItems, setRecentItems] = useState<RecentItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [storageStats, setStorageStats] = useState<StorageStats | null>(null);

  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [editorContent, setEditorContent] = useState<string>('');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const saveTimerRef = useRef<number | null>(null);
  const pendingEditRef = useRef<{ projectId: string; path: string; value: string } | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);

  const editableProjectFiles = useMemo(
    () =>
      entries
        .filter((e) => !e.isDir && isTextExtension(e.path))
        .map((e) => e.path),
    [entries]
  );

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

  const loadProjectEntries = useCallback(
    async (proj: ProjectMeta | null): Promise<VirtualFileEntry[]> => {
      if (!proj) {
        setEntries([]);
        return [];
      }
      try {
        const list = await StorageEngine.listFiles(proj.id);
        setEntries(list);
        return list;
      } catch (err) {
        toast((err as Error).message, 'error');
        return [];
      }
    },
    [toast]
  );

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingEditRef.current;
    if (pending) {
      pendingEditRef.current = null;
      await StorageEngine.writeFile(pending.projectId, pending.path, pending.value);
      setSaveStatus('saved');
    }
  }, []);

  const openFileInEditor = useCallback(
    async (proj: ProjectMeta, path: string, switchToEditor = true) => {
      try {
        await flushPendingSave();
        const blob = await StorageEngine.readFileBlob(proj.id, path);
        if (!blob) {
          toast(lang === 'ar' ? 'تعذر العثور على الملف' : 'File not found', 'error');
          return;
        }
        const txt = await blob.text();
        setActiveProject(proj);
        setOpenTabs((prev) => (prev.includes(path) ? prev : [...prev, path]));
        setActiveTab(path);
        setEditorContent(txt);
        if (switchToEditor) setSection('editor');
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
    },
    [flushPendingSave, lang, refreshWorkspace, toast]
  );

  const preloadBestEditableFile = useCallback(
    async (proj: ProjectMeta, projEntries?: VirtualFileEntry[]) => {
      try {
        const list = projEntries || (await StorageEngine.listFiles(proj.id));
        const textEntries = list.filter(
          (e) =>
            !e.isDir &&
            isTextExtension(e.path) &&
            e.size <= 250 * 1024 &&
            !/(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$|\.min\.(js|css)$/i.test(e.path)
        );
        const textFiles = textEntries.map((e) => e.path);
        if (textFiles.length === 0) {
          setOpenTabs([]);
          setActiveTab(null);
          setEditorContent('');
          return;
        }
        const preferred =
          (proj.entryPoint && textFiles.includes(proj.entryPoint) ? proj.entryPoint : null) ||
          ['src/App.tsx', 'src/main.tsx', 'index.html', 'src/index.ts', 'app.js', 'main.py'].find((p) =>
            textFiles.includes(p)
          ) ||
          textFiles[0];
        const txt = await StorageEngine.readFileText(proj.id, preferred);
        if (txt !== null) {
          setOpenTabs([preferred]);
          setActiveTab(preferred);
          setEditorContent(txt);
        }
      } catch {
        setOpenTabs([]);
        setActiveTab(null);
        setEditorContent('');
      }
    },
    []
  );

  const activeProjectIdRef = useRef<string | null>(null);
  activeProjectIdRef.current = activeProject?.id || null;

  const initializeWorkspace = useCallback(async () => {
    try {
      await StorageEngine.migrateLegacyProjectsIfNeeded();
      let projs = await refreshWorkspace();
      if (projs.length === 0) {
        const created = await StorageEngine.createProject('Starter App', getStarterProjectFiles());
        projs = await refreshWorkspace();
        setActiveProject(created);
        setRuntimeEntryPoint(created.entryPoint);
        await preloadBestEditableFile(created);
      } else {
        const current = projs.find((p) => p.id === activeProjectIdRef.current) || projs[0];
        if (current) {
          setActiveProject(current);
          setRuntimeEntryPoint(current.entryPoint);
          await preloadBestEditableFile(current);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStorageError(msg);
    }
  }, [preloadBestEditableFile, refreshWorkspace]);

  useEffect(() => {
    initializeWorkspace();
  }, [initializeWorkspace]);

  useEffect(() => {
    loadProjectEntries(activeProject);
  }, [activeProject, loadProjectEntries]);

  const handleOpenProject = async (proj: ProjectMeta, targetSection: SectionId = 'files') => {
    await flushPendingSave();
    setActiveProject(proj);
    setRuntimeEntryPoint(proj.entryPoint);
    const list = await loadProjectEntries(proj);
    await preloadBestEditableFile(proj, list);
    setSection(targetSection);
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

  const handleRunProject = async (proj: ProjectMeta, specificEntry?: string) => {
    await flushPendingSave();
    setActiveProject(proj);
    setRuntimeEntryPoint(specificEntry || proj.entryPoint);
    setSection('run');
  };

  const handleCreateFromTemplate = async (template: ProjectTemplate) => {
    setTemplateModalOpen(false);
    const defaultName = `${getTemplateTitle(template, lang)}`;
    const name = await promptDialog(tr(lang, 'projectNamePrompt'), defaultName, `Project ${projects.length + 1}`);
    if (!name) return;
    try {
      const created = await StorageEngine.createProject(name.trim(), template.files());
      await refreshWorkspace();
      await handleOpenProject(created, 'editor');
      toast(lang === 'ar' ? 'تم إنشاء المشروع بنجاح' : 'Project created', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const importZipsCore = async (zipFiles: File[], autoRunFirst: boolean) => {
    const t0 = performance.now();
    const createdProjects: ProjectMeta[] = [];

    for (const file of zipFiles) {
      const buf = new Uint8Array(await file.arrayBuffer());
      const bundles = await unpackSmartZipAsync(buf, file.name);
      for (const bundle of bundles) {
        const created = await StorageEngine.createProject(bundle.name, bundle.files);
        createdProjects.push(created);
      }
    }

    await refreshWorkspace();
    const primary = createdProjects[createdProjects.length - 1];
    if (primary) {
      setActiveProject(primary);
      setRuntimeEntryPoint(primary.entryPoint);
      const list = await loadProjectEntries(primary);
      await preloadBestEditableFile(primary, list);
      if (autoRunFirst && primary.entryPoint) {
        setSection('run');
      } else {
        setSection('files');
      }
    }

    const ms = Math.round(performance.now() - t0);
    const totalFiles = createdProjects.reduce((acc, p) => acc + p.fileCount, 0);
    toast(
      lang === 'ar'
        ? `تم استرداد ${createdProjects.length} مشروع (${totalFiles} ملف) في ${ms}ms`
        : `Imported ${createdProjects.length} project(s) (${totalFiles} files) in ${ms}ms`,
      'success'
    );
  };

  const handleImportZipsAndRun = async (files: FileList) => {
    try {
      await importZipsCore(Array.from(files), true);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleImportFiles = async (files: FileList, targetDir = '') => {
    try {
      const list = Array.from(files);
      const zips = list.filter((f) => /\.zip$/i.test(f.name));
      const nonZips = list.filter((f) => !/\.zip$/i.test(f.name));

      if (zips.length > 0) {
        await importZipsCore(zips, nonZips.length === 0);
      }

      if (nonZips.length > 0) {
        const target =
          activeProject ||
          (await StorageEngine.createProject(nonZips[0]?.name.replace(/\.[^.]+$/, '') || 'Imported'));
        const batch: Record<string, string | Blob> = {};
        for (const file of nonZips) {
          const dest = targetDir ? `${targetDir}/${file.name}` : file.name;
          batch[dest] = isTextExtension(file.name) ? await file.text() : file;
        }
        await StorageEngine.writeFilesBatch(target.id, batch);
        await refreshWorkspace();
        setActiveProject(target);
        const updated = await loadProjectEntries(target);
        await preloadBestEditableFile(target, updated);
        setSection('files');
        toast(
          lang === 'ar' ? `تم استيراد ${nonZips.length} ملف` : `Imported ${nonZips.length} file(s)`,
          'success'
        );
      }
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleRestoreBackup = async (files: FileList) => {
    try {
      await importZipsCore(Array.from(files), false);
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
        added ? (lang === 'ar' ? 'أُضيف للمفضلة' : 'Starred') : lang === 'ar' ? 'أُزيل من المفضلة' : 'Unstarred',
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
        added ? (lang === 'ar' ? 'أُضيف للمفضلة' : 'File starred') : lang === 'ar' ? 'أُزيل من المفضلة' : 'File unstarred',
        'info'
      );
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleOpenRecent = async (item: RecentItem) => {
    const targetProj = projects.find((p) => p.id === item.projectId);
    if (!targetProj) {
      toast(lang === 'ar' ? 'المشروع غير موجود' : 'Project not found', 'error');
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
      toast(lang === 'ar' ? 'المشروع غير موجود' : 'Project not found', 'error');
      return;
    }
    if (item.kind === 'file' && item.path) {
      await openFileInEditor(targetProj, item.path);
    } else {
      await handleOpenProject(targetProj);
    }
  };

  const handleChangeEditorContent = (path: string, value: string) => {
    if (!activeProject) return;
    setEditorContent(value);
    setSaveStatus('saving');
    pendingEditRef.current = { projectId: activeProject.id, path, value };
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await flushPendingSave();
        loadProjectEntries(activeProject);
        refreshWorkspace();
      } catch (err) {
        setStorageError((err as Error).message);
        toast(lang === 'ar' ? 'فشل الحفظ المحلي' : 'Failed to save locally', 'error');
      }
    }, 300);
  };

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
        onSelectSection={async (next) => {
          try {
            await flushPendingSave();
            if (next === 'editor' && activeProject && !activeTab) {
              await preloadBestEditableFile(activeProject, entries);
            }
          } catch (err) {
            toast((err as Error).message, 'error');
          }
          setSection(next);
        }}
        lang={lang}
        activeProjectName={activeProject?.name}
        onOpenCommandPalette={() => setPaletteOpen(true)}
      >
        {storageError && (
          <div
            className="ws-card"
            style={{
              marginBottom: 10,
              borderColor: 'var(--danger)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '8px 12px',
              fontSize: 12.5
            }}
          >
            <span style={{ color: 'var(--danger)' }}>{storageError}</span>
            <button type="button" className="ws-btn sm" onClick={initializeWorkspace}>
              <RefreshCw size={13} />
              {lang === 'ar' ? 'إعادة' : 'Retry'}
            </button>
          </div>
        )}

        <Suspense
          fallback={
            <div className="ws-card" style={{ textAlign: 'center', padding: 28, color: 'var(--fg-muted)' }}>
              {lang === 'ar' ? 'جارٍ التحميل...' : 'Loading...'}
            </div>
          }
        >
          {section === 'projects' && (
            <DashboardView
              lang={lang}
              projects={projects}
              activeProjectId={activeProject?.id}
              recentItems={recentItems}
              favorites={favorites}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onCreateProject={() => setTemplateModalOpen(true)}
              onImportZipsAndRun={handleImportZipsAndRun}
              onImportFiles={() => importInputRef.current?.click()}
              onOpenProject={(p) => handleOpenProject(p, 'files')}
              onEditProject={(p) => handleOpenProject(p, 'editor')}
              onRunProject={(p) => handleRunProject(p)}
              onExportProjectZip={async (p) => {
                const blob = await exportProjectAsZip(p.id);
                await saveBlobToDevice(blob, `${safeFileName(p.name)}.zip`);
              }}
              onDeleteProject={async (p) => {
                await StorageEngine.deleteProject(p.id);
                const nextProjs = await refreshWorkspace();
                if (activeProject?.id === p.id) {
                  setActiveProject(nextProjs[0] || null);
                  setOpenTabs([]);
                  setActiveTab(null);
                  setEditorContent('');
                }
                toast(lang === 'ar' ? 'تم حذف المشروع' : 'Project deleted', 'info');
              }}
              onToggleFavoriteProject={handleToggleFavoriteProject}
              onOpenRecent={handleOpenRecent}
              onOpenFavorite={handleOpenFavorite}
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
              onOpenFile={async (entry) => {
                if (!activeProject) return;
                if (isTextExtension(entry.path)) {
                  await openFileInEditor(activeProject, entry.path);
                  return;
                }
                const blob = await StorageEngine.readFileBlob(activeProject.id, entry.path);
                if (!blob) return;
                if (await isLikelyTextBlob(blob)) {
                  await openFileInEditor(activeProject, entry.path);
                } else {
                  await saveBlobToDevice(blob, entry.name);
                }
              }}
              onRunEntry={(entry) => {
                if (!activeProject) return;
                handleRunProject(activeProject, entry.path);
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
              onUploadFiles={async (files, targetDir) => {
                await handleImportFiles(files, targetDir);
              }}
              onExportZip={async () => {
                if (!activeProject) return;
                const blob = await exportProjectAsZip(activeProject.id);
                await saveBlobToDevice(blob, `${safeFileName(activeProject.name)}.zip`);
              }}
              onRunProject={() => activeProject && handleRunProject(activeProject)}
            />
          )}

          {section === 'editor' && (
            <ErrorBoundary>
              <CodeEditorView
                lang={lang}
                theme={theme}
                projectFiles={editableProjectFiles}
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
                onSaveNow={async () => {
                  await flushPendingSave();
                  if (activeProject) {
                    loadProjectEntries(activeProject);
                    refreshWorkspace();
                  }
                  toast(tr(lang, 'saved'), 'success');
                }}
                onRun={async () => {
                  await flushPendingSave();
                  const targetEntry =
                    activeTab && /\.(html?|tsx|ts|jsx|js|mjs|svg|md|markdown|json)$/i.test(activeTab)
                      ? activeTab
                      : activeProject?.entryPoint;
                  if (activeProject) handleRunProject(activeProject, targetEntry);
                }}
              />
            </ErrorBoundary>
          )}

          {section === 'run' && (
            <WebRuntimeView
              lang={lang}
              project={activeProject}
              entryPoint={runtimeEntryPoint}
              onChangeEntryPoint={(entry) => setRuntimeEntryPoint(entry)}
            />
          )}

          {section === 'convert' && (
            <ConvertView
              lang={lang}
              activeProject={activeProject}
              onSaveToProject={async (fileName, blob) => {
                if (!activeProject) return;
                const clean = sanitizeRelativePath(fileName);
                await StorageEngine.writeFile(
                  activeProject.id,
                  clean,
                  isTextExtension(clean) ? await blob.text() : blob
                );
                await loadProjectEntries(activeProject);
                await refreshWorkspace();
                toast(
                  lang === 'ar' ? `تم الحفظ في ${activeProject.name}` : `Saved to ${activeProject.name}`,
                  'success'
                );
              }}
            />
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
                    : lang === 'ar' ? 'التخزين الدائم غير متاح في هذا الوضع' : 'Persistence not granted',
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

        {/* Template Picker Modal */}
        {templateModalOpen && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 130,
              background: 'rgba(0,0,0,0.65)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 14
            }}
            onClick={() => setTemplateModalOpen(false)}
          >
            <div
              className="ws-card"
              style={{ width: '100%', maxWidth: 360, maxHeight: '80dvh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 15 }}>
                  {lang === 'ar' ? 'اختر نوع المشروع' : 'Choose Project Template'}
                </strong>
                <button
                  type="button"
                  className="ws-icon-btn ghost"
                  style={{ minWidth: 36, minHeight: 36 }}
                  onClick={() => setTemplateModalOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="ws-list-group">
                {PROJECT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className="ws-list-row"
                    onClick={() => handleCreateFromTemplate(tpl)}
                    style={{
                      width: '100%',
                      borderLeft: 0,
                      borderRight: 0,
                      borderTop: 0,
                      background: 'transparent',
                      cursor: 'pointer',
                      textAlign: 'start'
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--primary)' }}>
                        {getTemplateTitle(tpl, lang)}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--fg-muted)' }}>
                        {lang === 'ar' ? tpl.descAr : tpl.descEn}
                      </div>
                    </div>
                    <span className="ws-lang-tag">{tpl.badge}</span>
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
          onOpenProject={(p) => handleOpenProject(p, 'files')}
          onOpenFile={(path) => activeProject && openFileInEditor(activeProject, path)}
          onCreateProject={() => setTemplateModalOpen(true)}
          onImportFiles={() => importInputRef.current?.click()}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        />

        <PWAUpdateBanner lang={lang} />
        <OfflineIndicator lang={lang} />
      </AppShell>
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
