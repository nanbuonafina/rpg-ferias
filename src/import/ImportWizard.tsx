import { useEffect, useState, type DragEvent } from 'react';
import { today } from '../domain/calendar';
import type { Plan } from '../domain/types';
import { parseDocuments, type InputFile } from '../parser';
import { useApp } from '../state/AppState';
import {
  ensureReadPermission,
  pickDirectory,
  readDirectory,
  readFileList,
  supportsDirectoryPicker,
  type FsDirHandle,
} from './fileAccess';
import { ImportPreview, type PreviewDecision } from './ImportPreview';

interface Props {
  onClose?: () => void;
}

export function ImportWizard({ onClose }: Props) {
  const { state, repo, importPlan } = useApp();
  const [savedHandle, setSavedHandle] = useState<FsDirHandle>();
  const [draft, setDraft] = useState<{ plan: Plan; folder: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    repo?.loadDirHandle<FsDirHandle>().then((h) => h && setSavedHandle(h)).catch(() => undefined);
  }, [repo]);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await task();
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return; // usuário cancelou o seletor
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function analyze(files: InputFile[], folder: string) {
    if (!files.length) throw new Error('Nenhum arquivo .md encontrado.');
    const plan = parseDocuments(files, { today: today(), anchor: state.settings.vacationStart });
    setDraft({ plan, folder });
  }

  const chooseFolder = () =>
    run(async () => {
      const handle = await pickDirectory();
      await repo?.saveDirHandle(handle);
      setSavedHandle(handle);
      analyze(await readDirectory(handle), handle.name);
    });

  const reuseFolder = () =>
    run(async () => {
      if (!savedHandle) return;
      if (!(await ensureReadPermission(savedHandle))) throw new Error('Permissão de leitura negada para a pasta.');
      analyze(await readDirectory(savedHandle), savedHandle.name);
    });

  const fromFiles = (list: FileList | null) =>
    run(async () => {
      if (!list?.length) return;
      analyze(await readFileList(list), 'arquivos selecionados');
    });

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void fromFiles(e.dataTransfer.files);
  };

  const confirm = (decision: PreviewDecision) =>
    run(async () => {
      if (!draft) return;
      await importPlan({
        plan: draft.plan,
        acceptedSubtasks: decision.acceptedSubtasks,
        settings: {
          ...(decision.vacationStart ? { vacationStart: decision.vacationStart } : {}),
          sourceFolderName: draft.folder,
        },
      });
      setDraft(undefined);
      onClose?.();
    });

  if (draft) {
    return (
      <ImportPreview
        plan={draft.plan}
        folder={draft.folder}
        busy={busy}
        error={error}
        onBack={() => setDraft(undefined)}
        onConfirm={confirm}
      />
    );
  }

  return (
    <section className="panel wizard">
      <header className="panel-header">
        <h2>Abrir o grimório</h2>
        {onClose && state.plan && (
          <button className="btn ghost" onClick={onClose}>
            Voltar
          </button>
        )}
      </header>
      <p className="muted">
        Escolha a pasta com seus planejamentos em Markdown (Obsidian). Os arquivos são <strong>apenas lidos</strong>:
        nada é alterado na pasta original. Você verá uma prévia antes de confirmar.
      </p>

      <div className="source-options">
        {savedHandle && (
          <button className="btn primary" disabled={busy} onClick={reuseFolder}>
            Reimportar de “{savedHandle.name}”
          </button>
        )}
        {supportsDirectoryPicker() && (
          <button className={`btn ${savedHandle ? '' : 'primary'}`} disabled={busy} onClick={chooseFolder}>
            {savedHandle ? 'Escolher outra pasta' : 'Escolher pasta'}
          </button>
        )}
        <label className="btn">
          Selecionar arquivos .md
          <input type="file" accept=".md,text/markdown" multiple hidden onChange={(e) => fromFiles(e.target.files)} />
        </label>
      </div>

      <div
        className={`dropzone ${dragging ? 'over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        ou arraste os arquivos .md para cá
      </div>

      {busy && <p className="muted">Lendo arquivos…</p>}
      {error && <p className="error">{error}</p>}
      {!supportsDirectoryPicker() && (
        <p className="muted small">
          Este navegador não permite escolher pastas inteiras; use a seleção de arquivos. No Edge ou Chrome a pasta fica
          lembrada para reimportar com um clique.
        </p>
      )}
    </section>
  );
}
