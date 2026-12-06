// Componentes do design system "diário de aventuras". Estilos em src/styles/components.css.
import type { ReactNode } from 'react';
import { trackDef } from '../domain/config';
import { STATUS_LABEL, type DerivedStatus } from '../domain/progress';
import type { Medal } from '../domain/types';
import { Icon, TRACK_ICON, type IconName } from './Icon';

export function Panel({
  title,
  icon,
  actions,
  children,
  className = '',
  tone,
}: {
  title?: ReactNode;
  icon?: IconName;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  tone?: 'scroll' | 'dark';
}) {
  return (
    <section className={`panel ${tone ? `panel-${tone}` : ''} ${className}`}>
      {(title || actions) && (
        <header className="panel-header">
          {title && (
            <h2 className="panel-title">
              {icon && <Icon name={icon} size={18} />}
              <span>{title}</span>
            </h2>
          )}
          {actions && <div className="panel-actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

/** Barra segmentada em pixels. `value` de 0 a 1. */
export function Bar({
  value,
  kind = 'ok',
  label,
  size = 'md',
  marker,
}: {
  value: number;
  kind?: 'xp' | 'ok' | 'hp' | 'muted';
  label?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  /** Marca de referência (ex.: progresso esperado), de 0 a 1. */
  marker?: number;
}) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className={`bar bar-${kind} bar-${size}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <div className="bar-fill" style={{ width: `${pct}%` }} />
      {marker !== undefined && <div className="bar-marker" style={{ left: `${Math.round(marker * 100)}%` }} title="Esperado até hoje" />}
      {label !== undefined && <span className="bar-label">{label}</span>}
    </div>
  );
}

export function TrackTag({ trackKey, label }: { trackKey: string; label?: string }) {
  return (
    <span className={`track track-${trackKey}`}>
      <Icon name={TRACK_ICON[trackKey] ?? 'scroll'} size={12} />
      {label || trackDef(trackKey).label}
    </span>
  );
}

export function StatusBadge({ status }: { status: DerivedStatus }) {
  return <span className={`status status-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function MedalBadge({ medal }: { medal?: Medal }) {
  if (!medal) return null;
  return (
    <span className={`medal medal-${medal}`} title={medal === 'gold' ? 'Medalha de Ouro' : 'Medalha de Prata'}>
      <Icon name="medal" size={14} />
      {medal === 'gold' ? 'Ouro' : 'Prata'}
    </span>
  );
}

export function Stat({ icon, label, value, tone }: { icon: IconName; label: string; value: ReactNode; tone?: 'warn' | 'ok' }) {
  return (
    <div className={`stat ${tone ? `stat-${tone}` : ''}`}>
      <Icon name={icon} size={22} />
      <div>
        <div className="stat-value">{value}</div>
        <div className="stat-label">{label}</div>
      </div>
    </div>
  );
}

export function Empty({ icon = 'compass', children }: { icon?: IconName; children: ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} size={36} />
      <p>{children}</p>
    </div>
  );
}

export function Pct({ value }: { value: number }) {
  return <>{Math.round(value * 100)}%</>;
}
