import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './class-names.js';
import { Icon, type IconName } from './icons.js';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-surface hover:bg-primary-dark',
  secondary:
    'border border-control bg-surface text-ink hover:border-primary hover:text-primary-dark',
  quiet: 'text-primary-dark hover:bg-line/60',
  danger: 'bg-danger text-surface hover:brightness-90',
};

/** Shared look, so a link that leads somewhere can look like a button and stay a link. */
export const buttonClass = (variant: ButtonVariant = 'primary', small = false): string =>
  cx(
    'inline-flex items-center justify-center gap-2 rounded-control text-sm font-medium whitespace-nowrap transition-colors',
    small ? 'min-h-8 px-3' : 'min-h-10 px-4',
    variants[variant],
  );

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  small?: boolean;
  icon?: IconName;
  /** Shows progress and ignores clicks, but keeps the focus. */
  loading?: boolean;
}

export function Button({
  variant,
  small,
  icon,
  loading = false,
  children,
  className,
  onClick,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      onClick={(event) => {
        if (loading) event.preventDefault();
        else onClick?.(event);
      }}
      className={cx(
        buttonClass(variant, small),
        'disabled:cursor-not-allowed disabled:opacity-50',
        loading && 'cursor-progress',
        className,
      )}
      {...props}
    >
      {loading ? <Spinner /> : icon ? <Icon name={icon} size={18} /> : null}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  icon,
  className,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & { label: string; icon: IconName }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex size-10 shrink-0 items-center justify-center rounded-control text-muted transition-colors hover:bg-line/60 hover:text-ink disabled:opacity-40',
        className,
      )}
      {...props}
    >
      <Icon name={icon} />
    </button>
  );
}

export function ExternalLink({
  children,
  className,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { children: ReactNode }) {
  return (
    <a
      target="_blank"
      rel="noreferrer"
      className={cx(
        'inline-flex items-center gap-1 text-primary-dark underline underline-offset-4',
        className,
      )}
      {...props}
    >
      {children}
      <Icon name="external" size={16} />
      <span className="sr-only">(se abre en otra pestaña)</span>
    </a>
  );
}

export function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}
