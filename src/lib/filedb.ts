// IndexedDB wrapper for storing files as blobs in the browser

const DB_NAME = 'phub_files';
const DB_VERSION = 2;
const STORE_NAME = 'files';

export interface StoredFile {
  id: string;
  name: string;
  size: number;
  type: string;
  blob: Blob;
  uploadedAt: number;
  categoryId: string | null;
}

export interface FileMeta {
  id: string;
  name: string;
  size: number;
  type: string;
  uploadedAt: number;
  categoryId: string | null;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
      // v2: ensure existing records have categoryId
      if (req.result.version >= 2 && db.objectStoreNames.contains(STORE_NAME)) {
        // IndexedDB doesn't alter existing records automatically; we handle
        // missing categoryId by defaulting to null in read paths.
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putFile(file: StoredFile): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(file);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getAllFileMetas(): Promise<FileMeta[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      db.close();
      const files = (req.result as StoredFile[]).map((f) => ({
        id: f.id,
        name: f.name,
        size: f.size,
        type: f.type,
        uploadedAt: f.uploadedAt,
        categoryId: f.categoryId ?? null,
      }));
      resolve(files.sort((a, b) => b.uploadedAt - a.uploadedAt));
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function getFileBlob(id: string): Promise<StoredFile | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => {
      db.close();
      const result = req.result as StoredFile | undefined;
      resolve(result ? { ...result, categoryId: result.categoryId ?? null } : null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function deleteFile(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function setFileCategory(id: string, categoryId: string | null): Promise<void> {
  const stored = await getFileBlob(id);
  if (!stored) return;
  stored.categoryId = categoryId;
  await putFile(stored);
}
