import { forwardRef, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

/**
 * Input/Select/Textarea soft ala FinFlow: radius 16, border line tipis,
 * fokus ring teal 4px. Tinggi 44px agar target sentuh aman.
 */

const SOFT =
  "soft-input w-full px-4 text-[15px] text-text-primary " +
  "placeholder:text-text-muted disabled:opacity-45 read-only:opacity-80";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className = "", ...rest }, ref) => <input ref={ref} className={`${SOFT} h-11 ${className}`} {...rest} />,
);
Input.displayName = "Input";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className = "", ...rest }, ref) => <select ref={ref} className={`${SOFT} h-11 cursor-pointer ${className}`} {...rest} />,
);
Select.displayName = "Select";

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className = "", ...rest }, ref) => <textarea ref={ref} className={`${SOFT} min-h-24 py-3 ${className}`} {...rest} />,
);
Textarea.displayName = "Textarea";

/**
 * Label 13/600 di atas input, dengan penanda wajib, hint, dan pesan error
 * per-field. Error diumumkan lewat role="alert" agar terbaca pembaca layar.
 */
export function Field({
  label,
  required = false,
  hint,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-semibold text-text-secondary">
        {label}
        {required && (
          <span className="text-danger-text" aria-hidden>
            {" *"}
          </span>
        )}
      </span>
      {children}
      {hint && !error && <span className="text-xs text-text-muted">{hint}</span>}
      {error && (
        <span role="alert" className="text-xs font-semibold text-danger-text">
          {error}
        </span>
      )}
    </label>
  );
}
