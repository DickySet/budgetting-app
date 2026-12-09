import { useId } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../lib/cn'
import { spring } from '../../lib/motion'

export interface Option<T extends string> {
  value: T
  label: string
}

/**
 * Pilihan tunggal dengan indikator yang meluncur.
 * `fill`: lebar penuh dalam satu wadah (tema, jenis). `scroll`: chip bisa digeser (filter).
 */
export function Segmented<T extends string>({
  value, options, onChange, variant = 'fill', className, label
}: { value: T; options: readonly Option<T>[]; onChange: (v: T) => void; variant?: 'fill' | 'scroll'; className?: string; label?: string }) {
  const id = useId()
  const scroll = variant === 'scroll'
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        scroll
          ? 'no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4'
          : 'grid auto-cols-fr grid-flow-col gap-1 rounded-full bg-zone p-1',
        className
      )}
    >
      {options.map(o => {
        const on = o.value === value
        return (
          <motion.button
            type="button"
            key={o.value}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            whileTap={{ scale: 0.95 }}
            transition={spring}
            className={cn(
              'relative truncate rounded-full font-medium transition-colors duration-200',
              scroll ? 'h-9 shrink-0 bg-zone px-4 text-[15px]' : 'h-10 px-2 text-[15px]',
              on ? 'text-bg' : 'text-ink'
            )}
          >
            {on && <motion.span layoutId={`seg${id}`} transition={spring} className="absolute inset-0 rounded-full bg-ink" />}
            <span className="relative">{o.label}</span>
          </motion.button>
        )
      })}
    </div>
  )
}

/** Chip yang bisa diketuk untuk memilih / membatalkan satu nilai (kategori cepat). */
export function ChipGroup({ options, value, onChange, label }: { options: string[]; value: string; onChange: (v: string) => void; label?: string }) {
  return (
    <div role="group" aria-label={label} className="-mt-0.5 mb-3.5 flex flex-wrap gap-1.5">
      {options.map(o => {
        const on = o === value
        return (
          <motion.button
            type="button"
            key={o}
            aria-pressed={on}
            onClick={() => onChange(on ? '' : o)}
            whileTap={{ scale: 0.92 }}
            transition={spring}
            className={cn(
              'h-9 rounded-full px-3.5 text-[15px] transition-colors duration-200',
              on ? 'bg-brand-grad font-semibold text-on-brand' : 'bg-surface text-ink'
            )}
          >
            {o}
          </motion.button>
        )
      })}
    </div>
  )
}
