import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../lib/cn'
import { itemVariants, spring } from '../../lib/motion'
import { Icon, type IconName } from '../Icon'
import { useToggle } from '../../hooks/usePersistentState'
import { Chevron, Collapse } from './Collapse'

/** Lingkaran ikon / inisial di kiri baris. */
export function Glyph({ icon, text, tone = 'default' }: { icon?: IconName; text?: string; tone?: 'default' | 'in' | 'brand' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-11 shrink-0 place-items-center rounded-full font-display text-[17px] font-semibold',
        tone === 'brand' ? 'bg-brand-grad text-on-brand' : 'bg-zone text-ink',
        tone === 'in' && 'text-up'
      )}
    >
      {icon ? <Icon name={icon} size={20} /> : text}
    </span>
  )
}

type ListRowProps = {
  leading?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  trailing?: ReactNode
  onClick?: () => void
  expanded?: boolean
  className?: string
}

/** Baris daftar: ikon, judul + keterangan, nilai di kanan. Bisa diketuk bila ada `onClick`. */
export function ListRow({ leading, title, subtitle, trailing, onClick, expanded, className }: ListRowProps) {
  const content = (
    <>
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        {subtitle && <span className="mt-px block truncate text-[13px] text-ink-2">{subtitle}</span>}
      </span>
      {trailing !== undefined && <span className="shrink-0 text-right">{trailing}</span>}
    </>
  )
  const base = cn('-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-2xl px-2 py-2.5 text-left text-ink', className)
  if (!onClick) return <div className={base}>{content}</div>
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      whileTap={{ scale: 0.98 }}
      transition={spring}
      className={cn(base, 'transition-colors duration-150 active:bg-zone')}
    >
      {content}
    </motion.button>
  )
}

/** Nilai di kanan baris, opsional dengan keterangan kecil di bawahnya. */
export function RowValue({ children, sub, tone }: { children: ReactNode; sub?: ReactNode; tone?: 'in' | 'muted' | 'neg' }) {
  return (
    <>
      <span
        className={cn(
          'amt block font-display font-medium whitespace-nowrap tabular',
          tone === 'in' && 'text-up', tone === 'muted' && 'text-ink-2', tone === 'neg' && 'text-down'
        )}
      >
        {children}
      </span>
      {sub && <span className="mt-px block text-[13px] whitespace-nowrap text-ink-2">{sub}</span>}
    </>
  )
}

/** Kartu putih bersudut untuk mengelompokkan baris. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('rounded-[20px] bg-surface px-3.5', className)}>{children}</div>
}

/** Bagian halaman: judul + aksi di kanan + isi. Ikut animasi muncul bergiliran. */
export function Section({
  title, action, children, className, lipat, ringkas
}: {
  title?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  /** kunci penyimpanan: judul jadi tombol buka/tutup, statusnya diingat di perangkat ini (awalnya tertutup) */
  lipat?: string
  /** ringkasan kecil di samping judul saat tertutup, mis. "Aktif" */
  ringkas?: ReactNode
}) {
  if (lipat) return <SectionLipat {...{ title, children, className, lipat, ringkas }} />
  return (
    <motion.section variants={itemVariants} className={cn('mt-6', className)}>
      {title && (
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[19px] font-semibold tracking-tight">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </motion.section>
  )
}

function SectionLipat({ title, children, className, lipat, ringkas }: { title?: ReactNode; children: ReactNode; className?: string; lipat: string; ringkas?: ReactNode }) {
  const [open, toggle] = useToggle(lipat, false)
  return (
    <motion.section variants={itemVariants} className={cn('mt-6', className)}>
      <button type="button" aria-expanded={open} onClick={toggle} className="group flex w-full items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3.5 text-left shadow-card">
        <h2 className="font-display text-[19px] font-semibold tracking-tight">{title}</h2>
        <span className="inline-flex items-center gap-2 text-[14px] text-ink-2">
          {!open && ringkas}
          <Chevron open={open} />
        </span>
      </button>
      <Collapse open={open}><div className="pt-3">{children}</div></Collapse>
    </motion.section>
  )
}

/** Kapsul kecil: perubahan, status, atau tombol mini. */
export function Badge({ children, icon, onClick, className }: { children: ReactNode; icon?: IconName; onClick?: () => void; className?: string }) {
  const cls = cn('inline-flex h-8 items-center gap-1.5 rounded-full bg-zone px-3 text-sm whitespace-nowrap', className)
  const inner = (
    <>
      {icon && <Icon name={icon} size={14} />}
      {children}
    </>
  )
  return onClick ? (
    <motion.button type="button" onClick={onClick} whileTap={{ scale: 0.93 }} transition={spring} className={cls}>{inner}</motion.button>
  ) : (
    <span className={cls}>{inner}</span>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="flex flex-col items-start gap-1.5 py-8 text-ink-2">{children}</div>
}
