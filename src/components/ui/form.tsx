import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../lib/cn'
import { spring } from '../../lib/motion'
import { parseNominal, rp } from '../../format'
import { Icon } from '../Icon'

const control =
  'h-13 w-full rounded-[14px] border border-transparent bg-surface px-3.5 text-base text-ink outline-none ' +
  'transition-[border-color,box-shadow] duration-200 placeholder:text-ink-2/60 focus:border-accent'

/** Label + isian + petunjuk. Pakai `as="div"` bila isinya bukan satu input (mis. Segmented). */
export function Field({ label, hint, children, as = 'label', className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; as?: 'label' | 'div'; className?: string }) {
  const Tag = as
  return (
    <Tag className={cn('mb-3.5 flex flex-col gap-1.5', className)}>
      {label != null && label !== '' && <span className="text-[13px] font-medium text-ink-2">{label}</span>}
      {children}
      {hint && <small className="text-[13px] text-ink-2">{hint}</small>}
    </Tag>
  )
}

/**
 * Fokus otomatis hanya di perangkat dengan mouse/trackpad. Di HP, keyboard yang langsung muncul
 * mendorong lembar form ke atas; biar keyboard baru muncul saat isian diketuk.
 */
const bolehFokusOtomatis = () => typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches

export function Input({ className, autoFocus, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(control, className)} autoFocus={autoFocus && bolehFokusOtomatis()} {...rest} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block">
      <select className={cn(control, 'appearance-none pr-10', className)} {...rest}>{children}</select>
      <Icon name="down" size={16} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-ink-2" />
    </span>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Cari' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="flex h-11.5 items-center gap-2 rounded-[14px] bg-surface px-3 text-ink-2">
      <Icon name="search" size={16} />
      <input
        type="search" value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)}
        className="w-full bg-transparent text-[15px] text-ink outline-none"
      />
    </label>
  )
}

/** Sakelar ala iOS. */
export function Switch({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="mb-3.5 flex w-full items-center justify-between gap-3 text-left text-[15px]">
      <span>
        {label}
        {description && <small className="mt-0.5 block text-[13px] text-ink-2">{description}</small>}
      </span>
      <span className={cn('relative flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200', checked ? 'justify-end bg-brand' : 'justify-start bg-rule-strong')}>
        <motion.span layout transition={spring} className="size-6 rounded-full bg-white" />
      </span>
    </button>
  )
}

/** Input Rupiah yang menerima "50rb", "1,5jt", "250.000". */
export function NominalInput({
  value, onChange, autoFocus, label = 'Nominal', big, hint, className
}: { value: number; onChange: (n: number) => void; autoFocus?: boolean; label?: ReactNode; big?: boolean; hint?: ReactNode; className?: string }) {
  const [text, setText] = useState(value ? value.toLocaleString('id-ID') : '')
  // nilai yang terakhir dikirim ke luar; bila `value` berubah dari luar (mis. tombol "sesuaikan"), teks ikut diganti
  const terakhir = useRef(value)
  useEffect(() => {
    if (value === terakhir.current) return
    terakhir.current = value
    setText(value ? value.toLocaleString('id-ID') : '')
  }, [value])
  const parsed = parseNominal(text)
  const terbaca = text && !/^[\d.]+$/.test(text.trim()) ? (isNaN(parsed) ? 'Tidak terbaca' : rp(parsed)) : ''
  return (
    <Field label={label} className={className} hint={terbaca || hint || (big ? 'Bisa ketik 50rb atau 1,5jt' : undefined)}>
      <input
        inputMode="decimal"
        placeholder="0"
        autoFocus={autoFocus && bolehFokusOtomatis()}
        value={text}
        className={
          big
            ? 'h-18 w-full border-b-2 border-rule bg-transparent font-display text-[38px] font-semibold tracking-tight text-ink outline-none transition-colors placeholder:text-ink-2/40 focus:border-brand'
            : control
        }
        onChange={e => {
          setText(e.target.value)
          const v = parseNominal(e.target.value)
          terakhir.current = isNaN(v) ? 0 : v
          onChange(terakhir.current)
        }}
        onBlur={() => {
          const v = parseNominal(text)
          if (!isNaN(v) && v) setText(v.toLocaleString('id-ID'))
        }}
      />
    </Field>
  )
}
