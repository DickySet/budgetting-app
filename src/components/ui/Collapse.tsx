import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from '../../lib/cn'
import { softSpring, spring } from '../../lib/motion'
import { useToggle } from '../../hooks/usePersistentState'
import { Icon } from '../Icon'

/** Isi yang membuka/menutup dengan animasi tinggi. */
export function Collapse({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="collapse"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={softSpring}
          className={cn('overflow-hidden', className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Panah yang berputar mengikuti buka/tutup. */
export function Chevron({ open, size = 16 }: { open: boolean; size?: number }) {
  return (
    <motion.span animate={{ rotate: open ? 180 : 0 }} transition={spring} className="inline-grid">
      <Icon name="down" size={size} />
    </motion.span>
  )
}

/**
 * Judul yang bisa diketuk untuk membuka isinya. `persistKey` mengingat status buka di perangkat ini.
 */
export function Disclosure({
  title, children, persistKey, defaultOpen = false, variant = 'card', className
}: { title: ReactNode; children: ReactNode; persistKey?: string; defaultOpen?: boolean; variant?: 'card' | 'plain'; className?: string }) {
  const [open, toggle] = useToggle(persistKey, defaultOpen)
  return (
    <div className={cn(variant === 'card' && 'rounded-[20px] bg-surface px-3.5', className)}>
      <button
        type="button"
        aria-expanded={open}
        onClick={toggle}
        className={cn('flex w-full items-center justify-between gap-3 text-left', variant === 'card' ? 'py-3.5 font-medium' : 'py-1.5 text-[13px] text-ink-2')}
      >
        {title}
        <Chevron open={open} size={variant === 'card' ? 16 : 14} />
      </button>
      {/* isian di dalam kartu putih memakai warna krem supaya tetap terlihat */}
      <Collapse open={open}><div className="[--surface:var(--zone)]">{children}</div></Collapse>
    </div>
  )
}
