import { useState } from 'react'
import { motion } from 'motion/react'
import { persenUbah, rp } from '../../format'
import { softSpring } from '../../lib/motion'
import { Button, Panel, TrendPill } from '../../components/ui'
import type { BarisKategori } from './useLaporan'

const AWAL = 6

/** Pengeluaran per kategori: nominal, porsi dari total, dan perubahan dari periode sebelumnya. */
export function RincianKategori({ kategori, total, className }: { kategori: BarisKategori[]; total: number; className?: string }) {
  const [semua, setSemua] = useState(false)
  const rows = (semua ? kategori : kategori.slice(0, AWAL)).filter(k => k.ini > 0 || k.lalu > 0)
  const max = Math.max(1, ...rows.map(k => k.ini))

  return (
    <Panel
      className={className}
      title="Pengeluaran per kategori"
      subtitle={`Total ${rp(total)}`}
      action={kategori.length > AWAL && (
        <Button variant="ghost" size="link" className="print:hidden" onClick={() => setSemua(!semua)}>{semua ? 'Ringkas' : `Semua (${kategori.length})`}</Button>
      )}
    >
      {rows.length === 0 && <p className="py-6 text-[15px] text-ink-2">Belum ada pengeluaran.</p>}
      <ul className="flex flex-col gap-3.5">
        {rows.map((k, i) => (
          <li key={k.kategori}>
            <div className="flex items-baseline justify-between gap-3 text-[14px]">
              <span className="truncate font-medium">{k.kategori}</span>
              <span className="amt font-display font-semibold whitespace-nowrap tabular">{rp(k.ini)}</span>
            </div>
            <div className="mt-1.5 flex items-center gap-2.5">
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-zone">
                <motion.span
                  className="block h-full rounded-full bg-series-1"
                  initial={{ width: 0 }}
                  animate={{ width: `${(k.ini / max) * 100}%` }}
                  transition={{ ...softSpring, delay: i * 0.04 }}
                />
              </span>
              <span className="w-8 text-right text-[12px] text-ink-2 tabular">{Math.round(k.porsi * 100)}%</span>
              <span className="w-14 text-right">
                {k.lalu > 0 ? <TrendPill percent={persenUbah(k.ini, k.lalu)} naikBaik={false} /> : <span className="text-[11px] text-ink-2">baru</span>}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
