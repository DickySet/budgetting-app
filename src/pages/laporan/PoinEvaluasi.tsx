import { motion } from 'motion/react'
import { rp } from '../../format'
import { cn } from '../../lib/cn'
import { Icon } from '../../components/Icon'
import { Panel } from '../../components/ui'
import type { Laporan, Nada } from './useLaporan'

const NADA: Record<Nada, { cls: string; label: string }> = {
  baik: { cls: 'bg-up/14 text-up', label: 'Baik' },
  buruk: { cls: 'bg-down/12 text-down', label: 'Perlu dicek' },
  netral: { cls: 'bg-zone text-ink-2', label: 'Info' }
}

/** Batas pengeluaran terhadap pemasukan + poin yang dirangkum otomatis untuk dibahas berdua. */
export function PoinEvaluasi({ l, className }: { l: Laporan; className?: string }) {
  const terpakai = l.masuk.ini > 0 ? Math.min(1, l.keluar.ini / l.masuk.ini) : l.keluar.ini > 0 ? 1 : 0
  const lewat = l.keluar.ini > l.masuk.ini

  return (
    <Panel className={className} title="Poin untuk dibahas" subtitle="Dirangkum otomatis dari catatan periode ini.">
      <div className="rounded-2xl bg-zone/60 p-3.5">
        <div className="flex items-baseline justify-between text-[13px]">
          <span className="font-medium">Pengeluaran dari pemasukan</span>
          <b className={cn('font-display tabular', lewat && 'text-down')}>{l.masuk.ini > 0 ? `${Math.round((l.keluar.ini / l.masuk.ini) * 100)}%` : '–'}</b>
        </div>
        <div className="mt-2.5 flex h-3 gap-0.5 overflow-hidden rounded-full">
          <motion.span
            className={cn('h-full rounded-full', lewat ? 'bg-down' : 'bg-series-1')}
            initial={{ width: 0 }}
            animate={{ width: `${terpakai * 100}%` }}
            transition={{ duration: 0.8 }}
          />
          <span className="hatch h-full flex-1 rounded-full text-rule-strong" />
        </div>
        <div className="mt-2 flex justify-between text-[12px] text-ink-2">
          <span><b className="amt font-display text-ink">{rp(l.keluar.ini)}</b> keluar</span>
          <span>dari <span className="amt">{rp(l.masuk.ini)}</span></span>
        </div>
      </div>

      {l.poin.length ? (
        <ul className="mt-4 flex flex-col gap-3">
          {l.poin.map((p, i) => {
            const n = NADA[p.nada]
            return (
              <motion.li
                key={p.teks}
                className="flex gap-3 text-[14px] leading-snug"
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + i * 0.05 }}
              >
                <span className={cn('mt-px grid size-6 shrink-0 place-items-center rounded-full font-display text-[13px] font-bold', n.cls)} title={n.label}>
                  {p.nada === 'baik' ? <Icon name="check" size={13} stroke={2.6} /> : <span aria-hidden="true">{p.nada === 'buruk' ? '!' : 'i'}</span>}
                  <span className="sr-only">{n.label}: </span>
                </span>
                <span className="amt">{p.teks}</span>
              </motion.li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-4 text-[14px] text-ink-2">Belum ada catatan di periode ini.</p>
      )}
    </Panel>
  )
}
