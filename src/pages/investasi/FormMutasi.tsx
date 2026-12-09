import { useState } from 'react'
import { useStore } from '../../store'
import { parseDecimal, rp, today, uid } from '../../format'
import { SATUAN, type Aset, type MutasiAset } from '../../types'
import { AkunSelect, KantongSelect } from '../../components/pickers'
import { Button, Field, Input, NominalInput, Segmented, Sheet, berhasil, confirmTwice } from '../../components/ui'

/** Catat beli / jual aset. */
export function FormMutasi({ aset, tipe, edit, onClose }: { aset: Aset; tipe: 'beli' | 'jual'; edit?: MutasiAset; onClose: () => void }) {
  const { upsert, remove } = useStore()
  const sat = SATUAN[aset.jenis]
  const [m, setM] = useState<MutasiAset>(() => edit ?? {
    id: uid(), tanggal: today(), aset_id: aset.id, tipe, jumlah: 0, nominal: 0,
    akun_id: '', kantong_id: '', catatan: '', oleh: '', dibuat: ''
  })
  const [jumlahText, setJumlahText] = useState(edit ? String(edit.jumlah).replace('.', ',') : '')
  const [err, setErr] = useState('')
  const set = (patch: Partial<MutasiAset>) => setM(prev => ({ ...prev, ...patch }))
  const jumlah = parseDecimal(jumlahText)
  const beli = m.tipe === 'beli'

  const simpan = () => {
    if (!jumlah || jumlah <= 0) return setErr(`Isi jumlah ${sat.label}`)
    if (!m.nominal || m.nominal <= 0) return setErr('Isi nominal Rupiah')
    upsert('MutasiAset', { ...m, jumlah, dibuat: m.dibuat || new Date().toISOString() })
    onClose()
    berhasil(edit ? 'Perubahan disimpan' : `${beli ? 'Pembelian' : 'Penjualan'} ${aset.nama} ${rp(m.nominal)} dicatat`)
  }
  const hapus = () => {
    if (!edit || !confirmTwice()) return
    remove('MutasiAset', edit.id)
    onClose()
    berhasil(`${beli ? 'Pembelian' : 'Penjualan'} dihapus`)
  }

  return (
    <Sheet title={`${edit ? 'Ubah' : beli ? 'Beli' : 'Jual'} ${aset.nama}`} onClose={onClose}>
      <Segmented className="mb-4" value={m.tipe} onChange={t => set({ tipe: t })} options={[{ value: 'beli', label: 'Beli' }, { value: 'jual', label: 'Jual' }]} />
      <div className="grid grid-cols-2 gap-2.5">
        <Field label={`Jumlah (${sat.label})`}>
          <Input inputMode="decimal" value={jumlahText} placeholder={aset.jenis === 'emas' ? 'mis. 2,5' : '0'} onChange={e => setJumlahText(e.target.value)} />
        </Field>
        <NominalInput label={beli ? 'Total bayar (Rp)' : 'Total diterima (Rp)'} value={m.nominal} onChange={nominal => set({ nominal })} />
      </div>
      {jumlah > 0 && m.nominal > 0 && <p className="-mt-2 mb-3 text-[13px] text-ink-2">= {rp(m.nominal / (jumlah * sat.pengali))} per {sat.hargaPer}</p>}
      <div className="grid grid-cols-2 gap-2.5">
        <AkunSelect
          label={beli ? 'Dibayar dari' : 'Uang masuk ke'}
          kosong="Tidak lewat rekening (kepemilikan awal)"
          value={m.akun_id}
          onChange={akun_id => set({ akun_id, kantong_id: '' })}
        />
        <KantongSelect akunId={m.akun_id} value={m.kantong_id} onChange={kantong_id => set({ kantong_id })} />
      </div>
      <Field label="Catatan">
        <Input value={m.catatan} placeholder="opsional" onChange={e => set({ catatan: e.target.value })} />
      </Field>
      <Field label="Tanggal">
        <Input type="date" value={m.tanggal} onChange={e => set({ tanggal: e.target.value })} />
      </Field>
      {err && <p className="mb-2 text-[15px] text-down">{err}</p>}
      <div className="mt-2 flex gap-2">
        {edit && <Button variant="danger" onClick={hapus}>Hapus</Button>}
        <Button variant="primary" grow onClick={simpan}>Simpan</Button>
      </div>
    </Sheet>
  )
}
