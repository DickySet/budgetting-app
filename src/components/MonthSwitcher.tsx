import { useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { geserBulan, namaBulan } from '../format'
import { softSpring } from '../lib/motion'
import { cn } from '../lib/cn'
import { IconButton } from './ui'

/** Pindah bulan; judul bulan meluncur sesuai arah. */
export function MonthSwitcher({ value, onChange, className }: { value: string; onChange: (ym: string) => void; className?: string }) {
  const arah = useRef(1)
  const geser = (d: number) => {
    arah.current = d
    onChange(geserBulan(value, d))
  }
  return (
    <div className={cn('mt-3 flex items-center justify-between', className)}>
      <IconButton icon="left" label="Bulan sebelumnya" soft onClick={() => geser(-1)} />
      <div className="relative h-7 flex-1 overflow-hidden text-center">
        <AnimatePresence initial={false} custom={arah.current} mode="popLayout">
          <motion.b
            key={value}
            custom={arah.current}
            variants={{
              enter: (d: number) => ({ x: d * 48, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => ({ x: d * -48, opacity: 0 })
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={softSpring}
            className="absolute inset-0 font-display text-[19px] font-semibold tracking-tight"
          >
            {namaBulan(value)}
          </motion.b>
        </AnimatePresence>
      </div>
      <IconButton icon="right" label="Bulan berikutnya" soft onClick={() => geser(1)} />
    </div>
  )
}
