import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { animate, motion, useReducedMotion } from 'motion/react'
import { cn } from '../../lib/cn'
import { easeOut, itemVariants, spring, tapScale } from '../../lib/motion'
import { pct, rpDigits, rpShort, signedRp } from '../../format'

/**
 * Angka yang menghitung naik ke nilainya (dari 0 saat muncul, dari nilai lama saat berubah).
 * Teks ditulis langsung ke DOM per frame supaya tidak memicu render React.
 */
export function AnimatedNumber({ value, format, className, duration = 0.9 }: { value: number; format: (n: number) => string; className?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(0)
  const fmt = useRef(format)
  fmt.current = format
  const reduce = useReducedMotion()

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (reduce) {
      shown.current = value
      el.textContent = fmt.current(value)
      return
    }
    el.textContent = fmt.current(shown.current)
    const controls = animate(shown.current, value, {
      duration,
      ease: easeOut,
      onUpdate: v => {
        shown.current = v
        el.textContent = fmt.current(v)
      }
    })
    return () => controls.stop()
  }, [value, duration, reduce])

  return (
    <span className={cn('tabular', className)}>
      <span ref={ref} aria-hidden="true" />
      <span className="sr-only">{format(value)}</span>
    </span>
  )
}

/** Saldo utama: "Rp" kecil, digit besar yang menghitung. */
export function Money({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('amt block font-display text-[clamp(38px,12vw,54px)] leading-[1.08] font-semibold tracking-[-0.035em] whitespace-nowrap', className)}>
      {value < 0 && '−'}
      <span className="mr-[0.2em] align-[0.55em] text-[0.5em] tracking-normal text-ink-2">Rp</span>
      <AnimatedNumber value={Math.abs(value)} format={rpDigits} />
    </span>
  )
}

/** Deret ubin angka ringkas. */
export function Stats({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div variants={itemVariants} className={cn('grid auto-cols-fr grid-flow-col gap-2', className)}>
      {children}
    </motion.div>
  )
}

type StatProps = {
  label: ReactNode
  value: number
  format?: (n: number) => string
  /** Warnai merah bila negatif. */
  warnNegative?: boolean
  extra?: ReactNode
  onClick?: () => void
}

export function Stat({ label, value, format = rpShort, warnNegative, extra, onClick }: StatProps) {
  const body = (
    <>
      <span className="text-[13px] text-ink-2">{label}</span>
      <AnimatedNumber
        value={value}
        format={format}
        className={cn(
          'amt mt-0.5 font-display text-[clamp(15px,4.4vw,18px)] leading-tight font-semibold tracking-tight whitespace-nowrap',
          warnNegative && value < 0 && 'text-down'
        )}
      />
      {extra}
    </>
  )
  const cls = 'flex min-w-0 flex-col items-start rounded-[18px] bg-surface px-3 pt-3 pb-3.5 text-left'
  return onClick ? (
    <motion.button type="button" onClick={onClick} whileTap={tapScale} transition={spring} className={cls}>{body}</motion.button>
  ) : (
    <div className={cls}>{body}</div>
  )
}

/** Untung/rugi: segitiga + tanda, jadi tidak bergantung pada warna saja. */
export function ProfitLoss({ value, percent, compact, className }: { value: number; percent?: number; compact?: boolean; className?: string }) {
  const arah = value > 0 ? 'up' : value < 0 ? 'down' : 'flat'
  return (
    <span className={cn('inline-flex items-baseline gap-1 font-display font-medium whitespace-nowrap', className)}>
      <i aria-hidden="true" className={cn('text-[11px] not-italic', arah === 'up' && 'text-up', arah === 'down' && 'text-down')}>
        {arah === 'up' ? '▲' : arah === 'down' ? '▼' : '•'}
      </i>
      {!compact && <span className="amt">{signedRp(value)}</span>}
      {percent !== undefined && <span className="text-ink-2">{compact ? pct(percent) : `(${pct(percent)})`}</span>}
    </span>
  )
}
