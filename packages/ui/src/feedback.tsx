'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { IconButton } from './button.js';
import { cx } from './class-names.js';
import { Icon, type IconName } from './icons.js';

export type Tone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

const tones: Record<Tone, { icon: IconName; text: string; tint: string }> = {
  info: { icon: 'info', text: 'text-info', tint: 'border-info/40 bg-info/5' },
  success: { icon: 'checkCircle', text: 'text-success', tint: 'border-success/40 bg-success/5' },
  warning: { icon: 'warning', text: 'text-warning', tint: 'border-warning/40 bg-warning/5' },
  danger: { icon: 'warning', text: 'text-danger', tint: 'border-danger/40 bg-danger/5' },
  neutral: { icon: 'info', text: 'text-muted', tint: 'border-line bg-canvas' },
};

export function Alert({
  tone = 'info',
  title,
  children,
  action,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cx(
        'flex flex-wrap items-start gap-3 rounded-card border bg-surface p-4 text-sm',
        tones[tone].tint,
      )}
    >
      <Icon name={tones[tone].icon} className={tones[tone].text} />
      <div className="min-w-48 flex-1 leading-relaxed">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
      {action}
    </div>
  );
}

/** State is written out and has its own icon; colour only reinforces it. */
export function Badge({
  tone = 'neutral',
  icon,
  children,
}: {
  tone?: Tone;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        tones[tone].tint,
        tones[tone].text,
      )}
    >
      <Icon name={icon ?? tones[tone].icon} size={14} />
      {children}
    </span>
  );
}

export type PassportState = 'draft' | 'in_review' | 'approved' | 'published' | 'archived';
const passportStates: Record<PassportState, { tone: Tone; icon: IconName; label: string }> = {
  draft: { tone: 'neutral', icon: 'edit', label: 'Borrador' },
  in_review: { tone: 'warning', icon: 'clock', label: 'En revisión' },
  approved: { tone: 'info', icon: 'check', label: 'Aprobado' },
  published: { tone: 'success', icon: 'globe', label: 'Publicado' },
  archived: { tone: 'neutral', icon: 'archive', label: 'Archivado' },
};
export const passportStateLabel = (state: PassportState): string => passportStates[state].label;
export function PassportBadge({ state }: { state: PassportState }) {
  const { tone, icon, label } = passportStates[state];
  return (
    <Badge tone={tone} icon={icon}>
      {label}
    </Badge>
  );
}

export function ProgressBar({ label, value, max }: { label: string; value: number; max: number }) {
  const percent = max > 0 ? Math.round((Math.min(value, max) / max) * 100) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      aria-valuetext={`${value} de ${max}`}
      className="h-2 w-full overflow-hidden rounded-full bg-line"
    >
      <div
        className="h-full rounded-full bg-primary transition-[width]"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-card border border-dashed border-control p-6">
      <h2 className="text-base">{title}</h2>
      {children && <div className="max-w-prose text-sm text-muted">{children}</div>}
      {action}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cx('animate-pulse rounded-control bg-line', className)} />
  );
}

export function LoadingBlock({ label = 'Cargando' }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col gap-3">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="h-24" />
      <Skeleton className="h-24" />
    </div>
  );
}

interface Toast {
  id: number;
  tone: Tone;
  message: string;
}
const ToastContext = createContext<(message: string, tone?: Tone) => void>(() => undefined);
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);
  const dismiss = useCallback(
    (id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)),
    [],
  );
  const show = useCallback(
    (message: string, tone: Tone = 'success') => {
      const id = (next.current += 1);
      setToasts((current) => [...current.slice(-2), { id, tone, message }]);
      setTimeout(() => dismiss(id), 7000);
    },
    [dismiss],
  );
  const items = useMemo(
    () =>
      toasts.map(({ id, tone, message }) => (
        <div
          key={id}
          className="flex items-center gap-3 rounded-card border border-line bg-surface py-1 pr-1 pl-4 text-sm shadow-lg"
        >
          <Icon name={tones[tone].icon} className={tones[tone].text} />
          <p className="flex-1">{message}</p>
          <IconButton label="Cerrar aviso" icon="close" onClick={() => dismiss(id)} />
        </div>
      )),
    [toasts, dismiss],
  );
  return (
    <ToastContext value={show}>
      {children}
      <div
        aria-live="polite"
        className="fixed right-4 bottom-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
      >
        {items}
      </div>
    </ToastContext>
  );
}
