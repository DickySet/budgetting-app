import { useEffect } from 'react'
import { today } from '../format'
import type { DB } from '../types'
import { useStore } from '../store'
import { berhasil } from '../components/ui'

const KUNCI = 'kk_harga_otomatis' // tanggal terakhir app mencoba memperbarui harga sendiri

/** Ada aset berharga otomatis yang belum punya harga hari ini. */
export function perluHargaHariIni(db: DB, t = today()) {
  return db.Aset.some(a => {
    if (!a.aktif || a.sumber_harga !== 'auto') return false
    const terakhir = db.Harga.filter(h => h.aset_id === a.id).reduce((m, h) => (h.tanggal > m ? h.tanggal : m), '')
    return terakhir < t
  })
}

/**
 * Minta server mengambil harga pasar terbaru. Data lokal dikirim dulu supaya aset/jumlah yang baru
 * diinput ikut dihitung. Diam bila gagal (mis. offline); server tetap memperbarui harian jam 17.00.
 */
export async function ambilHarga(sync: () => Promise<boolean>, updateHarga: () => Promise<string>, pesan = true): Promise<boolean> {
  try {
    if (!(await sync())) return false
    const m = await updateHarga()
    if (pesan) berhasil(m)
    return true
  } catch {
    return false // biarkan: tombol "Perbarui harga" tetap ada
  }
}

/** Sekali sehari per perangkat, saat app dibuka: perbarui harga bila harga hari ini belum ada. */
export function useHargaOtomatis() {
  const { db, loggedIn, sync, updateHarga } = useStore()
  const perlu = loggedIn && perluHargaHariIni(db)
  useEffect(() => {
    if (!perlu || !navigator.onLine || localStorage.getItem(KUNCI) === today()) return
    localStorage.setItem(KUNCI, today())
    void ambilHarga(sync, updateHarga, false).then(ok => ok && berhasil('Harga investasi diperbarui otomatis'))
  }, [perlu, sync, updateHarga])
}
