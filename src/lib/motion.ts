import type { Transition, Variants } from 'motion/react'

/** Pegas standar untuk tombol, indikator, dan perubahan layout. */
export const spring: Transition = { type: 'spring', stiffness: 520, damping: 38, mass: 0.7 }
/** Pegas lebih lembut untuk elemen besar (halaman, sheet). */
export const softSpring: Transition = { type: 'spring', stiffness: 300, damping: 32 }
export const easeOut = [0.16, 1, 0.3, 1] as const

export const tapScale = { scale: 0.96 }

/** Wadah halaman: anak-anaknya muncul bergiliran. */
export const pageVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
  exit: {}
}

/** Lembaran konten naik dari bawah, lalu bagian-bagiannya muncul bergiliran. */
export const bodyVariants: Variants = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0, transition: { ...softSpring, staggerChildren: 0.05, delayChildren: 0.04 } },
  exit: { opacity: 0, y: 16, transition: { duration: 0.14 } }
}

/** Satu bagian di dalam halaman. */
export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: softSpring },
  exit: { opacity: 0, transition: { duration: 0.1 } }
}
