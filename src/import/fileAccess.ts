// Leitura dos .md no navegador, sem backend.
// 1) File System Access API (Edge/Chrome): escolhe a pasta uma vez, reimporta com 1 clique.
// 2) Fallback: <input type="file" webkitdirectory/multiple> ou arrastar e soltar.
// Sempre SOMENTE LEITURA: nada é escrito na pasta do Obsidian.
import type { InputFile } from '../parser';

// Tipos mínimos da File System Access API (nem todos estão no lib.dom do TypeScript).
interface FsHandle {
  kind: 'file' | 'directory';
  name: string;
}
export interface FsFileHandle extends FsHandle {
  kind: 'file';
  getFile(): Promise<File>;
}
export interface FsDirHandle extends FsHandle {
  kind: 'directory';
  values(): AsyncIterable<FsFileHandle | FsDirHandle>;
  queryPermission(opts: { mode: 'read' }): Promise<PermissionState>;
  requestPermission(opts: { mode: 'read' }): Promise<PermissionState>;
}
type PickerWindow = Window & { showDirectoryPicker?: (opts?: { mode?: 'read'; id?: string }) => Promise<FsDirHandle> };

/** Pastas ignoradas: configurações do Obsidian, lixeira, git, dependências. */
const IGNORED_DIRS = /^(\.|node_modules$)/;
const MAX_FILES = 2000;

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && typeof (window as PickerWindow).showDirectoryPicker === 'function';
}

export async function pickDirectory(): Promise<FsDirHandle> {
  const picker = (window as PickerWindow).showDirectoryPicker;
  if (!picker) throw new Error('Este navegador não permite escolher pastas. Use "Selecionar arquivos".');
  return picker({ mode: 'read', id: 'rpg-ferias-obsidian' });
}

/** Garante permissão de leitura (o Edge pede confirmação uma vez por sessão; precisa de um clique). */
export async function ensureReadPermission(handle: FsDirHandle): Promise<boolean> {
  if ((await handle.queryPermission({ mode: 'read' })) === 'granted') return true;
  return (await handle.requestPermission({ mode: 'read' })) === 'granted';
}

export async function readDirectory(handle: FsDirHandle): Promise<InputFile[]> {
  const out: InputFile[] = [];
  async function walk(dir: FsDirHandle, prefix: string) {
    for await (const entry of dir.values()) {
      if (out.length >= MAX_FILES) return;
      if (entry.kind === 'directory') {
        if (!IGNORED_DIRS.test(entry.name)) await walk(entry, `${prefix}${entry.name}/`);
      } else if (/\.md$/i.test(entry.name)) {
        const file = await entry.getFile();
        out.push({ path: `${prefix}${entry.name}`, text: await file.text() });
      }
    }
  }
  await walk(handle, '');
  return out;
}

export async function readFileList(list: FileList | File[]): Promise<InputFile[]> {
  const files = Array.from(list).filter((f) => {
    const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
    return /\.md$/i.test(f.name) && !rel.split('/').slice(0, -1).some((p) => IGNORED_DIRS.test(p));
  });
  return Promise.all(
    files.slice(0, MAX_FILES).map(async (f) => {
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath;
      // Remove a pasta raiz do caminho relativo ('yo/plano.md' → 'plano.md').
      const path = rel ? rel.split('/').slice(1).join('/') || f.name : f.name;
      return { path, text: await f.text() };
    }),
  );
}
