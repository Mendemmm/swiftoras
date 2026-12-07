import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react';

export function InputField({ label, error, name, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; error?: string }) {
  return (
    <div className="input-field">
      <label htmlFor={name}>{label}</label>
      <input {...props} id={name} name={name} aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-error` : undefined} />
      {error && <p className="field-error" id={`${name}-error`}>{error}</p>}
    </div>
  );
}

export function TextField({ label, error, name, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; name: string; error?: string }) {
  return (
    <div className="input-field">
      <label htmlFor={name}>{label}</label>
      <textarea {...props} id={name} name={name} aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-error` : undefined} />
      {error && <p className="field-error" id={`${name}-error`}>{error}</p>}
    </div>
  );
}

export function FormFeedback({ error, message }: { error?: string; message?: string }) {
  if (error) return <p className="field-error" role="alert">{error}</p>;
  if (message) return <p className="form-message" role="status">{message}</p>;
  return null;
}
