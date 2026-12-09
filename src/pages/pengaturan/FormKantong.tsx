import { useState } from 'react'
import { useStore } from '../../store'
import type { Kantong } from '../../types'
import { Button, Field, Input, NominalInput, Sheet, Switch, berhasil } from '../../components/ui'
import { HapusAtauNonaktif } from './HapusAtauNonaktif'

export function FormKantong({ kantong, onClose }: { kantong: Kantong; onClose: () => void }) {
  const { db, upsert } = useStore()
  const [k, setK] = useState(kantong)
  const set = (p: Partial<Kantong>) => setK(prev => ({ ...prev, ...p }))
  const akun = db.Akun.find(a => a.id === k.akun_id)
  const dipakai = db.Transaksi.some(t => t.kantong_id === k.id || t.ke_kantong_id === k.id) || db.MutasiAset.some(m => m.kantong_id === k.id)

  return (
    <Sheet title={kantong.nama || `Kantong baru di ${akun?.nama ?? ''}`} onClose={onClose}>
      <Field label="Nama">
        <Input value={k.nama} autoFocus={!kantong.nama} placeholder="mis. Dana Darurat, Budget Main" onChange={e => set({ nama: e.target.value })} />
      </Field>
      <NominalInput label="Saldo awal" value={k.saldo_awal} onChange={saldo_awal => set({ saldo_awal })} />
      <NominalInput label="Target (opsional)" value={k.target} onChange={target => set({ target })} />
      <Switch checked={k.aktif} onChange={aktif => set({ aktif })} label="Aktif" />
      <div className="mt-2 flex gap-2">
        <HapusAtauNonaktif table="Kantong" id={k.id} dipakai={dipakai} onDone={onClose} />
        <Button variant="primary" grow disabled={!k.nama.trim()} onClick={() => { upsert('Kantong', { ...k, nama: k.nama.trim() }); onClose(); berhasil(`Kantong ${k.nama.trim()} ${kantong.nama ? 'diperbarui' : 'ditambahkan'}`) }}>Simpan</Button>
      </div>
    </Sheet>
  )
}
