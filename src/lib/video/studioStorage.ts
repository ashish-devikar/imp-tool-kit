import type { StudioProject } from './studioTypes';

const DB_NAME = 'imptoolkit-video-studio';
const STORE = 'projects';
const VERSION = 1;

function openStudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveStudioProject(project: StudioProject): Promise<void> {
  const db = await openStudioDb();
  // Strip transient object URLs before persisting Blobs cleanly
  const clean: StudioProject = {
    ...project,
    updatedAt: Date.now(),
    mediaClips: project.mediaClips.map((c) => ({ ...c, objectUrl: undefined })),
    audioTracks: project.audioTracks.map((a) => ({ ...a, objectUrl: undefined })),
    overlayClips: project.overlayClips.map((o) => ({
      ...o,
      content: o.kind === 'pip' || (o.kind === 'watermark' && o.file) ? '' : o.content,
    })),
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(clean);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listStudioProjects(): Promise<Array<{ id: string; name: string; updatedAt: number; clipCount: number }>> {
  try {
    const db = await openStudioDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => {
        const rows = (req.result || []) as StudioProject[];
        resolve(
          rows
            .map((p) => ({ id: p.id, name: p.name, updatedAt: p.updatedAt, clipCount: p.mediaClips?.length ?? 0 }))
            .sort((a, b) => b.updatedAt - a.updatedAt)
        );
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function loadStudioProject(id: string): Promise<StudioProject | null> {
  const db = await openStudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(id);
    req.onsuccess = () => {
      const p = req.result as StudioProject | undefined;
      if (!p) { resolve(null); return; }
      // Restore fresh object URLs for every stored Blob
      const restored: StudioProject = {
        ...p,
        mediaClips: (p.mediaClips || []).map((c) => ({
          ...c,
          objectUrl: c.file ? URL.createObjectURL(c.file) : undefined,
        })),
        audioTracks: (p.audioTracks || []).map((a) => ({
          ...a,
          objectUrl: a.file ? URL.createObjectURL(a.file) : undefined,
        })),
        overlayClips: (p.overlayClips || []).map((o) => ({
          ...o,
          content: o.file ? URL.createObjectURL(o.file) : o.content,
        })),
      };
      resolve(restored);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteStudioProject(id: string): Promise<void> {
  const db = await openStudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
