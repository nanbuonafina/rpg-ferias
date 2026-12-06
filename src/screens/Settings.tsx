// Configurações básicas. Regras de XP, categorias, backup e exportação chegam na próxima fase.
import { useState } from 'react';
import { formatShort } from '../domain/calendar';
import { ImportWizard } from '../import/ImportWizard';
import { useApp } from '../state/AppState';
import { Panel } from '../ui/components';
import { Icon } from '../ui/Icon';

export function Settings() {
  const { state, saveSettings } = useApp();
  const { settings, plan } = state;
  const [name, setName] = useState(settings.characterName);
  const [importing, setImporting] = useState(false);
  const carnival = plan?.events.find((e) => e.kind === 'carnival');
  const lastWeekEnd = plan?.weeks[plan.weeks.length - 1]?.end;

  if (importing) return <ImportWizard onClose={() => setImporting(false)} />;

  return (
    <>
      <h1 className="screen-title">
        <Icon name="gear" size={26} /> Settings
      </h1>

      <div className="grid-2">
        <Panel title="Personagem e visual" icon="hero">
          <div className="stack">
            <label className="field">
              <span>Nome do personagem</span>
              <div className="row">
                <input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
                <button className="btn sm" disabled={!name.trim() || name === settings.characterName} onClick={() => saveSettings({ characterName: name.trim() })}>
                  Salvar
                </button>
              </div>
            </label>
            <label className="field">
              <span>Tema</span>
              <select className="input" value={settings.theme} onChange={(e) => saveSettings({ theme: e.target.value as typeof settings.theme })}>
                <option value="noite">Noite (escuro)</option>
                <option value="pergaminho">Pergaminho (claro)</option>
              </select>
            </label>
            <label className="check">
              <input type="checkbox" className="pxcheck" checked={settings.animations} onChange={(e) => saveSettings({ animations: e.target.checked })} />
              Animações discretas (avisos de XP e barras)
            </label>
          </div>
        </Panel>

        <Panel title="Período das férias" icon="hourglass">
          <div className="stack">
            <label className="field">
              <span>Início (a rotina diária vale a partir daqui)</span>
              <input className="input" type="date" value={settings.vacationStart} onChange={(e) => e.target.value && saveSettings({ vacationStart: e.target.value })} />
            </label>
            <label className="field">
              <span>Fim{lastWeekEnd ? ` (vazio = fim da última semana planejada, ${formatShort(lastWeekEnd)})` : ''}</span>
              <div className="row">
                <input className="input" type="date" value={settings.vacationEnd ?? ''} min={settings.vacationStart} onChange={(e) => saveSettings({ vacationEnd: e.target.value || undefined })} />
                {settings.vacationEnd && (
                  <button className="btn sm ghost" onClick={() => saveSettings({ vacationEnd: undefined })}>
                    Limpar
                  </button>
                )}
              </div>
            </label>
            {carnival && (
              <label className="check">
                <input type="checkbox" className="pxcheck" checked={settings.carnivalOff} onChange={(e) => saveSettings({ carnivalOff: e.target.checked })} />
                Carnaval ({formatShort(carnival.start)}–{formatShort(carnival.end)}) é folga no trabalho: esses dias viram descanso, tudo opcional
              </label>
            )}
          </div>
        </Panel>
      </div>

      <Panel title="Fonte dos planejamentos" icon="book">
        <p>
          Origem atual: <strong>{settings.sourceFolderName ?? 'não definida'}</strong> · {plan?.docs.length ?? 0} documento(s) · importado em{' '}
          {plan ? new Date(plan.importedAt).toLocaleString('pt-BR') : '—'}
        </p>
        <p className="small muted">Os arquivos .md são apenas lidos. Reimportar preserva todo o progresso registrado.</p>
        <button className="btn primary" onClick={() => setImporting(true)}>
          Reimportar / trocar pasta
        </button>
      </Panel>
    </>
  );
}
