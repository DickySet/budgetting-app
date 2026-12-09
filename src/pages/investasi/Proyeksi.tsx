import { useState } from 'react'
import { proyeksi } from '../../calc'
import { num, parseDecimal, rp } from '../../format'
import { AnimatedNumber, Disclosure, Field, Input, NominalInput } from '../../components/ui'

/** Perkiraan nilai ke depan dengan return tetap per tahun + setoran bulanan. */
export function Proyeksi({ nilaiSekarang, saran }: { nilaiSekarang: number; saran: number | null }) {
  const adaSaran = saran !== null && isFinite(saran)
  const [r, setR] = useState(() => (adaSaran ? Math.round(saran! * 10) / 10 : 6))
  const [tahun, setTahun] = useState(5)
  const [setoran, setSetoran] = useState(0)
  const hasil = proyeksi(nilaiSekarang, r, tahun * 12, setoran)

  return (
    <Disclosure title="Proyeksi ke depan" persistKey="kk_buka_proyeksi">
      <p className="mb-3 text-[13px] text-ink-2">
        Perkiraan kasar dengan return tetap per tahun. Bukan jaminan, karena harga pasar naik-turun.
        {adaSaran && <> Return historis kalian sekitar {num(Math.round(saran! * 10) / 10)}% per tahun.</>}
      </p>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Return per tahun (%)">
          <Input inputMode="decimal" value={String(r).replace('.', ',')} onChange={e => setR(parseDecimal(e.target.value) || 0)} />
        </Field>
        <Field label="Lama (tahun)">
          <Input inputMode="numeric" value={tahun} onChange={e => setTahun(Math.max(0, Math.min(50, Number(e.target.value) || 0)))} />
        </Field>
      </div>
      <NominalInput label="Setoran rutin per bulan" value={setoran} onChange={setSetoran} />
      <div className="mb-3.5 rounded-2xl bg-zone px-3.5 py-3">
        <span className="block text-[13px] text-ink-2">Perkiraan nilai {tahun} tahun lagi</span>
        <AnimatedNumber value={hasil} format={rp} duration={0.5} className="amt font-display text-[22px] font-semibold tracking-tight" />
      </div>
    </Disclosure>
  )
}
