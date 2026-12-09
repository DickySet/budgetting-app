import type { Posisi } from '../../calc'
import type { Aset, JenisAset } from '../../types'
import type { IconName } from '../../components/Icon'

export const URUTAN_JENIS: JenisAset[] = ['saham', 'emas', 'reksadana', 'kripto', 'lainnya']

export const JENIS: Record<JenisAset, { label: string; icon: IconName }> = {
  saham: { label: 'Saham', icon: 'chart' },
  emas: { label: 'Emas', icon: 'gem' },
  reksadana: { label: 'Reksadana', icon: 'pie' },
  kripto: { label: 'Kripto', icon: 'coin' },
  lainnya: { label: 'Lainnya', icon: 'box' }
}

export const LABEL_HARGA: Record<Posisi['hargaJenis'], string> = {
  auto: 'otomatis', manual: 'input manual', estimasi: 'estimasi', 'harga beli': 'harga beli', kosong: 'belum ada harga'
}

// ---------------------------------------------------------------- bentuk emas
/**
 * Logam mulia mengikuti harga buyback Antam, Tring mengikuti harga di aplikasinya: faktornya disamakan sekali
 * lewat "Input harga", lalu ikut naik-turun harian bersama harga emas dunia (situs Antam menolak akses otomatis).
 * Perhiasan dinilai dari kandungan emas murninya: faktor = kadar ÷ 24, sama untuk toko mana pun.
 * Disimpan di kolom `kode`: 'LM', 'TRING', atau kadar perhiasan mis. '18K'.
 */
export type BentukEmas = 'lm' | 'tring' | 'perhiasan'
export const KARAT = [24, 22, 18, 17, 16, 8] as const
export const OPSI_BENTUK_EMAS: { value: BentukEmas; label: string }[] = [
  { value: 'lm', label: 'Logam mulia' }, { value: 'tring', label: 'Tring' }, { value: 'perhiasan', label: 'Perhiasan' }
]

export function bentukEmas(a: Pick<Aset, 'kode' | 'nama'>): { bentuk: BentukEmas; karat: number } {
  const k = (a.kode || '').trim().toUpperCase()
  if (k === 'TRING') return { bentuk: 'tring', karat: 24 }
  const m = k.match(/^(\d+)K$/)
  if (m) return { bentuk: 'perhiasan', karat: Number(m[1]) }
  if (k === 'LM') return { bentuk: 'lm', karat: 24 }
  // data lama tanpa kode: tebak dari nama
  return { bentuk: /tring|pegadaian/i.test(a.nama) ? 'tring' : 'lm', karat: 24 }
}

/** Patokan harga yang diikuti; null = nilai emas murni (perhiasan). */
export const PATOKAN_EMAS: Record<BentukEmas, { nama: string; petunjuk: string } | null> = {
  lm: { nama: 'Antam', petunjuk: 'harga buyback per gram di logammulia.com (menu Harga Buyback)' },
  tring: { nama: 'Tring', petunjuk: 'harga per gram yang tertera di aplikasi Tring' },
  perhiasan: null
}

export const kodeEmas = (bentuk: BentukEmas, karat: number) => (bentuk === 'tring' ? 'TRING' : bentuk === 'perhiasan' ? `${karat}K` : 'LM')

/** Keterangan singkat di daftar: "Emas, perhiasan 18K", "Saham, BBCA". */
export function keteranganAset(a: Aset) {
  const jenis = JENIS[a.jenis]?.label ?? a.jenis
  if (a.jenis === 'reksadana') return a.sumber_harga === 'auto' ? `${jenis}, NAB otomatis` : jenis
  if (a.jenis !== 'emas') return a.kode ? `${jenis}, ${a.kode}` : jenis
  const { bentuk, karat } = bentukEmas(a)
  return `${jenis}, ${bentuk === 'perhiasan' ? `perhiasan ${karat}K` : bentuk === 'tring' ? 'Tring' : 'logam mulia'}`
}
