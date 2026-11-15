import { forwardRef, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Loader2,
  ChevronDown,
  Check,
  AlertCircle,
  CheckCircle2,
  Info,
  Inbox,
} from 'lucide-react';
import { cn, initials } from '../lib/utils';
import { useUI } from '../store/ui';

export const Logo = ({ size = 34, showWord = true, className = '' }) => (
  <span className={cn('inline-flex items-center gap-2.5', className)}>
    <span
      className="relative inline-flex shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-soft"
      style={{ width: size, height: size }}
    >
      <span className="text-[0.95em] font-extrabold tracking-tight" style={{ fontSize: size * 0.5 }}>
        L
      </span>
      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-white" />
    </span>
    {showWord && <span className="text-[17px] font-extrabold tracking-tight text-ink-900">LINKUP</span>}
  </span>
);

const buttonVariants = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 shadow-sm shadow-brand-600/20',
  secondary: 'bg-white text-ink-800 border border-line hover:border-ink-300 hover:bg-ink-50',
  soft: 'bg-brand-50 text-brand-700 hover:bg-brand-100',
  ghost: 'text-ink-600 hover:bg-ink-100 hover:text-ink-900',
  danger: 'bg-rose-600 text-white hover:bg-rose-700',
  'danger-soft': 'bg-rose-50 text-rose-700 hover:bg-rose-100',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700',
  dark: 'bg-ink-900 text-white hover:bg-ink-800',
};

const buttonSizes = {
  xs: 'h-7 px-2.5 text-xs gap-1.5 rounded-lg',
  sm: 'h-9 px-3.5 text-sm gap-2 rounded-xl',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-11 px-5 text-[15px] gap-2 rounded-xl',
  icon: 'h-9 w-9 rounded-full',
};

export const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading,
    className,
    children,
    disabled,
    icon: Icon,
    iconRight: IconRight,
    as: Comp = 'button',
    type = 'button',
    ...props
  },
  ref
) {
  const iconSize = size === 'xs' ? 13 : size === 'lg' ? 18 : 16;
  const isButton = Comp === 'button';
  return (
    <Comp
      ref={ref}
      type={isButton ? type : undefined}
      disabled={isButton ? disabled || loading : undefined}
      className={cn(
        'inline-flex select-none items-center justify-center font-semibold transition duration-150 disabled:cursor-not-allowed disabled:opacity-55',
        buttonVariants[variant] || buttonVariants.primary,
        buttonSizes[size] || buttonSizes.md,
        className
      )}
      {...props}
    >
      {loading ? <Loader2 size={iconSize} className="animate-spin" /> : Icon ? <Icon size={iconSize} /> : null}
      {children}
      {IconRight && <IconRight size={iconSize} />}
    </Comp>
  );
});

export const IconButton = forwardRef(function IconButton({ label, className, children, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-500 transition hover:bg-ink-100 hover:text-ink-900',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
});

export const Avatar = ({ user, src, name, size = 44, online, ring, className = '', onClick }) => {
  const url = src || user?.avatar;
  const label = name || user?.name || '';
  const fontSize = Math.max(11, Math.round(size * 0.36));
  return (
    <span
      onClick={onClick}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-brand-100 to-brand-50 font-semibold text-brand-700',
        ring && 'ring-2 ring-white',
        onClick && 'cursor-pointer',
        className
      )}
      style={{ width: size, height: size, fontSize }}
      title={label}
    >
      {url ? (
        <img src={url} alt={label} className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span>{initials(label)}</span>
      )}
      {online && (
        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
      )}
    </span>
  );
};

export const Card = ({ className, children, ...props }) => (
  <div className={cn('card', className)} {...props}>
    {children}
  </div>
);

const badgeTones = {
  neutral: 'bg-ink-100 text-ink-700',
  brand: 'bg-brand-50 text-brand-700',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-700',
  danger: 'bg-rose-50 text-rose-700',
  violet: 'bg-violet-50 text-violet-700',
  outline: 'border border-line text-ink-600',
};

export const Badge = ({ tone = 'neutral', className, children }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5',
      badgeTones[tone] || badgeTones.neutral,
      className
    )}
  >
    {children}
  </span>
);

