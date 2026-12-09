import { motion } from 'motion/react'
import { persenUbah, rpShort, rpShortSigned } from '../../format'
import { tglSingkat, tambahHari } from '../../lib/periode'
import type { Transaksi } from '../../types'
import { Button, Delta, Money, Panel, TrendPill } from '../../components/ui'
import type { Laporan } from './useLaporan'

/** Kartu utama: kekayaan bersih, komposisi kas/investasi, aksi cepat, dan saldo tiap rekening. */
export function KartuSaldo({ l, onCatat, className }: { l: Laporan; onCatat: (tipe: Transaksi['tipe']) => void; className?: string }) {
  const { kas, investasi, ini, lalu } = l.kekayaan
  const positif = Math.max(0, kas) + Math.max(0, investasi)
  const porsiKas = positif ? Math.max(0, kas) / positif : 0

  return (
    <Panel className={className}>
      <div className="flex items-center justify-between">
        <span className="text-[14px] font-medium text-ink-2">Kekayaan bersih</span>
        <span className="inline-flex h-7 items-center rounded-full border border-rule px-2.5 text-[12px] font-medium">IDR</span>
      </div>
      <Money value={ini} className="mt-2 text-[40px]! tracking-[-0.03em]" />
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] text-ink-2">
        <TrendPill percent={persenUbah(ini, lalu)} />
        <span className="amt">{rpShortSigned(ini - lalu)} sejak {tglSingkat(tambahHari(l.rentang.dari, -1))}</span>
      </div>

      {/* komposisi */}
      <div className="mt-5 flex h-2.5 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={`Kas ${Math.round(porsiKas * 100)}%, investasi ${100 - Math.round(porsiKas * 100)}%`}>
        <motion.span className="h-full rounded-full bg-series-1" initial={{ width: 0 }} animate={{ width: `${porsiKas * 100}%` }} transition={{ duration: 0.8 }} />
        <span className="hatch h-full flex-1 rounded-full bg-series-2/25 text-series-2" />
      </div>
      <div className="mt-2 flex justify-between text-[12px] text-ink-2">
        <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-[3px] bg-series-1" />Kas <b className="amt font-display text-ink">{rpShort(kas)}</b></span>
        <span className="inline-flex items-center gap-1.5"><i className="hatch size-2.5 rounded-[3px] bg-series-2/25 text-series-2" />Investasi <b className="amt font-display text-ink">{rpShort(investasi)}</b></span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button variant="primary" size="md" icon="out" onClick={() => onCatat('keluar')}>Pengeluaran</Button>
        <Button variant="soft" size="md" icon="in" onClick={() => onCatat('masuk')}>Pemasukan</Button>
      </div>

      <div className="mt-4 rounded-2xl bg-zone/60 p-3">
        <div className="mb-2 flex items-baseline gap-2 text-[13px]">
          <b className="font-medium">Rekening</b>
          <span className="text-ink-2">· {l.rekening.length} rekening</span>
        </div>
        <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3">
          {l.rekening.map(r => (
            <div key={r.akun.id} className="w-[142px] shrink-0 rounded-xl bg-surface p-2.5">
              <div className="truncate text-[12px] text-ink-2">{r.akun.nama}</div>
              <div className="amt mt-0.5 font-display text-[16px] font-semibold tracking-tight tabular">{rpShort(r.saldo)}</div>
              <Delta value={r.saldo - r.awal} className="text-[11px]" />
            </div>
          ))}
        </div>
      </div>
    </Panel>
  )
}
