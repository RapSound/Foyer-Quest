'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X } from 'lucide-react';
import { Illustration } from './illustrations';

export type ButtonVariant = 'primary' | 'violet' | 'teal' | 'gold' | 'secondary' | 'ghost' | 'danger';
export type BadgeTone = 'blue' | 'violet' | 'teal' | 'gold' | 'rose' | 'sky' | 'gray' | 'green' | 'red';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg' | 'icon';
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
  loading?: boolean;
}

export function Button({ variant = 'primary', size = 'md', icon, iconRight, loading, children, className = '', disabled, ...props }: ButtonProps) {
  return (
    <button
      className={`fq-btn fq-btn-${variant} ${size !== 'md' ? `fq-btn-${size}` : ''} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
      {iconRight}
    </button>
  );
}

export function Card({ children, className = '', hover, onClick }: { children: React.ReactNode; className?: string; hover?: boolean; onClick?: () => void }) {
  return (
    <div className={`fq-card ${hover ? 'fq-card-hover cursor-pointer' : ''} ${className}`} onClick={onClick}>
      {children}
    </div>
  );
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  illustration?: string;
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md', illustration }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;
  const maxW = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
  return createPortal(
    <div className="fq-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`fq-modal ${maxW}`} role="dialog" aria-modal="true">
        <div className="flex items-start gap-4 px-6 pt-6 pb-2 sm:px-8 sm:pt-8">
          {illustration && <Illustration name={illustration} size={64} className="shrink-0" />}
          <div className="min-w-0 flex-1">
            {title && <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>}
            {subtitle && <p className="mt-1 text-sm text-[var(--ink-soft)]">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Fermer" className="fq-btn fq-btn-ghost fq-btn-icon -mt-1 -mr-2">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="fq-scroll flex-1 overflow-y-auto px-6 py-4 sm:px-8">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--line)] px-6 py-4 sm:px-8">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Field({ label, hint, error, children, required }: { label: string; hint?: string; error?: string; children: React.ReactNode; required?: boolean }) {
  return (
    <label className="block">
      <span className="fq-label">
        {label}
        {required && <span className="ml-1 text-[var(--rose)]">*</span>}
      </span>
      {children}
      {hint && !error && <span className="mt-1.5 block text-xs text-[var(--ink-faint)]">{hint}</span>}
      {error && <span className="mt-1.5 block text-xs font-medium text-[var(--danger)]">{error}</span>}
    </label>
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function Input({ className = '', invalid, ...props }, ref) {
  return <input ref={ref} className={`fq-input ${invalid ? 'fq-input-error' : ''} ${className}`} {...props} />;
});

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className = '', ...props }, ref) {
  return <textarea ref={ref} className={`fq-input min-h-[96px] resize-y ${className}`} {...props} />;
});

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className = '', children, ...props }, ref) {
  return (
    <select ref={ref} className={`fq-input appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%235b6583%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_1rem_center] bg-no-repeat pr-10 ${className}`} {...props}>
      {children}
    </select>
  );
});

export function Badge({ tone = 'gray', children, icon, className = '' }: { tone?: BadgeTone; children: React.ReactNode; icon?: React.ReactNode; className?: string }) {
  return (
    <span className={`fq-badge fq-badge-${tone} ${className}`}>
      {icon}
      {children}
    </span>
  );
}

export function ProgressBar({ value, max, gold, className = '' }: { value: number; max: number; gold?: boolean; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={`fq-progress ${gold ? 'fq-progress-gold' : ''} ${className}`} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

export function SectionHeader({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: React.ReactNode; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 sm:mb-10">
      <div className="min-w-0">
        {eyebrow && <p className="mb-2 text-xs font-bold tracking-[0.16em] text-[var(--violet)] uppercase">{eyebrow}</p>}
        <h1 className="max-w-3xl text-[1.7rem] leading-tight font-extrabold text-balance sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2.5 max-w-2xl text-base leading-relaxed text-[var(--ink-soft)]">{subtitle}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-3">{action}</div>}
    </div>
  );
}

export function EmptyState({ illustration = 'star', title, description, action }: { illustration?: string; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <Illustration name={illustration} size={112} className="fq-float mb-5" />
      <h3 className="text-lg font-bold">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm text-[var(--ink-soft)]">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export interface TabItem {
  id: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export function Tabs({ tabs, value, onChange }: { tabs: TabItem[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="fq-no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto rounded-full bg-[var(--muted)] p-1.5">
      {tabs.map((tab) => (
        <button key={tab.id} onClick={() => onChange(tab.id)} className={`fq-tab flex items-center gap-2 ${value === tab.id ? 'fq-tab-active' : 'hover:text-[var(--ink)]'}`}>
          {tab.icon}
          {tab.label}
          {typeof tab.count === 'number' && (
            <span className={`rounded-full px-2 py-0.5 text-xs ${value === tab.id ? 'bg-white/20 text-white' : 'bg-white text-[var(--ink-soft)]'}`}>{tab.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  tone = 'primary',
  onConfirm,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ButtonVariant;
  onConfirm: () => void;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {description && <p className="text-[var(--ink-soft)]">{description}</p>}
      {children}
    </Modal>
  );
}

export function Switch({ checked, onChange, label, description }: { checked: boolean; onChange: (next: boolean) => void; label?: string; description?: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      {(label || description) && (
        <div className="min-w-0">
          {label && <p className="font-semibold">{label}</p>}
          {description && <p className="mt-0.5 text-sm text-[var(--ink-soft)]">{description}</p>}
        </div>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? 'bg-[var(--violet)]' : 'bg-[#d9dcea]'}`}
      >
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-6' : 'left-1'}`} />
      </button>
    </div>
  );
}

export function Stat({ label, value, hint, icon, tone = 'violet' }: { label: string; value: React.ReactNode; hint?: string; icon?: React.ReactNode; tone?: BadgeTone }) {
  return (
    <div className="fq-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-[var(--ink-soft)]">{label}</p>
        {icon && <span className={`fq-badge fq-badge-${tone} p-2`}>{icon}</span>}
      </div>
      <p className="mt-3 text-3xl font-extrabold tracking-tight">{value}</p>
      {hint && <p className="mt-1.5 text-xs text-[var(--ink-faint)]">{hint}</p>}
    </div>
  );
}

export function Loader({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-3 text-[var(--ink-soft)]">
      <Loader2 className="h-7 w-7 animate-spin text-[var(--violet)]" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function Pill({ active, children, onClick }: { active?: boolean; children: React.ReactNode; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${active ? 'border-[var(--violet)] bg-[var(--violet-soft)] text-[#5a3fd6]' : 'border-[var(--line)] bg-white text-[var(--ink-soft)] hover:border-[#cfd4e6]'}`}
    >
      {children}
    </button>
  );
}

export function Divider({ label }: { label?: string }) {
  if (!label) return <div className="my-6 h-px bg-[var(--line)]" />;
  return (
    <div className="my-6 flex items-center gap-4">
      <div className="h-px flex-1 bg-[var(--line)]" />
      <span className="text-xs font-semibold tracking-wider text-[var(--ink-faint)] uppercase">{label}</span>
      <div className="h-px flex-1 bg-[var(--line)]" />
    </div>
  );
}