export const Input = forwardRef(function Input({ label, hint, error, className, suffix, ...props }, ref) {
  return (
    <label className="block">
      {label && <span className="label">{label}</span>}
      <span className="relative block">
        <input ref={ref} className={cn('field', error && 'border-rose-300 focus:ring-rose-100', suffix && 'pr-10', className)} {...props} />
        {suffix && <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-ink-400">{suffix}</span>}
      </span>
      {error ? <span className="mt-1 block text-xs text-rose-600">{error}</span> : hint ? <span className="mt-1 block text-xs text-ink-400">{hint}</span> : null}
    </label>
  );
});

export const Textarea = forwardRef(function Textarea({ label, hint, error, className, rows = 4, ...props }, ref) {
  return (
    <label className="block">
      {label && <span className="label">{label}</span>}
      <textarea ref={ref} rows={rows} className={cn('field resize-y', error && 'border-rose-300', className)} {...props} />
      {error ? <span className="mt-1 block text-xs text-rose-600">{error}</span> : hint ? <span className="mt-1 block text-xs text-ink-400">{hint}</span> : null}
    </label>
  );
});

export const Select = forwardRef(function Select({ label, className, children, ...props }, ref) {
  return (
    <label className="block">
      {label && <span className="label">{label}</span>}
      <span className="relative block">
        <select ref={ref} className={cn('field appearance-none pr-9', className)} {...props}>
          {children}
        </select>
        <ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-400" />
      </span>
    </label>
  );
});

export const Checkbox = ({ label, checked, onChange, className, ...props }) => (
  <label className={cn('inline-flex cursor-pointer select-none items-center gap-2.5 text-sm text-ink-700', className)}>
    <span
      className={cn(
        'flex h-4.5 w-4.5 items-center justify-center rounded-[5px] border transition',
        checked ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300 bg-white'
      )}
      style={{ width: 18, height: 18 }}
    >
      {checked && <Check size={12} strokeWidth={3} />}
    </span>
    <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange?.(e.target.checked)} {...props} />
    {label && <span>{label}</span>}
  </label>
);

export const Switch = ({ checked, onChange, label }) => (
  <label className="flex cursor-pointer items-center justify-between gap-3">
    {label && <span className="text-sm font-medium text-ink-700">{label}</span>}
    <span className={cn('relative h-6 w-11 rounded-full transition', checked ? 'bg-brand-600' : 'bg-ink-200')}>
      <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange?.(e.target.checked)} />
    </span>
  </label>
);

export const Modal = ({ open, onClose, title, description, children, footer, size = 'md', className }) => {
  const panelRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4">
          <motion.div
            className="absolute inset-0 bg-ink-900/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            className={cn(
              'relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-lift sm:rounded-2xl',
              widths[size] || widths.md,
              className
            )}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.18 }}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[17px] font-bold text-ink-900">{title}</h2>
                {description && <p className="mt-0.5 text-sm text-ink-500">{description}</p>}
              </div>
              <IconButton label="Close dialog" onClick={onClose} className="-mr-1 -mt-1">
                <X size={18} />
              </IconButton>
            </div>
            <div className="overflow-y-auto px-5 py-4">{children}</div>
            {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-ink-50/60 px-5 py-3.5">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export const Dropdown = ({ trigger, children, align = 'right', className, width = 'w-56' }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className={cn('relative', className)}>
      <div onClick={() => setOpen((v) => !v)}>{trigger}</div>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.12 }}
            className={cn(
              'absolute z-50 mt-2 overflow-hidden rounded-xl border border-line bg-white p-1.5 shadow-lift',
              width,
              align === 'right' ? 'right-0' : align === 'left' ? 'left-0' : 'left-1/2 -translate-x-1/2'
            )}
            onClick={() => setOpen(false)}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const MenuItem = ({ icon: Icon, children, danger, className, ...props }) => (
  <button
    type="button"
    className={cn(
      'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-ink-700 transition hover:bg-ink-50',
      danger && 'text-rose-600 hover:bg-rose-50',
      className
    )}
    {...props}
  >
    {Icon && <Icon size={16} className="shrink-0 opacity-80" />}
    {children}
  </button>
);

