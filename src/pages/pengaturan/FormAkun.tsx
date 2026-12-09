import { useState } from 'react'
import { useStore } from '../../store'
import type { Akun } from '../../types'
import { Button, Field, Input, NominalInput, Segmented, Sheet, Switch, berhasil } from '../../components/ui'
import { HapusAtauNonaktif } from './HapusAtauNonaktif'
import { rp } from '../../format'
import { kantongDari, jumlahSaldoKantong } from '../../lib/kantong'

const TIPE: { value: Akun['tipe']; label: string }[] = [
  { value: 'bank', label: 'Bank' }, { value: 'ewallet', label: 'E-Wallet' }, { value: 'cash', label: 'Cash' },
  { value: 'piutang', label: 'Piutang' }, { value: 'lainnya', label: 'Lainnya' }
]

export function FormAkun({ akun, onClose }: { akun: Akun; onClose: () => void }) {
  const { db, upsert } = useStore()
  const [a, setA] = useState(akun)
  const set = (p: Partial<Akun>) => setA(prev => ({ ...prev, ...p }))
  const kantong = kantongDari(db, a.id).sort((x, y) => x.urutan - y.urutan)
  const totalKantong = jumlahSaldoKantong(kantong)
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
      {kantong.length > 0 ? (
        <Field label="Saldo awal" as="div" hint="Dihitung otomatis dari kantong-kantongnya. Ubah saldo di masing-masing kantong.">
          <div className="rounded-[14px] bg-zone px-3.5 py-3">
            <div className="amt font-display text-[20px] font-semibold">{rp(totalKantong)}</div>
            <ul className="mt-1.5 flex flex-col gap-0.5 text-[13px] text-ink-2">
              {kantong.map(k => (
                <li key={k.id} className="flex justify-between gap-3"><span className="truncate">{k.nama}</span><span className="amt tabular">{rp(k.saldo_awal)}</span></li>
              ))}
            </ul>
          </div>
        </Field>
      ) : (
        <NominalInput
          label="Saldo awal (saldo hari ini)"
          value={a.saldo_awal}
          onChange={saldo_awal => set({ saldo_awal })}
          hint="Kalau nanti dibagi jadi kantong, saldo rekening otomatis jadi jumlah semua kantongnya."
        />
      )}
      <Switch checked={a.aktif} onChange={aktif => set({ aktif })} label="Aktif" />
      <div className="mt-2 flex gap-2">
        <HapusAtauNonaktif table="Akun" id={a.id} dipakai={dipakai} onDone={onClose} />
        <Button variant="primary" grow disabled={!a.nama.trim()} onClick={() => { upsert('Akun', { ...a, nama: a.nama.trim(), saldo_awal: kantong.length ? totalKantong : a.saldo_awal }); onClose(); berhasil(`Rekening ${a.nama.trim()} ${akun.nama ? 'diperbarui' : 'ditambahkan'}`) }}>Simpan</Button>
      </div>
    </Sheet>
  )
}
