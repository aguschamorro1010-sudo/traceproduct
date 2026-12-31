'use client';

import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cx } from './class-names.js';
import { Icon } from './icons.js';

export interface ControlProps {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': true | undefined;
  'aria-required': true | undefined;
}

export interface FieldProps {
  label: ReactNode;
  help?: ReactNode;
  error?: string | undefined;
  required?: boolean;
  hideLabel?: boolean;
  className?: string;
  children: (control: ControlProps) => ReactNode;
}

/** Ties label, help and error to a control. */
export function Field({
  label,
  help,
  error,
  required,
  hideLabel,
  className,
  children,
}: FieldProps) {
  const id = useId();
  const describedBy = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className={cx('flex min-w-0 flex-col gap-1', className)}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-sm font-medium'}>
        {label}
        {required && <span className="font-normal text-muted"> (obligatorio)</span>}
      </label>
      {help && (
        <p id={`${id}-help`} className="text-sm text-muted">
          {help}
        </p>
      )}
      {children({
        id,
        'aria-describedby': describedBy || undefined,
        'aria-invalid': error ? true : undefined,
        'aria-required': required ? true : undefined,
      })}
      {error && (
        <p id={`${id}-error`} className="flex items-start gap-1 text-sm text-danger">
          <Icon name="warning" size={16} className="mt-0.5" />
          {error}
        </p>
      )}
    </div>
  );
}

const control =
  'w-full min-w-0 rounded-control border border-control bg-surface px-3 text-base text-ink placeholder:text-muted aria-invalid:border-danger disabled:border-line disabled:bg-canvas disabled:text-muted sm:text-sm';

export const Input = ({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) => (
  <input className={cx(control, 'h-10', className)} {...props} />
);
export const Select = ({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select className={cx(control, 'h-10', className)} {...props} />
);
export const Textarea = ({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea className={cx(control, 'min-h-24 py-2 leading-normal', className)} {...props} />
);

export function Checkbox({
  label,
  help,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: ReactNode; help?: ReactNode }) {
  const id = useId();
  return (
    <div className="flex items-start gap-2">
      <input
        type="checkbox"
        id={id}
        aria-describedby={help ? `${id}-help` : undefined}
        className="mt-0.5 size-5 shrink-0 accent-primary"
        {...props}
      />
      <div className="min-w-0 text-sm">
        <label htmlFor={id}>{label}</label>
        {help && (
          <p id={`${id}-help`} className="text-muted">
            {help}
          </p>
        )}
      </div>
    </div>
  );
}

export function FileUpload({
  label,
  help,
  accept,
  file,
  error,
  onSelect,
}: {
  label: string;
  help?: string;
  accept: string;
  file: File | null;
  error?: string | undefined;
  onSelect: (file: File | null) => void;
}) {
  return (
    <Field label={label} help={help} error={error}>
      {(props) => (
        <div
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            onSelect(event.dataTransfer.files[0] ?? null);
          }}
          className="flex flex-col gap-2 rounded-card border border-dashed border-control bg-canvas p-4"
        >
          <input
            type="file"
            accept={accept}
            onChange={(event) => onSelect(event.target.files?.[0] ?? null)}
            className="w-full text-sm file:mr-3 file:h-10 file:cursor-pointer file:rounded-control file:border file:border-solid file:border-control file:bg-surface file:px-4 file:font-medium"
            {...props}
          />
          <p className="text-sm text-muted" aria-live="polite">
            {file
              ? `${file.name}, ${Math.max(1, Math.round(file.size / 1024))} KB`
              : 'También puedes arrastrar el archivo hasta aquí.'}
          </p>
        </div>
      )}
    </Field>
  );
}
