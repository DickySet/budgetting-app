import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../lib/cn'
import { itemVariants, softSpring } from '../../lib/motion'
import { rpShort } from '../../format'

/** Kartu putih berjudul untuk tampilan laporan (laptop). */
export function Panel({
  title, subtitle, action, children, className
}: { title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <motion.section variants={itemVariants} className={cn('rounded-[24px] border border-rule bg-surface p-5 shadow-card break-inside-avoid', className)}>
      {(title || action) && (
        <header className="mb-4 flex items-start justify-between gap-4">
          <div>
            {title && <h2 className="font-display text-[17px] font-semibold tracking-tight">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-[13px] text-ink-2">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </motion.section>
  )
}

/**
 * Perubahan dibanding periode lalu, dengan segitiga (tidak bergantung warna saja).
 * `naikBaik=false` untuk angka yang lebih baik bila turun, mis. pengeluaran.
 */
export function Delta({
  value, percent, naikBaik = true, format = rpShort, className
}: { value: number; percent?: number | null; naikBaik?: boolean; format?: (n: number) => string; className?: string }) {
  const arah = value > 0 ? 1 : value < 0 ? -1 : 0
  const baik = arah === 0 ? null : (arah > 0) === naikBaik
  return (
    <span className={cn('inline-flex items-baseline gap-1 text-[13px] font-medium whitespace-nowrap', baik === true && 'text-up', baik === false && 'text-down', baik === null && 'text-ink-2', className)}>
      <i aria-hidden="true" className="text-[10px] not-italic">{arah > 0 ? '▲' : arah < 0 ? '▼' : '•'}</i>
      <span className="amt">{arah < 0 ? '−' : arah > 0 ? '+' : ''}{format(Math.abs(value))}</span>
      {percent != null && Number.isFinite(percent) && <span>({Math.abs(percent).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%)</span>}
    </span>
  )
}

/** Batang porsi 0..1, untuk kolom tabel. */
export function ShareBar({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('block h-2 w-full overflow-hidden rounded-full bg-zone', className)}>
      <motion.span
        className="block h-full rounded-full bg-series-1"
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }}
        transition={softSpring}
      />
    </span>
  )
}

export interface Kolom<T> {
  key: string
  label: ReactNode
  render: (row: T) => ReactNode
  align?: 'left' | 'right'
  className?: string
}

/** Tabel data sederhana: kolom didefinisikan sekali, baris dirender otomatis. */
export function DataTable<T>({
  rows, columns, rowKey, footer, empty = 'Belum ada data.', onRowClick
}: { rows: T[]; columns: Kolom<T>[]; rowKey: (row: T) => string; footer?: ReactNode; empty?: ReactNode; onRowClick?: (row: T) => void }) {
  if (!rows.length) return <p className="py-6 text-[15px] text-ink-2">{empty}</p>
  const align = (c: Kolom<T>) => (c.align === 'right' ? 'text-right' : 'text-left')
  return (
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="w-full border-collapse text-[14px]">
        <thead>
          <tr className="border-b border-rule text-[12px] text-ink-2">
            {columns.map(c => <th key={c.key} scope="col" className={cn('px-3 pb-2.5 font-medium first:pl-0 last:pr-0', align(c), c.className)}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr
              key={rowKey(r)}
              onClick={onRowClick && (() => onRowClick(r))}
              className={cn('border-b border-rule transition-colors last:border-0 hover:bg-zone/50', onRowClick && 'cursor-pointer')}
            >
              {columns.map(c => (
                <td key={c.key} className={cn('px-3 py-3 align-middle first:pl-0 last:pr-0', align(c), c.align === 'right' && 'font-display tabular whitespace-nowrap', c.className)}>
                  {c.render(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && <tfoot className="border-t-2 border-rule-strong font-semibold">{footer}</tfoot>}
      </table>
    </div>
  )
}
