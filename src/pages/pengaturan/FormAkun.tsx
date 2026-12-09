import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '../../store'
import type { Akun, Kantong, Op } from '../../types'
import { Button, Field, IconButton, Input, NominalInput, Segmented, Sheet, Switch, berhasil } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { HapusAtauNonaktif } from './HapusAtauNonaktif'
import { rp } from '../../format'
import { kantongDari, jumlahSaldoKantong } from '../../lib/kantong'
import { kantongBaru } from './baru'

const TIPE: { value: Akun['tipe']; label: string }[] = [
  { value: 'bank', label: 'Bank' }, { value: 'ewallet', label: 'E-Wallet' }, { value: 'cash', label: 'Cash' },
  { value: 'piutang', label: 'Piutang' }, { value: 'lainnya', label: 'Lainnya' }
]

const baris = (k: Kantong) => k as unknown as { id: string } & Record<string, unknown>

/**
 * Rekening + kantong-kantongnya dalam satu form. Saldo rekening tidak diketik:
 * selalu jumlah saldo awal kantongnya. Kantong baru diisi di sini dan tersimpan bersama rekening.
 */
export function FormAkun({ akun, onClose }: { akun: Akun; onClose: () => void }) {
  const { db, commit } = useStore()
  const baru = !db.Akun.some(x => x.id === akun.id)
  const [a, setA] = useState(akun)
  const set = (p: Partial<Akun>) => setA(prev => ({ ...prev, ...p }))
  const ada = kantongDari(db, a.id).sort((x, y) => x.urutan - y.urutan)
  // rekening baru langsung menyediakan satu baris kantong kosong
  const [tambahan, setTambahan] = useState<Kantong[]>(() => (baru ? [{ ...kantongBaru(db, a.id), urutan: 1 }] : []))
  const [err, setErr] = useState('')

  const urutBerikut = (list: Kantong[]) => Math.max(0, ...db.Kantong.map(k => k.urutan || 0), ...list.map(k => k.urutan || 0)) + 1
  const tambahBaris = () => setTambahan(list => [...list, { ...kantongBaru(db, a.id), urutan: urutBerikut(list) }])
  const ubahBaris = (id: string, p: Partial<Kantong>) => setTambahan(list => list.map(k => (k.id === id ? { ...k, ...p } : k)))
  const buangBaris = (id: string) => setTambahan(list => list.filter(k => k.id !== id))

  // baris kosong (tanpa nama & saldo) diabaikan saat simpan
  const terisi = tambahan.filter(k => k.nama.trim() || k.saldo_awal)
  const semuaKantong = [...ada, ...terisi]
  const total = jumlahSaldoKantong(semuaKantong)
  const pakaiKantong = semuaKantong.length > 0
  // rekening lama tanpa kantong yang sudah punya saldo: saldonya diganti jumlah kantong bila kantong ditambah
  const saldoLamaHilang = !baru && ada.length === 0 && akun.saldo_awal > 0 && terisi.length > 0 && total !== akun.saldo_awal

  const dipakai = db.Transaksi.some(t => t.akun_id === a.id || t.ke_akun_id === a.id)
    || db.Kantong.some(k => k.akun_id === a.id)
    || db.MutasiAset.some(m => m.akun_id === a.id)

  const simpan = () => {
    setErr('')
    if (!a.nama.trim()) return setErr('Isi nama rekening')
    if (terisi.some(k => !k.nama.trim())) return setErr('Ada kantong yang belum diberi nama')
    const nama = a.nama.trim()
    const ops: Op[] = [
      { op: 'upsert', table: 'Akun', row: { ...a, nama, saldo_awal: pakaiKantong ? total : baru ? 0 : a.saldo_awal } as unknown as { id: string } & Record<string, unknown> },
      ...terisi.map(k => ({ op: 'upsert' as const, table: 'Kantong' as const, row: baris({ ...k, akun_id: a.id, nama: k.nama.trim() }) }))
    ]
    commit(ops)
    onClose()
    const nKantong = terisi.length
    berhasil(`Rekening ${nama} ${baru ? 'ditambahkan' : 'diperbarui'}${nKantong ? ` dengan ${nKantong} kantong baru` : ''}`)
  }

  return (
    <Sheet title={akun.nama || 'Rekening baru'} onClose={onClose}>
      <Field label="Nama">
        <Input value={a.nama} autoFocus={!akun.nama} placeholder="mis. BCA, Seabank, Cash" onChange={e => set({ nama: e.target.value })} />
      </Field>
      <Field label="Jenis" as="div">
        <Segmented variant="scroll" value={a.tipe} options={TIPE} onChange={tipe => set({ tipe })} />
      </Field>

      {/* kantong */}
      <div className="mb-1 flex items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-[17px] font-semibold tracking-tight">Kantong</h3>
          <p className="text-[13px] text-ink-2">Pembagian uang di rekening ini. Saldo rekening = jumlah semua kantong.</p>
        </div>
      </div>

      {ada.length > 0 && (
        <ul className="mb-2 flex flex-col rounded-[14px] bg-zone px-3.5 py-1">
          {ada.map(k => (
            <li key={k.id} className="flex items-center justify-between gap-3 border-b border-rule py-2 text-[14px] last:border-0">
              <span className="truncate">{k.nama}{!k.aktif && <span className="text-ink-2"> (nonaktif)</span>}</span>
              <span className="amt tabular text-ink-2">{rp(k.saldo_awal)}</span>
            </li>
          ))}
        </ul>
      )}

      <ul className="flex flex-col">
        <AnimatePresence initial={false}>
          {tambahan.map((k, i) => (
            <motion.li
              key={k.id}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] items-start gap-2 overflow-hidden"
            >
              <Field label={i === 0 ? 'Nama kantong' : null}>
                <Input aria-label={`Nama kantong ${i + 1}`} value={k.nama} placeholder={i === 0 ? 'mis. Harian' : 'mis. Dana darurat'} onChange={e => ubahBaris(k.id, { nama: e.target.value })} />
              </Field>
              <NominalInput label={i === 0 ? 'Saldo sekarang' : null} value={k.saldo_awal} onChange={saldo_awal => ubahBaris(k.id, { saldo_awal })} />
              <IconButton icon="x" label={`Buang kantong ${k.nama || i + 1}`} soft className={i === 0 ? 'mt-6.5 size-10' : 'size-10'} onClick={() => buangBaris(k.id)} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <button type="button" onClick={tambahBaris} className="mb-3 inline-flex items-center gap-1.5 text-[14px] font-medium text-brand">
        <Icon name="plus" size={15} />Tambah kantong
      </button>

      <div className="mb-3.5 flex items-center justify-between rounded-[14px] bg-zone px-3.5 py-3">
        <span className="text-[14px] text-ink-2">Saldo rekening</span>
        <span className="amt font-display text-[18px] font-semibold">{rp(pakaiKantong ? total : a.saldo_awal)}</span>
      </div>
      {!pakaiKantong && (baru
        ? <p className="-mt-2 mb-3.5 text-[13px] text-ink-2">Belum ada kantong: saldo Rp 0. Tambah minimal satu kantong untuk mengisi saldonya.</p>
        : a.saldo_awal > 0 && <p className="-mt-2 mb-3.5 text-[13px] text-ink-2">Saldo lama tanpa kantong. Tambah kantong supaya terbagi; saldo rekening lalu mengikuti jumlah kantong.</p>)}
      {saldoLamaHilang && (
        <p className="-mt-2 mb-3.5 rounded-2xl bg-down/10 px-3.5 py-2.5 text-[13px] text-down">
          Saldo {akun.nama} berubah dari {rp(akun.saldo_awal)} jadi {rp(total)}. Masukkan sisa uangnya ke salah satu kantong bila perlu.
        </p>
      )}

      <Switch checked={a.aktif} onChange={aktif => set({ aktif })} label="Aktif" />
      {err && <p className="mb-2 text-[14px] text-down">{err}</p>}
      <div className="mt-2 flex gap-2">
        <HapusAtauNonaktif table="Akun" id={a.id} dipakai={dipakai} onDone={onClose} />
        <Button variant="primary" grow disabled={!a.nama.trim()} onClick={simpan}>
          {terisi.length ? `Simpan + ${terisi.length} kantong` : 'Simpan'}
        </Button>
      </div>
    </Sheet>
  )
}
