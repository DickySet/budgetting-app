import { useMemo } from 'react'
import { useStore } from '../store'
import { num } from '../format'
import { SATUAN, type MutasiAset, type Transaksi } from '../types'

export type JenisBaris = 'masuk' | 'keluar' | 'transfer' | 'beli' | 'jual'

export interface BarisBuku {
  key: string
  tanggal: string
  dibuat: string
  jenis: JenisBaris
  nominal: number
  /** Perubahan kas dalam cakupan yang dilihat; 0 = pindah di dalam cakupan. */
  delta: number
  judul: string
  sub: string
  kategori: string
  /** Ada bila baris berasal dari transaksi. */
  tx?: Transaksi
  /** Ada bila baris berasal dari beli/jual investasi. */
  mutasi?: MutasiAset
}

/**
 * Semua baris buku (transaksi + beli/jual investasi), terbaru di atas.
 * `akunFilter` membatasi ke satu rekening.
 */
export function useLedgerRows(akunFilter = ''): BarisBuku[] {
  const { db } = useStore()
  return useMemo(() => {
    const akunIds = akunFilter ? new Set([akunFilter]) : new Set(db.Akun.map(a => a.id))
    const namaAkun = (id: string) => db.Akun.find(x => x.id === id)?.nama || ''
    const namaKantong = (id: string) => (id ? db.Kantong.find(k => k.id === id)?.nama || '' : '')
    const tempat = (akun: string, kantong: string) => [namaAkun(akun), namaKantong(kantong)].filter(Boolean).join(' › ')
    const out: BarisBuku[] = []

    for (const t of db.Transaksi) {
      const dari = akunIds.has(t.akun_id)
      const ke = t.tipe === 'transfer' && akunIds.has(t.ke_akun_id)
      if (!dari && !ke) continue
      const delta = t.tipe === 'masuk' ? t.nominal : t.tipe === 'keluar' ? -t.nominal : (ke ? t.nominal : 0) - (dari ? t.nominal : 0)
      const judul = t.tipe === 'transfer'
        ? t.catatan || 'Transfer'
        : t.kategori || t.catatan || (t.tipe === 'masuk' ? 'Pemasukan' : 'Pengeluaran')
      const sub = t.tipe === 'transfer'
        ? `${tempat(t.akun_id, t.kantong_id)} ke ${tempat(t.ke_akun_id, t.ke_kantong_id)}`
        : `${tempat(t.akun_id, t.kantong_id)}${t.kategori && t.catatan ? `, ${t.catatan}` : ''}`
      out.push({ key: t.id, tanggal: t.tanggal, dibuat: t.dibuat, jenis: t.tipe, nominal: t.nominal, delta, judul, sub, kategori: t.kategori, tx: t })
    }

    for (const m of db.MutasiAset) {
      const aset = db.Aset.find(a => a.id === m.aset_id)
      if (!aset) continue
      const lewatAkun = !!m.akun_id && akunIds.has(m.akun_id)
      if (akunFilter && !lewatAkun) continue
      const sat = SATUAN[aset.jenis]
      out.push({
        key: m.id,
        tanggal: m.tanggal,
        dibuat: m.dibuat,
        jenis: m.tipe,
        nominal: m.nominal,
        delta: lewatAkun ? (m.tipe === 'beli' ? -m.nominal : m.nominal) : 0,
        judul: `${m.tipe === 'beli' ? 'Beli' : 'Jual'} ${aset.nama}`,
        sub: `${num(m.jumlah)} ${sat.label}${m.akun_id ? `, ${m.tipe === 'beli' ? 'dari' : 'ke'} ${tempat(m.akun_id, m.kantong_id)}` : ', kepemilikan awal'}`,
        kategori: 'Investasi',
        mutasi: m
      })
    }
    return out.sort((a, b) => b.tanggal.localeCompare(a.tanggal) || (b.dibuat || '').localeCompare(a.dibuat || ''))
  }, [db, akunFilter])
}

/** Saldo setelah tiap baris, dihitung dari yang terlama. */
export function saldoBerjalan(baris: BarisBuku[], saldoAwal: number) {
  const hasil = new Map<string, number>()
  let s = saldoAwal
  for (const b of [...baris].reverse()) {
    s += b.delta
    hasil.set(b.key, s)
  }
  return hasil
}
