import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { buildZipBlob, exportProjectAsZip, safeUnzip } from './io/ArchiveEngine';
import { formatBytes, getPlatformKind, saveBlobToDevice } from './platform/PlatformAdapter';
import { isTextExtension, safeFileName, sanitizeRelativePath } from './security/SecurityLayer';
import { getStarterProjectFiles } from './services/ProjectTemplates';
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

export const App: React.FC = () => {
  const [lang, setLang] = useState<Language>(() => (safeGetStorage('wsLang') as Language) || 'ar');
  const [theme, setTheme] = useState<ThemeMode>(() => (safeGetStorage('wsTheme') as ThemeMode) || 'dark');
  const [section, setSection] = useState<SectionId>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');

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

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    safeSetStorage('wsLang', lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    safeSetStorage('wsTheme', theme);
  }, [theme]);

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
      return projs;
    } catch (err) {
      console.error('Failed to refresh workspace storage:', err);
      return [];
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await StorageEngine.migrateLegacyProjectsIfNeeded();
        let projs = await refreshWorkspace();
        if (projs.length === 0) {
          const created = await StorageEngine.createProject('My First Project', getStarterProjectFiles());
          projs = await refreshWorkspace();
          setActiveProject(created);
        } else {
          setActiveProject(projs[0]);
        }
      } catch (err) {
        console.error('Workspace initialization failed:', err);
      }
    })();
  }, [refreshWorkspace]);

  const loadProjectEntries = useCallback(async (proj: ProjectMeta | null) => {
    if (!proj) {
      setEntries([]);
      return;
    }
    const list = await StorageEngine.listFiles(proj.id);
    setEntries(list);
  }, []);

  useEffect(() => {
    loadProjectEntries(activeProject);
  }, [activeProject, loadProjectEntries]);

  const openFileInEditor = async (proj: ProjectMeta, path: string) => {
    const txt = await StorageEngine.readFileText(proj.id, path);
    if (txt === null) return;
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
  };

  const handleOpenProject = async (proj: ProjectMeta) => {
    setActiveProject(proj);
    setOpenTabs([]);
    setActiveTab(null);
    setSection('files');
    await StorageEngine.addRecent({
      id: `proj:${proj.id}`,
      kind: 'project',
      name: proj.name,
      projectId: proj.id,
      openedAt: Date.now()
    });
    refreshWorkspace();
  };

  const handleCreateProject = async () => {
    const name = window.prompt(tr(lang, 'projectNamePrompt'), `Project ${projects.length + 1}`);
    if (!name) return;
    const created = await StorageEngine.createProject(name.trim(), getStarterProjectFiles());
    await refreshWorkspace();
    await handleOpenProject(created);
  };

  const handleImportFiles = async (files: FileList) => {
    for (const file of Array.from(files)) {
      if (/\.zip$/i.test(file.name)) {
        const buf = new Uint8Array(await file.arrayBuffer());
        const unpacked = safeUnzip(buf);
        const created = await StorageEngine.createProject(file.name.replace(/\.zip$/i, '') || 'Imported ZIP', unpacked);
        await refreshWorkspace();
        await handleOpenProject(created);
      } else {
        const target = activeProject || (await StorageEngine.createProject(file.name.replace(/\.[^.]+$/, '') || 'Imported'));
        const content = isTextExtension(file.name) ? await file.text() : file;
        await StorageEngine.writeFile(target.id, file.name, content);
        await refreshWorkspace();
        setActiveProject(target);
        await loadProjectEntries(target);
        setSection('files');
      }
    }
  };

  const handleOpenLocalFolder = async () => {
    if (!('showDirectoryPicker' in window)) {
      window.alert(
        lang === 'ar'
          ? 'متصفحك الحالي لا يدعم فتح المجلدات مباشرة — استخدم استيراد الملفات أو ZIP.'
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
      await StorageEngine.writeFile(activeProject.id, path, value);
      setSaveStatus('saved');
      loadProjectEntries(activeProject);
      refreshWorkspace();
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
      >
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
              onCreateProject={handleCreateProject}
              onImportFiles={() => importInputRef.current?.click()}
              onOpenLocalFolder={handleOpenLocalFolder}
              onOpenDatabase={() => setSection('database')}
              onOpenProject={handleOpenProject}
              onRunProject={(p) => {
                setActiveProject(p);
                setSection('runtime');
              }}
              onNavigate={setSection}
            />
          )}

          {section === 'files' && (
            <FileManagerView
              lang={lang}
              project={activeProject}
              entries={entries}
              searchQuery={searchQuery}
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
                const nextName = window.prompt(tr(lang, 'renamePrompt'), entry.path);
                if (!nextName || nextName === entry.path) return;
                const clean = sanitizeRelativePath(nextName);
                const blob = await StorageEngine.readFileBlob(activeProject.id, entry.path);
                if (blob) {
                  await StorageEngine.writeFile(activeProject.id, clean, blob);
                  await StorageEngine.deleteFile(activeProject.id, entry.path);
                  await loadProjectEntries(activeProject);
                }
              }}
              onDeleteEntries={async (paths) => {
                if (!activeProject) return;
                for (const p of paths) {
                  await StorageEngine.deleteFile(activeProject.id, p);
                }
                await loadProjectEntries(activeProject);
                await refreshWorkspace();
              }}
              onCopyEntry={async (entry) => {
                if (!activeProject) return;
                const blob = await StorageEngine.readFileBlob(activeProject.id, entry.path);
                if (blob) {
                  await StorageEngine.writeFile(activeProject.id, `copy_${entry.path}`, blob);
                  await loadProjectEntries(activeProject);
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
                  <div
                    key={r.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)'
                    }}
                  >
                    <strong>{r.name}</strong>
                    <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
                      {r.kind} · {new Date(r.openedAt).toLocaleString(lang)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {section === 'favorites' && (
            <div className="ws-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <strong style={{ fontSize: 15 }}>{tr(lang, 'favorites')}</strong>
              {favorites.length === 0 ? (
                <div style={{ color: 'var(--fg-muted)', fontSize: 13 }}>{tr(lang, 'noFavorites')}</div>
              ) : (
                favorites.map((f) => (
                  <div key={f.id} style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--bg-elevated)' }}>
                    {f.name}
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
                await StorageEngine.requestPersistence();
                refreshWorkspace();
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
              }}
            />
          )}
        </Suspense>
      </AppShell>
    </>
  );
};
