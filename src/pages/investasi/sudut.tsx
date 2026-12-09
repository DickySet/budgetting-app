import type { Posisi } from '../../calc'
import { num } from '../../format'
import { SATUAN, type JenisAset } from '../../types'
import { usePersistentState } from '../../hooks/usePersistentState'
import { JENIS, URUTAN_JENIS } from './jenis'

export type SudutPandang = 'semua' | JenisAset

/**
 * Sudut pandang halaman investasi: keseluruhan, atau satu jenis (saham / emas / reksadana / ...).
 * Hanya jenis yang dimiliki yang ditawarkan; pilihan diingat di perangkat ini.
 */
export function useSudutPandang(posisi: Posisi[]) {
  const [simpan, setPov] = usePersistentState<SudutPandang>('kk_pov_investasi', 'semua')
  const jenisAda = URUTAN_JENIS.filter(j => posisi.some(p => p.aset.jenis === j))
  // pilihan lama yang jenisnya sudah tidak ada → kembali ke keseluruhan
  const pov: SudutPandang = simpan !== 'semua' && !jenisAda.includes(simpan) ? 'semua' : simpan
  const terpilih = pov === 'semua' ? posisi : posisi.filter(p => p.aset.jenis === pov)
  const nilai = terpilih.reduce((s, p) => s + p.nilai, 0)

  const opsi = [{ value: 'semua' as SudutPandang, label: 'Semua' }, ...jenisAda.map(j => ({ value: j as SudutPandang, label: JENIS[j].label }))]

  // Semua: porsi per jenis. Satu jenis: porsi per aset di dalamnya.
  const komposisi = pov === 'semua'
    ? jenisAda.map(j => {
        const v = posisi.filter(p => p.aset.jenis === j).reduce((s, p) => s + p.nilai, 0)
        return { key: j, value: v, label: <>{JENIS[j].label} <span className="text-ink-2">{nilai ? Math.round((v / nilai) * 100) : 0}%</span></> }
      })
    : terpilih.filter(p => p.nilai > 0).sort((a, b) => b.nilai - a.nilai).map(p => ({
        key: p.aset.id, value: p.nilai, label: <>{p.aset.nama} <span className="text-ink-2">{nilai ? Math.round((p.nilai / nilai) * 100) : 0}%</span></>
      }))

  /** Total jumlah dipegang untuk satu jenis, mis. "12 lot" / "5,5 gram"; kosong untuk keseluruhan. */
  const totalJumlah = pov === 'semua' ? '' : `${num(terpilih.reduce((s, p) => s + p.jumlah, 0))} ${SATUAN[pov].label}`
  const namaPov = pov === 'semua' ? 'investasi' : JENIS[pov].label.toLowerCase()
  const judulKomposisi = pov === 'semua' ? 'Komposisi' : `Komposisi ${namaPov}`
  const subKomposisi = pov === 'semua' ? 'Porsi nilai per jenis aset.' : `Porsi nilai tiap aset ${namaPov}.`

  return { pov, setPov, opsi, jenisAda, terpilih, nilai, komposisi, totalJumlah, namaPov, judulKomposisi, subKomposisi, tampilPilihan: jenisAda.length > 1 }
}
