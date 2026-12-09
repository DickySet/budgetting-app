import { useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { useStore } from '../store'
import type { MutasiAset, Transaksi } from '../types'
import type { BarisBuku } from '../hooks/useLedgerRows'
import { FormMutasi } from '../pages/investasi/FormMutasi'
import { cn } from '../lib/cn'
import { Icon } from './Icon'
import { berhasil, toast } from './ui'

/**
 * Ubah / hapus satu baris buku: transaksi dibuka di form transaksi (lewat `ubahTx` milik halaman),
 * beli/jual investasi dibuka di form investasi. Hapus perlu ditekan dua kali pada baris yang sama.
 */
export function useAksiBaris(ubahTx: (t: Transaksi) => void) {
  const { db, remove } = useStore()
  const [mutasi, setMutasi] = useState<MutasiAset | null>(null)
  const [siap, setSiap] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const ubah = (b: BarisBuku) => (b.tx ? ubahTx(b.tx) : b.mutasi ? setMutasi(b.mutasi) : undefined)

  const hapus = (b: BarisBuku) => {
    clearTimeout(timer.current)
    if (siap !== b.key) {
      setSiap(b.key)
      toast(`Tekan Hapus sekali lagi untuk menghapus "${b.judul}"`)
      timer.current = setTimeout(() => setSiap(null), 3000)
      return
    }
    setSiap(null)
    if (b.tx) remove('Transaksi', b.tx.id)
    else if (b.mutasi) remove('MutasiAset', b.mutasi.id)
    berhasil(`${b.judul} dihapus`)
  }

  const aset = mutasi && db.Aset.find(a => a.id === mutasi.aset_id)
  const lembar = (
    <AnimatePresence>
      {mutasi && aset && <FormMutasi key="ubah-mutasi" aset={aset} tipe={mutasi.tipe} edit={mutasi} onClose={() => setMutasi(null)} />}
    </AnimatePresence>
  )
  return { ubah, hapus, siap, lembar }
}

/** Dua tombol kecil Ubah & Hapus untuk baris tabel (laptop). */
export function TombolAksi({ baris, aksi }: { baris: BarisBuku; aksi: ReturnType<typeof useAksiBaris> }) {
  const yakin = aksi.siap === baris.key
  return (
    <span className="inline-flex items-center gap-1" onClick={e => e.stopPropagation()}>
      <button
        type="button"
        aria-label={`Ubah ${baris.judul}`}
        title="Ubah"
        onClick={() => aksi.ubah(baris)}
        className="grid size-8 place-items-center rounded-lg text-ink-2 transition-colors hover:bg-zone hover:text-ink"
      >
        <Icon name="pencil" size={15} />
      </button>
      <button
        type="button"
        aria-label={yakin ? `Yakin hapus ${baris.judul}` : `Hapus ${baris.judul}`}
        title="Hapus"
        onClick={() => aksi.hapus(baris)}
        className={cn(
          'inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[12px] font-medium transition-colors',
          yakin ? 'bg-down text-white' : 'text-ink-2 hover:bg-down/10 hover:text-down'
        )}
      >
        <Icon name="trash" size={15} />
        {yakin && 'Yakin?'}
      </button>
    </span>
  )
}