export const Tabs = ({ tabs, value, onChange, className }) => (
  <div className={cn('flex items-center gap-1 overflow-x-auto', className)}>
    {tabs.map((t) => {
      const active = value === t.value;
      return (
        <button
          key={t.value}
          type="button"
          onClick={() => onChange(t.value)}
          className={cn(
            'relative flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition',
            active ? 'bg-white text-ink-900 shadow-soft' : 'text-ink-500 hover:bg-white/60 hover:text-ink-800'
          )}
        >
          {t.icon && <t.icon size={15} />}
          {t.label}
          {t.count ? <span className="rounded-full bg-brand-50 px-1.5 text-[11px] text-brand-700">{t.count}</span> : null}
        </button>
      );
    })}
  </div>
);

export const PageTabs = ({ tabs, value, onChange, className }) => (
  <div className={cn('flex gap-6 overflow-x-auto border-b border-line', className)}>
    {tabs.map((t) => {
      const active = t.value === value;
      return (
        <button
          key={t.value}
          type="button"
          onClick={() => onChange(t.value)}
          className={cn(
            'relative shrink-0 pb-3 pt-1 text-sm font-semibold transition',
            active ? 'text-brand-700' : 'text-ink-500 hover:text-ink-800'
          )}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1.5 text-xs text-ink-400">{t.count}</span>}
          {active && <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-brand-600" />}
        </button>
      );
    })}
  </div>
);

export const EmptyState = ({ icon: Icon = Inbox, title, description, action, className }) => (
  <div className={cn('flex flex-col items-center justify-center rounded-card border border-dashed border-line bg-white px-6 py-14 text-center', className)}>
    <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
      <Icon size={22} />
    </span>
    <h3 className="text-[15px] font-bold text-ink-900">{title}</h3>
    {description && <p className="mt-1 max-w-sm text-sm text-ink-500">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Spinner = ({ size = 20, className }) => <Loader2 size={size} className={cn('animate-spin text-brand-600', className)} />;

export const LoadingBlock = ({ label = 'Loading…' }) => (
  <div className="flex items-center justify-center gap-2 py-14 text-sm text-ink-500">
    <Spinner size={18} />
    {label}
  </div>
);

export const Skeleton = ({ className }) => <div className={cn('skeleton', className)} />;

export const PostSkeleton = () => (
  <div className="card space-y-4 p-5">
    <div className="flex items-center gap-3">
      <Skeleton className="h-11 w-11 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-3.5 w-40" />
        <Skeleton className="h-3 w-28" />
      </div>
    </div>
    <div className="space-y-2">
      <Skeleton className="h-3.5 w-full" />
      <Skeleton className="h-3.5 w-4/5" />
    </div>
    <Skeleton className="h-40 w-full rounded-xl" />
  </div>
);

export const Progress = ({ value = 0, className, tone = 'brand' }) => (
  <div className={cn('h-2 w-full overflow-hidden rounded-full bg-ink-100', className)}>
    <div
      className={cn('h-full rounded-full transition-all duration-500', tone === 'success' ? 'bg-emerald-500' : tone === 'amber' ? 'bg-amber-500' : 'bg-brand-600')}
      style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
    />
  </div>
);

export const ErrorState = ({ message = 'Something went wrong.', onRetry }) => (
  <div className="flex flex-col items-center gap-3 rounded-card border border-rose-100 bg-rose-50/50 px-6 py-12 text-center">
    <AlertCircle className="text-rose-500" />
    <p className="text-sm font-medium text-rose-800">{message}</p>
    {onRetry && (
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Try again
      </Button>
    )}
  </div>
);

export const ToastHost = () => {
  const { toasts, dismiss } = useUI();
  const icons = { success: CheckCircle2, error: AlertCircle, info: Info };
  const tones = { success: 'text-emerald-600', error: 'text-rose-600', info: 'text-brand-600' };
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-[76px] z-[90] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:left-auto sm:right-6 sm:items-end">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = icons[t.type] || Info;
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-white px-4 py-3 text-sm shadow-lift"
            >
              <Icon size={18} className={cn('mt-0.5 shrink-0', tones[t.type] || tones.info)} />
              <p className="flex-1 text-ink-700">{t.message}</p>
              <button onClick={() => dismiss(t.id)} className="text-ink-400 hover:text-ink-700" aria-label="Dismiss">
                <X size={15} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>,
    document.body
  );
};
