import { useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { useStore } from '../../store'
import type { TableName } from '../../types'
import { Button, Input, Sheet, berhasil, gagal } from '../../components/ui'
import { Icon } from '../../components/Icon'

const KATA = 'HAPUS'
const LABEL: Partial<Record<TableName, string>> = {
  Akun: 'rekening', Kantong: 'kantong', Transaksi: 'transaksi', Aset: 'aset', MutasiAset: 'catatan beli/jual', Harga: 'riwayat harga'
}

/** MASA UJI COBA: tombol + lembar konfirmasi untuk mengosongkan semua data. Disembunyikan lewat FITUR_RESET_DATA. */
export function ResetData() {
  const [buka, setBuka] = useState(false)
  return (
    <div className="rounded-2xl border border-dashed border-down/40 p-3.5">
      <div className="flex items-center gap-2 text-[13px] font-semibold tracking-wide text-down uppercase">
        <Icon name="shield" size={14} />Khusus masa uji coba
      </div>
      <p className="mt-1 mb-3 text-[14px] text-ink-2">Hapus semua data di Google Sheet & HP ini untuk mulai dari nol. Login tetap.</p>
      <Button variant="danger" icon="x" onClick={() => setBuka(true)}>Reset semua data</Button>
      <AnimatePresence>{buka && <LembarReset key="reset" onClose={() => setBuka(false)} />}</AnimatePresence>
    </div>
  )
}

function LembarReset({ onClose }: { onClose: () => void }) {
  const { db, resetSemua } = useStore()
  const [ketik, setKetik] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const rincian = (Object.keys(LABEL) as TableName[]).filter(t => db[t].length).map(t => `${db[t].length} ${LABEL[t]}`)
  const cocok = ketik.trim().toUpperCase() === KATA

  const jalankan = async () => {
    setSibuk(true)
    try {
      const n = await resetSemua()
      onClose()
      berhasil(`Semua data dihapus (${n} baris). Mulai dari nol.`)
    } catch (e) {
      gagal(`Reset gagal: ${e instanceof Error ? e.message : e}`)
      setSibuk(false)
    }
  }

  return (
    <Sheet title="Reset semua data?" onClose={onClose}>
      <div className="mb-4 rounded-2xl bg-down/10 px-3.5 py-3 text-[14px] leading-snug text-down">
        Yang dihapus permanen dari Google Sheet, juga untuk HP pasangan:
        <b className="mt-1 block">{rincian.length ? rincian.join(', ') : 'tidak ada data'}</b>
        <span className="mt-1 block">plus gaji acuan dan pengaturan lain. Tidak bisa dibatalkan.</span>
      </div>
      <p className="mb-2 text-[14px] text-ink-2">Yang tetap: login dan HP yang terdaftar untuk notifikasi.</p>
      <label className="mb-1.5 block text-[14px] font-medium">Ketik <b>{KATA}</b> untuk konfirmasi</label>
      <Input value={ketik} autoCapitalize="characters" autoComplete="off" placeholder={KATA} onChange={e => setKetik(e.target.value)} />
      <div className="mt-4 flex gap-2">
        <Button onClick={onClose}>Batal</Button>
        <Button variant="danger" grow disabled={!cocok || sibuk} spinning={sibuk} icon={sibuk ? 'refresh' : undefined} onClick={jalankan}>
          {sibuk ? 'Menghapus…' : 'Hapus semua'}
        </Button>
      </div>
    </Sheet>
  )
}
