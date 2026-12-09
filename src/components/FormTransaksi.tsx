import { useMemo, useState } from 'react'
import { useStore } from '../store'
import type { Transaksi } from '../types'
import { rp, today, uid } from '../format'
import { AkunSelect, KantongSelect } from './pickers'
import { periodeDari, sudahDibagi } from '../lib/bagiGaji'
import { bukaBagiGaji } from '../lib/aksi'
import { Button, ChipGroup, Field, Input, NominalInput, Segmented, Sheet, berhasil, confirmTwice } from './ui'

const NAMA_TIPE = { masuk: 'Pemasukan', keluar: 'Pengeluaran', transfer: 'Transfer' } as const

const SARAN = {
  keluar: ['Makan', 'Jajan', 'Belanja', 'Bensin', 'Transport', 'Kos', 'Listrik', 'Kuota'],
  masuk: ['Gaji', 'Freelance', 'Bonus', 'Hadiah'],
  transfer: []
} as const
const LAST_AKUN = 'kk_last_akun'

function transaksiBaru(tipe: Transaksi['tipe'], akunId: string): Transaksi {
  return {
    id: uid(), tanggal: today(), tipe, nominal: 0, akun_id: akunId, kantong_id: '',
    ke_akun_id: '', ke_kantong_id: '', kategori: '', catatan: '', oleh: '', dibuat: ''
  }
}

/** Catat / ubah transaksi. Render di dalam <AnimatePresence>. */
export function FormTransaksi({ edit, tipeAwal = 'keluar', onClose }: { edit?: Transaksi; tipeAwal?: Transaksi['tipe']; onClose: () => void }) {
  const { db, upsert, remove } = useStore()
  const [t, setT] = useState<Transaksi>(() => {
    if (edit) return edit
    // rekening terakhir dipakai, asal masih aktif
    const last = db.Akun.find(a => a.id === localStorage.getItem(LAST_AKUN))
    return transaksiBaru(tipeAwal, last?.aktif ? last.id : '')
  })
  const [err, setErr] = useState('')
  const set = (patch: Partial<Transaksi>) => setT(prev => ({ ...prev, ...patch }))
  const transfer = t.tipe === 'transfer'

  const kategoriDipakai = useMemo(() => {
    const count = new Map<string, number>()
    db.Transaksi.forEach(x => x.kategori && x.tipe === t.tipe && count.set(x.kategori, (count.get(x.kategori) || 0) + 1))
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, 40)
  }, [db.Transaksi, t.tipe])
  const chip = [...new Set([...kategoriDipakai.slice(0, 6), ...SARAN[t.tipe]])].slice(0, 8)

  const validasi = () => {
    if (!t.nominal || t.nominal <= 0) return 'Isi nominal dulu'
    if (!t.akun_id) return transfer ? 'Pilih rekening asal' : 'Pilih rekening'
    if (transfer && !t.ke_akun_id) return 'Pilih rekening tujuan'
    if (transfer && t.ke_akun_id === t.akun_id && t.ke_kantong_id === t.kantong_id) return 'Asal dan tujuan sama'
    return ''
  }

  const simpan = () => {
    const pesan = validasi()
    if (pesan) return setErr(pesan)
    upsert('Transaksi', {
      ...t,
      ke_akun_id: transfer ? t.ke_akun_id : '',
      ke_kantong_id: transfer ? t.ke_kantong_id : '',
      dibuat: t.dibuat || new Date().toISOString()
    })
    localStorage.setItem(LAST_AKUN, t.akun_id)
    onClose()
    berhasil(edit ? 'Perubahan transaksi disimpan' : `${NAMA_TIPE[t.tipe]} ${rp(t.nominal)} dicatat`)
    // gaji baru dicatat (31 hari terakhir) dan periodenya belum dibagi → langsung tawarkan pembagian ke pos-pos.
    // Periode: gaji yang cair mulai tgl 20 dianggap gaji bulan depan (25 Nov → Desember).
    const baru = Date.parse(today()) - Date.parse(t.tanggal) <= 31 * 864e5 && t.tanggal <= today()
    if (!edit && baru && t.tipe === 'masuk' && /gaji/i.test(t.kategori) && !sudahDibagi(db, periodeDari(t.tanggal))) {
      bukaBagiGaji(t)
    }
  }

  const hapus = () => {
    if (!edit || !confirmTwice()) return
    remove('Transaksi', edit.id)
    onClose()
    berhasil('Transaksi dihapus')
  }

  return (
    <Sheet title={edit ? 'Ubah transaksi' : 'Catat transaksi'} onClose={onClose}>
      <Segmented
        className="mb-4"
        value={t.tipe}
        onChange={tipe => set({ tipe })}
        options={[{ value: 'keluar', label: 'Keluar' }, { value: 'masuk', label: 'Masuk' }, { value: 'transfer', label: 'Transfer' }]}
      />
      <NominalInput big value={t.nominal} onChange={nominal => set({ nominal })} autoFocus={!edit} />

      <div className="grid grid-cols-2 gap-2.5">
        <AkunSelect label={transfer ? 'Dari rekening' : 'Rekening'} value={t.akun_id} onChange={akun_id => set({ akun_id, kantong_id: '' })} />
        <KantongSelect akunId={t.akun_id} label={transfer ? 'Dari kantong' : 'Kantong'} value={t.kantong_id} onChange={kantong_id => set({ kantong_id })} />
      </div>

      {transfer ? (
        <div className="grid grid-cols-2 gap-2.5">
          <AkunSelect label="Ke rekening" value={t.ke_akun_id} onChange={ke_akun_id => set({ ke_akun_id, ke_kantong_id: '' })} />
          <KantongSelect akunId={t.ke_akun_id} label="Ke kantong" value={t.ke_kantong_id} onChange={ke_kantong_id => set({ ke_kantong_id })} />
        </div>
      ) : (
        <>
          <ChipGroup label="Kategori cepat" options={chip} value={t.kategori} onChange={kategori => set({ kategori })} />
          <Field label="Kategori">
            <Input
              list="kategori-list"
              value={t.kategori}
              placeholder={t.tipe === 'keluar' ? 'mis. Makan, Bensin, Kos' : 'mis. Gaji, Freelance'}
              onChange={e => set({ kategori: e.target.value })}
            />
            <datalist id="kategori-list">{kategoriDipakai.map(k => <option key={k} value={k} />)}</datalist>
          </Field>
        </>
      )}

      <Field label="Catatan">
        <Input value={t.catatan} placeholder="opsional" onChange={e => set({ catatan: e.target.value })} />
      </Field>
      <Field label="Tanggal">
        <Input type="date" value={t.tanggal} onChange={e => set({ tanggal: e.target.value })} />
      </Field>

      {err && <p className="mb-2 text-[15px] text-down">{err}</p>}
      <div className="mt-2 flex gap-2">
        {edit && <Button variant="danger" onClick={hapus}>Hapus</Button>}
        <Button variant="primary" grow onClick={simpan}>Simpan</Button>
      </div>
    </Sheet>
  )
}
