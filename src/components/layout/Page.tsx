import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../lib/cn'
import { bodyVariants, itemVariants, pageVariants } from '../../lib/motion'

/** Wadah satu halaman; render di dalam <AnimatePresence mode="wait"> dengan key unik per halaman. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <motion.div variants={pageVariants} initial="hidden" animate="show" exit="exit">
      {children}
    </motion.div>
  )
}

/** Blok coklat di atas halaman (HP). Di laptop menjadi kepala halaman biasa. Latar tetap diam, isinya yang beranimasi. */
export function Hero({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('-mx-4 px-4 pt-3.5 pb-12 max-lg:on-brand max-lg:hero-bg lg:mx-0 lg:px-0 lg:pt-0 lg:pb-6', className)}>
      <motion.div variants={itemVariants}>{children}</motion.div>
    </div>
  )
}

export function HeroTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h1 className="font-display text-[30px] leading-tight font-semibold tracking-tight">{children}</h1>
      {aside && <span className="text-[15px] text-ink-2">{aside}</span>}
    </div>
  )
}

/** Lembaran krem bersudut yang menumpuk di atas blok coklat (HP); di laptop hanya wadah. */
export function Body({ children }: { children: ReactNode }) {
  return (
    <motion.div variants={bodyVariants} className="relative -mx-4 -mt-7 min-h-[45vh] rounded-t-sheet bg-bg px-4 pt-5 pb-2 lg:m-0 lg:min-h-0 lg:rounded-none lg:p-0">
      {children}
    </motion.div>
  )
}

/** Kepala halaman di laptop: label kecil, judul, keterangan, dan aksi di kanan (filter, tombol). */
export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow?: ReactNode; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <motion.header variants={itemVariants} className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="text-[13px] font-medium tracking-wide text-ink-2 uppercase">{eyebrow}</p>}
        <h1 className="mt-1 font-display text-[32px] leading-tight font-semibold tracking-[-0.025em]">{title}</h1>
        {subtitle && <p className="mt-1 text-[14px] text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 print:hidden">{actions}</div>}
    </motion.header>
  )
}
