import { useState } from 'react'
import { useStore } from '../../store'
import type { Akun } from '../../types'
import { Button, Field, Input, NominalInput, Segmented, Sheet, Switch, berhasil } from '../../components/ui'
import { HapusAtauNonaktif } from './HapusAtauNonaktif'

const TIPE: { value: Akun['tipe']; label: string }[] = [
  { value: 'bank', label: 'Bank' }, { value: 'ewallet', label: 'E-Wallet' }, { value: 'cash', label: 'Cash' },
  { value: 'piutang', label: 'Piutang' }, { value: 'lainnya', label: 'Lainnya' }
]

export function FormAkun({ akun, onClose }: { akun: Akun; onClose: () => void }) {
  const { db, upsert } = useStore()
  const [a, setA] = useState(akun)
  const set = (p: Partial<Akun>) => setA(prev => ({ ...prev, ...p }))
  const dipakai = db.Transaksi.some(t => t.akun_id === a.id || t.ke_akun_id === a.id)
    || db.Kantong.some(k => k.akun_id === a.id)
    || db.MutasiAset.some(m => m.akun_id === a.id)

  return (
    <Sheet title={akun.nama || 'Rekening baru'} onClose={onClose}>
      <Field label="Nama">
        <Input value={a.nama} autoFocus={!akun.nama} placeholder="mis. BCA, Seabank, Cash" onChange={e => set({ nama: e.target.value })} />
      </Field>
      <Field label="Jenis" as="div">
        <Segmented variant="scroll" value={a.tipe} options={TIPE} onChange={tipe => set({ tipe })} />
      </Field>
      <NominalInput label="Saldo awal (saat mulai pakai aplikasi)" value={a.saldo_awal} onChange={saldo_awal => set({ saldo_awal })} />
      <p className="-mt-2 mb-3.5 text-[13px] text-ink-2">Kalau punya kantong, saldo awal tiap kantong diisi di kantongnya. Saldo awal rekening = total semuanya.</p>
      <Switch checked={a.aktif} onChange={aktif => set({ aktif })} label="Aktif" />
      <div className="mt-2 flex gap-2">
        <HapusAtauNonaktif table="Akun" id={a.id} dipakai={dipakai} onDone={onClose} />
        <Button variant="primary" grow disabled={!a.nama.trim()} onClick={() => { upsert('Akun', { ...a, nama: a.nama.trim() }); onClose(); berhasil(`Rekening ${a.nama.trim()} ${akun.nama ? 'diperbarui' : 'ditambahkan'}`) }}>Simpan</Button>
      </div>
    </Sheet>
  )
}
