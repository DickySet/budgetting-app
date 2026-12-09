import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from '../../lib/cn'
import { spring } from '../../lib/motion'
import { PRESET, labelRentang, rentangDari, type FilterPeriode } from '../../lib/periode'
import { Icon } from '../Icon'
import { Button } from './Button'
import { Chevron } from './Collapse'
import { Field, Input } from './form'

/** Pil filter periode: pilihan cepat (bulan ini, 3 bulan, …) atau tanggal bebas. */
export function DateRangePicker({ value, onChange, className }: { value: FilterPeriode; onChange: (f: FilterPeriode) => void; className?: string }) {
  const [open, setOpen] = useState(false)
  const rentang = rentangDari(value)
  const [dari, setDari] = useState(rentang.dari)
  const [sampai, setSampai] = useState(rentang.sampai)
  const ref = useRef<HTMLDivElement>(null)

  // isi ulang tanggal bebas dengan rentang aktif setiap kali panel dibuka
  useEffect(() => {
    if (!open) return
    setDari(rentang.dari)
    setSampai(rentang.sampai)
    const tutup = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', tutup)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', tutup)
      document.removeEventListener('keydown', esc)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const pilih = (f: FilterPeriode) => {
    onChange(f)
    setOpen(false)
  }
  const label = value.preset === 'custom' ? null : PRESET.find(p => p.id === value.preset)?.label

  return (
    <div ref={ref} className={cn('relative', className)}>
      <motion.button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="dialog"
        whileTap={{ scale: 0.97 }}
        transition={spring}
        className="flex h-11 items-center gap-2.5 rounded-full border border-rule bg-surface pr-3.5 pl-1.5 text-[14px] shadow-card"
      >
        <span className="grid size-8 place-items-center rounded-full bg-zone"><Icon name="calendar" size={15} /></span>
        <span className="font-medium whitespace-nowrap">{labelRentang(rentang)}</span>
        {label && <span className="hidden text-ink-2 xl:inline">· {label}</span>}
        <Chevron open={open} size={14} />
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Pilih periode"
            initial={{ opacity: 0, scale: 0.95, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -4 }}
            transition={spring}
            style={{ transformOrigin: 'top right' }}
            className="absolute top-full right-0 z-40 mt-2 grid w-[460px] grid-cols-[170px_1fr] overflow-hidden rounded-[22px] border border-rule bg-surface shadow-[0_20px_50px_-12px_rgb(36_21_13/0.35)]"
          >
            <ul className="flex flex-col gap-0.5 border-r border-rule bg-zone/50 p-2">
              {PRESET.map(p => {
                const on = value.preset === p.id
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => pilih({ preset: p.id })}
                      className={cn('relative flex h-9 w-full items-center rounded-xl px-3 text-left text-[14px] transition-colors', on ? 'font-semibold text-bg' : 'hover:bg-zone')}
                    >
                      {on && <motion.span layoutId="preset-pill" transition={spring} className="absolute inset-0 rounded-xl bg-ink" />}
                      <span className="relative">{p.label}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <form
              className="flex flex-col p-4 [--surface:var(--zone)]"
              onSubmit={e => {
                e.preventDefault()
                if (dari && sampai) pilih({ preset: 'custom', dari, sampai })
              }}
            >
              <p className="mb-3 text-[13px] font-medium text-ink-2">Tanggal bebas</p>
              <Field label="Dari"><Input type="date" value={dari} max={sampai} onChange={e => setDari(e.target.value)} /></Field>
              <Field label="Sampai"><Input type="date" value={sampai} min={dari} onChange={e => setSampai(e.target.value)} /></Field>
              <Button type="submit" variant="primary" size="md" className="mt-auto">Terapkan</Button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
