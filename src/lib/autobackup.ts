// Chromium only: keeps a backup file up to date through the File System Access API. The file handle lives in IndexedDB.
type Handle = { createWritable: () => Promise<{ write: (s: string) => Promise<void>; close: () => Promise<void> }>; queryPermission: (o: { mode: 'readwrite' }) => Promise<string>; requestPermission: (o: { mode: 'readwrite' }) => Promise<string> }

export const autoBackupSupported = () => typeof window !== 'undefined' && 'showSaveFilePicker' in window

const db = () => new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('secondmind-backup', 1); r.onupgradeneeded = () => r.result.createObjectStore('h'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
const run = async <T,>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => { const d = await db(); return new Promise<T>((res, rej) => { const r = f(d.transaction('h', mode).objectStore('h')); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) }) }

export const getHandle = () => run<Handle | undefined>('readonly', (s) => s.get('file'))
export const pickFile = async () => {
  const h = await (window as unknown as { showSaveFilePicker: (o: object) => Promise<Handle> }).showSaveFilePicker({ suggestedName: 'secondmind-backup.json', types: [{ description: 'JSON', accept: { 'application/json': ['.json'] } }] })
  await run('readwrite', (s) => s.put(h, 'file'))
  return h
}
export const clearHandle = () => run('readwrite', (s) => s.delete('file'))
export const canWrite = async (h: Handle) => (await h.queryPermission({ mode: 'readwrite' })) === 'granted'
export const regrant = async (h: Handle) => (await h.requestPermission({ mode: 'readwrite' })) === 'granted'
export async function writeBackup(h: Handle, text: string) { const w = await h.createWritable(); await w.write(text); await w.close() }
