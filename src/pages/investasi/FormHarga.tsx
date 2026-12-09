import { useState } from 'react'
import { useStore } from '../../store'
import { num, today } from '../../format'
import { SATUAN, type Aset, type Harga } from '../../types'
import { Button, Field, Input, NominalInput, Sheet, Switch, berhasil } from '../../components/ui'

const PETUNJUK: Partial<Record<Aset['jenis'], string>> = {
  reksadana: 'Isi NAB per unit terbaru (lihat di aplikasi Bareksa).',
  emas: 'Isi harga buyback per gram (lihat di situs Antam / aplikasi Pegadaian).'
}

/** Input harga manual; untuk emas otomatis bisa sekaligus mengkalibrasi faktor harga. */
export function FormHarga({ aset, onClose }: { aset: Aset; onClose: () => void }) {
  const { db, upsert, commit } = useStore()
  const sat = SATUAN[aset.jenis]
  const bisaKalibrasi = aset.jenis === 'emas' && aset.sumber_harga === 'auto'
  const [tanggal, setTanggal] = useState(today())
  const [harga, setHarga] = useState(0)
  const [kalibrasi, setKalibrasi] = useState(bisaKalibrasi)

  // harga otomatis terakhir (sudah dikali faktor lama) sebagai pembanding
  const auto = db.Harga
    .filter(h => h.aset_id === aset.id && h.sumber === 'auto' && h.tanggal <= tanggal)
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal))[0]
  const faktorBaru = auto && harga ? Math.round((harga / auto.harga) * (aset.faktor || 1) * 10000) / 10000 : null

  const simpan = () => {
    if (!harga) return
    const row: Harga = { id: `${tanggal}_${aset.id}`, tanggal, aset_id: aset.id, harga, sumber: 'manual' }
    if (kalibrasi && faktorBaru) {
      commit([
        { op: 'upsert', table: 'Aset', row: { ...aset, faktor: faktorBaru } },
        { op: 'upsert', table: 'Harga', row: { ...row } }
      ])
    } else {
      upsert('Harga', row)
    }
    onClose()
    berhasil(`Harga ${aset.nama} diperbarui`)
  }

  return (
    <Sheet title={`Harga ${aset.nama}`} onClose={onClose}>
      <p className="mb-3 text-[13px] text-ink-2">{PETUNJUK[aset.jenis] ?? `Isi harga per ${sat.hargaPer}.`}</p>
      <NominalInput big label={`Harga per ${sat.hargaPer}`} value={harga} onChange={setHarga} autoFocus />
      <Field label="Tanggal">
        <Input type="date" value={tanggal} onChange={e => setTanggal(e.target.value)} />
      </Field>
      {bisaKalibrasi && (
        <Switch
          checked={kalibrasi}
          onChange={setKalibrasi}
          label="Kalibrasi harga otomatis ke harga ini"
          description={
            faktorBaru ? `Faktor ${num(aset.faktor || 1)} → ${num(faktorBaru)}`
              : !auto ? 'Belum ada harga otomatis untuk dibandingkan' : undefined
          }
        />
      )}
      <Button variant="primary" className="mt-2 w-full" onClick={simpan} disabled={!harga}>Simpan harga</Button>
    </Sheet>
  )
}
