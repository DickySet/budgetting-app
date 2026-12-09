import type { Posisi } from '../../calc'
import { num, pct, rp } from '../../format'
import { SATUAN } from '../../types'
import { cn } from '../../lib/cn'
import { ProfitLoss, type Kolom } from '../../components/ui'
import { JENIS, LABEL_HARGA } from './jenis'

const aset: Kolom<Posisi> = { key: 'aset', label: 'Aset', render: p => (
  <span>
    <span className="font-medium">{p.aset.nama}</span>
    <span className="ml-2 text-[12px] text-ink-2">{JENIS[p.aset.jenis]?.label ?? p.aset.jenis}{p.aset.kode ? `, ${p.aset.kode}` : ''}</span>
  </span>
) }
const modal: Kolom<Posisi> = { key: 'modal', label: 'Modal', align: 'right', render: p => <span className="amt text-ink-2">{rp(p.modal)}</span> }
const nilai: Kolom<Posisi> = { key: 'nilai', label: 'Nilai', align: 'right', render: p => <span className="amt font-semibold">{rp(p.nilai)}</span> }
const untung: Kolom<Posisi> = { key: 'untung', label: 'Untung/rugi', align: 'right', render: p => <ProfitLoss value={p.untung} /> }
const persen: Kolom<Posisi> = { key: 'pct', label: '%', align: 'right', render: p => <span className={cn(p.untung > 0 && 'text-up', p.untung < 0 && 'text-down')}>{p.modal ? pct(p.untungPct) : '–'}</span> }

/** Kolom ringkas untuk laporan. */
export const KOLOM_INVESTASI: Kolom<Posisi>[] = [aset, modal, nilai, untung, persen]

/** Kolom lengkap untuk halaman investasi di laptop. */
export const KOLOM_INVESTASI_LENGKAP: Kolom<Posisi>[] = [
  aset,
  { key: 'jumlah', label: 'Jumlah', align: 'right', render: p => <span className="text-ink-2">{num(p.jumlah)} {SATUAN[p.aset.jenis].label}</span> },
  { key: 'harga', label: 'Harga', align: 'right', render: p => (
    <span>
      {rp(p.harga)}
      {p.hargaJenis !== 'auto' && <span className="block text-[11px] font-sans text-ink-2">{LABEL_HARGA[p.hargaJenis]}</span>}
    </span>
  ) },
  modal, nilai, untung, persen
]

/** Baris total untuk tabel investasi (jumlah kolom ditentukan oleh `kosongSebelumModal`). */
export function TotalInvestasi({ posisi, kosongSebelumModal = 0 }: { posisi: Posisi[]; kosongSebelumModal?: number }) {
  const m = posisi.reduce((s, p) => s + p.modal, 0)
  const n = posisi.reduce((s, p) => s + p.nilai, 0)
  return (
    <tr>
      <td className="pt-3">Total</td>
      {Array.from({ length: kosongSebelumModal }, (_, i) => <td key={i} />)}
      <td className="amt pt-3 text-right font-display tabular">{rp(m)}</td>
      <td className="amt pt-3 text-right font-display tabular">{rp(n)}</td>
      <td className="pt-3 text-right"><ProfitLoss value={n - m} /></td>
      <td className="pt-3 text-right">{m ? pct(((n - m) / m) * 100) : '–'}</td>
    </tr>
  )
}
