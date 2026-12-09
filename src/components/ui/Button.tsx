import type { ReactNode } from 'react'
import { motion, type HTMLMotionProps } from 'motion/react'
import { cn } from '../../lib/cn'
import { spring, tapScale } from '../../lib/motion'
import { Icon, type IconName } from '../Icon'

const VARIANT = {
  primary: 'bg-brand-grad text-on-brand',
  soft: 'bg-zone text-ink',
  surface: 'bg-surface text-ink',
  danger: 'bg-zone text-down',
  ghost: 'bg-transparent text-brand'
} as const

const SIZE = {
  lg: 'h-13 rounded-2xl px-5 font-display text-[15px] font-semibold',
  md: 'h-11 rounded-full px-4 font-display text-[15px] font-semibold',
  sm: 'h-8 rounded-full px-3 font-display text-sm font-semibold',
  link: 'h-auto rounded-md px-0 py-1 font-sans text-[15px] font-medium'
} as const

export type ButtonProps = Omit<HTMLMotionProps<'button'>, 'children'> & {
  children?: ReactNode
  variant?: keyof typeof VARIANT
  size?: keyof typeof SIZE
  icon?: IconName
  /** Isi sisa lebar baris (flex-1). */
  grow?: boolean
  /** Ikon berputar (mis. saat memuat). */
  spinning?: boolean
}

/** Tombol standar dengan animasi tekan. */
export function Button({ variant = 'soft', size = 'lg', icon, grow, spinning, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <motion.button
      type={type}
      whileTap={rest.disabled ? undefined : tapScale}
      transition={spring}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap disabled:opacity-45',
        VARIANT[variant], SIZE[size], grow && 'flex-1', className
      )}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === 'sm' ? 15 : 18} className={spinning ? 'animate-spin' : undefined} />}
      {children}
    </motion.button>
  )
}

type IconButtonProps = HTMLMotionProps<'button'> & { icon: IconName; label: string; size?: number; soft?: boolean }

/** Tombol bulat berisi ikon saja; `label` wajib untuk pembaca layar. */
export function IconButton({ icon, label, size = 20, soft, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <motion.button
      type={type}
      aria-label={label}
      whileTap={{ scale: 0.88 }}
      transition={spring}
      className={cn('grid size-11 shrink-0 place-items-center rounded-full text-ink', soft && 'bg-zone', className)}
      {...rest}
    >
      <Icon name={icon} size={size} />
    </motion.button>
  )
}
