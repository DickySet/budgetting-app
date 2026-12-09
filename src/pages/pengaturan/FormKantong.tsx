import { useState } from 'react'
import { useStore } from '../../store'
import type { Kantong } from '../../types'
import { Button, Field, Input, NominalInput, Sheet, Switch, berhasil } from '../../components/ui'
import { HapusAtauNonaktif } from './HapusAtauNonaktif'
import { rp } from '../../format'
import { kantongDari, jumlahSaldoKantong, opsSamakanSaldoAkun } from '../../lib/kantong'

export function FormKantong({ kantong, onClose }: { kantong: Kantong; onClose: () => void }) {
  const { db, commit } = useStore()
  const [k, setK] = useState(kantong)
  const set = (p: Partial<Kantong>) => setK(prev => ({ ...prev, ...p }))
  const akun = db.Akun.find(a => a.id === k.akun_id)
  const lain = kantongDari(db, k.akun_id).filter(x => x.id !== k.id)
  const totalBaru = jumlahSaldoKantong(lain) + (k.saldo_awal || 0)
  const simpan = () => {
    const row = { ...k, nama: k.nama.trim() }
    commit([
      { op: 'upsert', table: 'Kantong', row: row as unknown as { id: string } & Record<string, unknown> },
      ...opsSamakanSaldoAkun(akun, [...lain, row])
    ])
    onClose()
    berhasil(`Kantong ${row.nama} ${kantong.nama ? 'diperbarui' : 'ditambahkan'}`)
  }
  const dipakai = db.Transaksi.some(t => t.kantong_id === k.id || t.ke_kantong_id === k.id) || db.MutasiAset.some(m => m.kantong_id === k.id)

  return (
    <Sheet title={kantong.nama || `Kantong baru di ${akun?.nama ?? ''}`} onClose={onClose}>
      <Field label="Nama">
        <Input value={k.nama} autoFocus={!kantong.nama} placeholder="mis. Dana Darurat, Budget Main" onChange={e => set({ nama: e.target.value })} />
      </Field>
      <NominalInput
        label="Saldo awal"
        value={k.saldo_awal}
        onChange={saldo_awal => set({ saldo_awal })}
        hint={
          akun && (akun.saldo_awal !== totalBaru
            ? <span className="text-ink">Saldo awal {akun.nama} berubah dari {rp(akun.saldo_awal)} jadi <b>{rp(totalBaru)}</b>, jumlah {lain.length + 1} kantong. Sisa uang di luar kantong? Buat kantong untuknya, mis. "Harian".</span>
            : `Saldo awal ${akun.nama} = ${rp(totalBaru)}, jumlah ${lain.length + 1} kantong.`)
        }
      />
      <NominalInput label="Target (opsional)" value={k.target} onChange={target => set({ target })} />
      <Switch checked={k.aktif} onChange={aktif => set({ aktif })} label="Aktif" />
      <div className="mt-2 flex gap-2">
        <HapusAtauNonaktif table="Kantong" id={k.id} dipakai={dipakai} onDone={onClose} opsTambahan={opsSamakanSaldoAkun(akun, lain)} />
        <Button variant="primary" grow disabled={!k.nama.trim()} onClick={simpan}>Simpan</Button>
      </div>
    </Sheet>
  )
}
