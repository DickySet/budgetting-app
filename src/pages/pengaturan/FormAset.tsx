import { useState } from 'react'
import { useStore } from '../../store'
import type { Aset, JenisAset } from '../../types'
import { Button, Field, Input, Segmented, Sheet, Switch, berhasil } from '../../components/ui'
import { JENIS, URUTAN_JENIS } from '../investasi/jenis'
import { HapusAtauNonaktif } from './HapusAtauNonaktif'

const OPSI_JENIS = URUTAN_JENIS.map(j => ({ value: j, label: JENIS[j].label }))
const CONTOH_NAMA: Partial<Record<JenisAset, string>> = { emas: 'mis. Emas Antam', reksadana: 'mis. Sucorinvest Money Market' }
const angka = (s: string) => Number(s.replace(',', '.')) || 0

export function FormAset({ aset, onClose }: { aset: Aset; onClose: () => void }) {
  const { db, upsert } = useStore()
  const [a, setA] = useState(aset)
  const set = (p: Partial<Aset>) => setA(prev => ({ ...prev, ...p }))
  const bisaAuto = a.jenis === 'saham' || a.jenis === 'emas' || a.jenis === 'kripto'
  const pakaiKode = a.jenis === 'saham' || a.jenis === 'kripto'
  const dipakai = db.MutasiAset.some(m => m.aset_id === a.id)

  const simpan = () => {
    upsert('Aset', {
      ...a,
      nama: a.nama.trim(),
      kode: a.kode.trim().toUpperCase(),
      sumber_harga: bisaAuto ? a.sumber_harga : 'manual',
      faktor: a.faktor || 1
    })
    onClose()
    berhasil(`Aset ${a.nama.trim()} ${aset.nama ? 'diperbarui' : 'ditambahkan'}`)
  }

  return (
    <Sheet title={aset.nama || 'Aset baru'} onClose={onClose}>
      <Field label="Jenis" as="div">
        <Segmented
          variant="scroll"
          value={a.jenis}
          options={OPSI_JENIS}
          onChange={jenis => set({ jenis, sumber_harga: jenis === 'reksadana' || jenis === 'lainnya' ? 'manual' : 'auto' })}
        />
      </Field>
      <Field label="Nama">
        <Input value={a.nama} placeholder={CONTOH_NAMA[a.jenis] ?? 'mis. BBCA'} onChange={e => set({ nama: e.target.value })} />
      </Field>
      {pakaiKode && (
        <Field label={a.jenis === 'saham' ? 'Kode saham (IDX)' : 'Kode koin'}>
          <Input value={a.kode} placeholder={a.jenis === 'saham' ? 'BBCA' : 'BTC'} onChange={e => set({ kode: e.target.value.toUpperCase() })} />
        </Field>
      )}
      {bisaAuto && (
        <Field label="Harga" as="div">
          <Segmented
            value={a.sumber_harga}
            options={[{ value: 'auto', label: 'Otomatis harian' }, { value: 'manual', label: 'Input manual' }]}
            onChange={sumber_harga => set({ sumber_harga })}
          />
        </Field>
      )}
      {a.jenis === 'emas' && a.sumber_harga === 'auto' && (
        <Field label="Faktor harga (1 = harga emas dunia)" hint="Dikalibrasi otomatis saat kamu input harga buyback asli di halaman aset.">
          <Input inputMode="decimal" value={String(a.faktor || 1).replace('.', ',')} onChange={e => set({ faktor: angka(e.target.value) || 1 })} />
        </Field>
      )}
      {a.sumber_harga === 'manual' && (
        <Field label="Perkiraan return per tahun (%), opsional" hint="Dipakai untuk mengestimasi nilai harian di antara input harga manual.">
          <Input
            inputMode="decimal"
            value={a.return_tahunan ? String(a.return_tahunan).replace('.', ',') : ''}
            placeholder="mis. 4,5 untuk reksadana pasar uang"
            onChange={e => set({ return_tahunan: angka(e.target.value) })}
          />
        </Field>
      )}
      <Switch checked={a.aktif} onChange={aktif => set({ aktif })} label="Aktif" />
      <div className="mt-2 flex gap-2">
        <HapusAtauNonaktif table="Aset" id={a.id} dipakai={dipakai} onDone={onClose} />
        <Button variant="primary" grow disabled={!a.nama.trim() || (a.jenis === 'saham' && !a.kode.trim())} onClick={simpan}>Simpan</Button>
      </div>
    </Sheet>
  )
}
