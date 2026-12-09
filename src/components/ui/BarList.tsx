import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { softSpring } from '../../lib/motion'
import { rpShort } from '../../format'

export interface BarItem {
  key: string
  label: ReactNode
  value: number
}

/** Batang horizontal satu warna, diurutkan oleh pemanggil; panjang relatif ke nilai terbesar. */
export function BarList({ items }: { items: BarItem[] }) {
  const max = Math.max(1, ...items.map(i => i.value))
  return (
    <div className="py-1">
      {items.map((it, i) => (
        <div key={it.key} className="grid grid-cols-[minmax(6em,34%)_minmax(0,1fr)_auto] items-center gap-2.5 py-1.5 text-[15px]">
          <span className="truncate">{it.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-zone">
            <motion.span
              className="block h-full rounded-full bg-brand-grad"
              initial={{ width: 0 }}
              animate={{ width: `${(it.value / max) * 100}%` }}
              transition={{ ...softSpring, delay: 0.05 + i * 0.04 }}
            />
          </span>
          <span className="amt text-right font-display font-medium whitespace-nowrap tabular">{rpShort(it.value)}</span>
        </div>
      ))}
    </div>
  )
}
