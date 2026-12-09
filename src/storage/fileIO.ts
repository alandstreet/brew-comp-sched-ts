/**
 * Save to / open from a local JSON file.
 *
 * Chrome and Edge support the File System Access API, so "Save" can overwrite the file the
 * user opened or last saved. Other browsers (Firefox, Safari) fall back to a download for
 * saving and a file <input> for opening.
 */
import type { AppData } from 'src/model/types';
import { parseAppData } from 'src/model/validateData';

// Minimal typings for the File System Access API (not yet in TypeScript's DOM lib).
interface FsWritable {
  write(data: Blob | string): Promise<void>;
  close(): Promise<void>;
}
export interface FsFileHandle {
  readonly name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<FsWritable>;
  queryPermission?(opts: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission?(opts: { mode: 'readwrite' }): Promise<PermissionState>;
}
interface PickerType {
  description: string;
  accept: Record<string, string[]>;
}
interface FsWindow {
  showSaveFilePicker?(opts: { suggestedName?: string; types?: PickerType[] }): Promise<FsFileHandle>;
  showOpenFilePicker?(opts: { types?: PickerType[]; multiple?: boolean }): Promise<FsFileHandle[]>;
}

const PICKER_TYPES: PickerType[] = [
  { description: 'Brew Comp Scheduler data', accept: { 'application/json': ['.json'] } },
];

const fsWindow = (): FsWindow => window as unknown as FsWindow;

export const supportsFileHandles = (): boolean =>
  typeof fsWindow().showSaveFilePicker === 'function' && typeof fsWindow().showOpenFilePicker === 'function';

function isAbort(e: unknown): boolean {
  return e instanceof DOMException && e.name === 'AbortError';
}

export function suggestedFileName(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `brew-comp-scheduler-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

export function serialise(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

export interface SaveResult {
  name: string;
  handle: FsFileHandle | null;
}

/**
 * Saves the data. With an existing handle (and saveAs false) the same file is overwritten.
 * Returns null if the user cancelled the dialog.
 */
export async function saveToFile(
  data: AppData,
  handle: FsFileHandle | null,
  saveAs: boolean
): Promise<SaveResult | null> {
  const json = serialise(data);

  if (supportsFileHandles()) {
    try {
      let target = saveAs ? null : handle;
      if (target?.queryPermission && (await target.queryPermission({ mode: 'readwrite' })) !== 'granted') {
        const perm = await target.requestPermission?.({ mode: 'readwrite' });
        if (perm !== 'granted') target = null;
      }
      if (!target) {
        target = await fsWindow().showSaveFilePicker!({
          suggestedName: handle?.name ?? suggestedFileName(),
          types: PICKER_TYPES,
        });
      }
      const writable = await target.createWritable();
      await writable.write(new Blob([json], { type: 'application/json' }));
      await writable.close();
      return { name: target.name, handle: target };
    } catch (e) {
      if (isAbort(e)) return null;
      throw e;
    }
  }

  // Fallback: trigger a download.
  const name = suggestedFileName();
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { name, handle: null };
}

export interface OpenResult {
  data: AppData;
  name: string;
  handle: FsFileHandle | null;
}

/** Lets the user pick a file and parses it. Returns null if cancelled. Throws on invalid content. */
export async function openFromFile(): Promise<OpenResult | null> {
  let file: File | null;
  let handle: FsFileHandle | null = null;

  if (supportsFileHandles()) {
    try {
      [handle] = await fsWindow().showOpenFilePicker!({ types: PICKER_TYPES, multiple: false });
      file = await handle.getFile();
    } catch (e) {
      if (isAbort(e)) return null;
      throw e;
    }
  } else {
    file = await pickWithInput();
  }
  if (!file) return null;

  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    throw new Error(`"${file.name}" is not a valid JSON file.`);
  }
  return { data: parseAppData(raw), name: file.name, handle };
}

function pickWithInput(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null));
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}
