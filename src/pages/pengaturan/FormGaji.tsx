import { useState } from 'react'
import { namaBulan, rp, today } from '../../format'
import type { GajiAcuan } from '../../lib/gaji'
import { useGaji } from '../../hooks/useGaji'
import { Button, Field, Input, NominalInput, Sheet, berhasil, confirmTwice } from '../../components/ui'

/** Tambah / ubah gaji acuan. `edit` kosong = entri baru (default: mulai Januari tahun ini). Render di dalam <AnimatePresence>. */
export function FormGaji({ edit, onClose }: { edit?: GajiAcuan; onClose: () => void }) {
  const { list, set, hapus } = useGaji()
  const terakhir = list[list.length - 1]
  const [mulai, setMulai] = useState(edit?.mulai ?? `${today().slice(0, 4)}-01`)
  const [nominal, setNominal] = useState(edit?.nominal ?? terakhir?.nominal ?? 0)
  const [err, setErr] = useState('')
  const timpa = !edit && list.some(g => g.mulai === mulai)

  const simpan = () => {
    if (!/^\d{4}-\d{2}$/.test(mulai)) return setErr('Pilih bulan mulai berlaku')
    if (nominal <= 0) return setErr('Isi nominal gaji per bulan')
    if (edit && edit.mulai !== mulai) hapus(edit.mulai)
    set({ mulai, nominal })
    onClose()
    berhasil(`Gaji acuan ${rp(nominal)} mulai ${namaBulan(mulai)} disimpan`)
  }

  return (
    <Sheet title={edit ? 'Ubah gaji acuan' : 'Gaji acuan'} onClose={onClose}>
      <p className="mb-4 text-[14px] text-ink-2">
        Dipakai sebagai garis pembanding di grafik pemasukan & pengeluaran per bulan. Cukup diubah bila gaji berubah, misalnya tiap awal tahun.
      </p>
      <NominalInput big label="Gaji per bulan" value={nominal} onChange={setNominal} autoFocus={!edit} />
      <Field label="Berlaku mulai" hint={timpa ? `Menggantikan acuan ${namaBulan(mulai)} yang sudah ada.` : 'Berlaku sampai ada acuan baru.'}>
        <Input type="month" value={mulai} onChange={e => setMulai(e.target.value)} />
      </Field>
      {err && <p className="mb-2 text-[15px] text-down">{err}</p>}
      <div className="mt-2 flex gap-2">
        {edit && <Button variant="danger" onClick={() => { if (confirmTwice()) { hapus(edit.mulai); onClose(); berhasil('Gaji acuan dihapus') } }}>Hapus</Button>}
        <Button variant="primary" grow onClick={simpan}>Simpan</Button>
      </div>
    </Sheet>
  )
}
