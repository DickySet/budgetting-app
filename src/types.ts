export type TipeAkun = 'bank' | 'ewallet' | 'cash' | 'piutang' | 'lainnya'
export type JenisAset = 'saham' | 'emas' | 'reksadana' | 'kripto' | 'lainnya'

export interface Akun {
  id: string
  nama: string
  tipe: TipeAkun
  pemilik: string
  saldo_awal: number
  urutan: number
  aktif: boolean
}

export interface Kantong {
  id: string
  akun_id: string
  nama: string
  saldo_awal: number
  target: number
  urutan: number
  aktif: boolean
}

export interface Transaksi {
  id: string
  tanggal: string // YYYY-MM-DD
  tipe: 'masuk' | 'keluar' | 'transfer'
  nominal: number
  akun_id: string
  kantong_id: string
  ke_akun_id: string
  ke_kantong_id: string
  kategori: string
  catatan: string
  oleh: string
  dibuat: string
}

export interface Aset {
  id: string
  nama: string
  jenis: JenisAset
  kode: string
  pemilik: string
  sumber_harga: 'auto' | 'manual'
  faktor: number // pengali harga emas (kalibrasi ke harga buyback)
  return_tahunan: number // % per tahun, untuk estimasi harga reksadana di antara input manual
  urutan: number
  aktif: boolean
}

export interface MutasiAset {
  id: string
  tanggal: string
  aset_id: string
  tipe: 'beli' | 'jual'
  jumlah: number // lot / gram / unit
  nominal: number // Rupiah
  akun_id: string
  kantong_id: string
  catatan: string
  oleh: string
  dibuat: string
}

export interface Harga {
  id: string
  tanggal: string
  aset_id: string
  harga: number // per lembar / gram / unit
  sumber: 'auto' | 'manual'
}

export interface Pengaturan {
  id: string
  nilai: string
}

export interface DB {
  Akun: Akun[]
  Kantong: Kantong[]
  Transaksi: Transaksi[]
  Aset: Aset[]
  MutasiAset: MutasiAset[]
  Harga: Harga[]
  Pengaturan: Pengaturan[]
}

export type TableName = keyof DB
export type Row<T extends TableName> = DB[T][number]

export type Op =
  | { op: 'upsert'; table: TableName; row: { id: string } & Record<string, unknown> }
  | { op: 'delete'; table: TableName; id: string }

export const EMPTY_DB: DB = {
  Akun: [], Kantong: [], Transaksi: [], Aset: [], MutasiAset: [], Harga: [], Pengaturan: []
}

export const SATUAN: Record<JenisAset, { label: string; pengali: number; hargaPer: string }> = {
  saham: { label: 'lot', pengali: 100, hargaPer: 'lembar' },
  emas: { label: 'gram', pengali: 1, hargaPer: 'gram' },
  reksadana: { label: 'unit', pengali: 1, hargaPer: 'unit (NAB)' },
  kripto: { label: 'koin', pengali: 1, hargaPer: 'koin' },
  lainnya: { label: 'unit', pengali: 1, hargaPer: 'unit' }
}
