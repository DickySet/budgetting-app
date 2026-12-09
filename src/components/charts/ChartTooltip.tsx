import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'

/** Kotak keterangan yang mengikuti titik/batang yang disorot; tetap di dalam lebar grafik. */
export function ChartTooltip({ open, x, width, top = 4, children }: { open: boolean; x: number; width: number; top?: number; children: ReactNode }) {
  const W = 184
  const left = Math.max(0, Math.min(width - W, x - W / 2))
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="pointer-events-none absolute z-10 rounded-xl border border-rule bg-surface px-3 py-2 text-[13px] shadow-[0_8px_24px_rgb(36_21_13/0.14)]"
          style={{ width: W, top }}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0, left }}
          exit={{ opacity: 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 40 }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function TooltipRow({ swatch, label, value }: { swatch?: string; label: ReactNode; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-0.5">
      <span className="inline-flex items-center gap-1.5 text-ink-2">
        {swatch && <i className={`inline-block size-2.5 rounded-[3px] ${swatch}`} />}
        {label}
      </span>
      <b className="amt font-display font-semibold tabular">{value}</b>
    </div>
  )
}
