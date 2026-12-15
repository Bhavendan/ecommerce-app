import { forwardRef, useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '../../utils/cn';

export function FormField({ id, label, hint, error, required, className, children }) {
  const feedbackId = id ? `${id}-feedback` : undefined;
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-medium text-slate-700"
        >
          {label}
          {required && <span className="ml-0.5 text-rose-600">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={feedbackId} role="alert" className="text-xs text-rose-600">
          {error}
        </p>
      ) : (
        hint && (
          <p id={feedbackId} className="text-xs text-slate-500">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

const baseInputStyles =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 transition-colors focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500';

export const Input = forwardRef(function Input(
  { id, label, hint, error, required, className, containerClassName, ...props },
  ref
) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const feedbackId = error || hint ? `${fieldId}-feedback` : undefined;

  return (
    <FormField
      id={fieldId}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={containerClassName}
    >
      <input
        ref={ref}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={feedbackId}
        className={cn(
          baseInputStyles,
          error && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20',
          className
        )}
        {...props}
      />
    </FormField>
  );
});

export const PasswordInput = forwardRef(function PasswordInput(
  { id, label, hint, error, required, className, containerClassName, disabled, ...props },
  ref
) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const feedbackId = error || hint ? `${fieldId}-feedback` : undefined;
  const [visible, setVisible] = useState(false);

  return (
    <FormField
      id={fieldId}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={containerClassName}
    >
      <div className="relative">
        <input
          ref={ref}
          id={fieldId}
          type={visible ? 'text' : 'password'}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={feedbackId}
          className={cn(
            baseInputStyles,
            'pr-10',
            error && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20',
            className
          )}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={visible ? 'Hide field value' : 'Show field value'}
          aria-pressed={visible}
          aria-controls={fieldId}
          title={visible ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 flex items-center rounded-r-lg px-3 text-slate-500 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:pointer-events-none disabled:opacity-50"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </FormField>
  );
});

export const Select = forwardRef(function Select(
  { id, label, hint, error, required, className, containerClassName, children, ...props },
  ref
) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const feedbackId = error || hint ? `${fieldId}-feedback` : undefined;

  return (
    <FormField
      id={fieldId}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={containerClassName}
    >
      <select
        ref={ref}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={feedbackId}
        className={cn(
          baseInputStyles,
          error && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20',
          className
        )}
        {...props}
      >
        {children}
      </select>
    </FormField>
  );
});

export const Textarea = forwardRef(function Textarea(
  { id, label, hint, error, required, rows = 3, className, containerClassName, ...props },
  ref
) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const feedbackId = error || hint ? `${fieldId}-feedback` : undefined;

  return (
    <FormField
      id={fieldId}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={containerClassName}
    >
      <textarea
        ref={ref}
        id={fieldId}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={feedbackId}
        className={cn(
          baseInputStyles,
          error && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20',
          className
        )}
        {...props}
      />
    </FormField>
  );
});
