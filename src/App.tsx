import { useState } from 'react';
import { ImportWizard } from './import/ImportWizard';
import { TodayPreview } from './screens/TodayPreview';
import { AppProvider, useApp } from './state/AppState';

export function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}

function Shell() {
  const { state } = useApp();
  const [importing, setImporting] = useState(false);

  return (
    <main className="app-shell">
      <header className="app-title">
        <h1>Diário de Aventuras</h1>
        <span className="muted">{state.settings.characterName}</span>
      </header>
      {state.status === 'loading' && <p className="muted">Abrindo o diário…</p>}
      {state.status === 'error' && <p className="error">Não foi possível abrir o banco local: {state.error}</p>}
      {state.status === 'ready' &&
        (!state.plan || importing ? (
          <ImportWizard onClose={state.plan ? () => setImporting(false) : undefined} />
        ) : (
          <TodayPreview onReimport={() => setImporting(true)} />
        ))}
    </main>
  );
}
