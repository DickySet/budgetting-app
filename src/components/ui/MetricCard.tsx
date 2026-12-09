import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../lib/cn'
import { itemVariants, spring } from '../../lib/motion'
import { rpShort } from '../../format'
import { Icon, type IconName } from '../Icon'
import { AnimatedNumber } from './numbers'

/**
 * Pil perubahan "▲ 6%". `naikBaik=false` untuk angka yang lebih baik bila turun (pengeluaran).
 * Segitiga + tanda membuat artinya tidak bergantung pada warna saja.
 */
export function TrendPill({ percent, naikBaik = true, className }: { percent: number | null | undefined; naikBaik?: boolean; className?: string }) {
  if (percent == null || !Number.isFinite(percent)) return null
  const arah = Math.abs(percent) < 0.05 ? 0 : percent > 0 ? 1 : -1
  const baik = arah === 0 ? null : (arah > 0) === naikBaik
  return (
    <span
      className={cn(
        'inline-flex h-5 items-center gap-0.5 rounded-full px-1.5 text-[11px] font-semibold whitespace-nowrap tabular',
        baik === true && 'bg-up/14 text-up',
        baik === false && 'bg-down/12 text-down',
        baik === null && 'bg-zone text-ink-2',
        className
      )}
    >
      <i aria-hidden="true" className="text-[8px] not-italic">{arah > 0 ? '▲' : arah < 0 ? '▼' : '•'}</i>
      {Math.abs(percent).toLocaleString('id-ID', { maximumFractionDigits: Math.abs(percent) < 10 ? 1 : 0 })}%
    </span>
  )
}

type MetricCardProps = {
  label: ReactNode
  value: number
  icon: IconName
  format?: (n: number) => string
  /** pil di bawah angka, mis. <TrendPill/> */
  badge?: ReactNode
  /** teks kecil di samping pil */
  foot?: ReactNode
  /** kartu gelap bergradasi untuk angka yang paling penting */
  highlight?: boolean
  /** sm: deret 3 kartu di HP. lg: dasbor laptop. */
  size?: 'sm' | 'lg'
  tone?: 'neg'
  onClick?: () => void
  className?: string
}

/** Kartu angka kunci: ikon, label, angka yang menghitung, dan perubahan. */
export function MetricCard({
  label, value, icon, format = rpShort, badge, foot, highlight, size = 'lg', tone, onClick, className
}: MetricCardProps) {
  const sm = size === 'sm'
  const isi = (
    <>
      {highlight && <span aria-hidden="true" className="pointer-events-none absolute -right-6 -bottom-8 size-24 rounded-full border-[14px] border-ink/[0.07]" />}
      <div className="flex items-start justify-between gap-2">
        <span className={cn('font-medium text-ink-2', sm ? 'text-[12px] leading-tight' : 'text-[14px]')}>{label}</span>
        <span className={cn('grid shrink-0 place-items-center', sm ? 'size-7 rounded-[9px]' : 'size-9 rounded-xl', highlight ? 'bg-ink/12 text-ink' : 'bg-zone text-ink')}>
          <Icon name={icon} size={sm ? 14 : 17} stroke={2} />
        </span>
      </div>
      <AnimatedNumber
        value={value}
        format={format}
        className={cn(
          'amt block font-display font-semibold whitespace-nowrap',
          sm ? 'mt-2 text-[clamp(15px,4.6vw,19px)] leading-tight tracking-tight' : 'mt-3 text-[30px] leading-none tracking-[-0.025em]',
          tone === 'neg' && value < 0 && 'text-down'
        )}
      />
      {(badge || foot) && (
        <div className={cn('flex flex-wrap items-center gap-x-1.5 gap-y-1 text-ink-2', sm ? 'mt-2 text-[11px]' : 'mt-3 text-[12px]')}>
          {badge}
          {foot && <span className="truncate">{foot}</span>}
        </div>
      )}
    </>
  )
  const cls = cn(
    'relative flex min-w-0 flex-col overflow-hidden text-left',
    sm ? 'rounded-[20px] p-3' : 'rounded-[20px] p-4',
    highlight ? 'on-brand card-grad shadow-card' : 'border border-rule bg-surface shadow-card',
    className
  )
  return onClick ? (
    <motion.button type="button" variants={itemVariants} onClick={onClick} whileTap={{ scale: 0.96 }} whileHover={{ y: -2 }} transition={spring} className={cls}>
      {isi}
    </motion.button>
  ) : (
    <motion.div variants={itemVariants} whileHover={sm ? undefined : { y: -2 }} transition={spring} className={cls}>{isi}</motion.div>
  )
}
