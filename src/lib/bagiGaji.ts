import { geserBulan, namaBulan, today, uid } from '../format'
import { tambahHari } from './periode'
import type { DB, Op, Transaksi } from '../types'

/** Satu pos tujuan pembagian gaji: rekening, atau kantong di dalam rekening. */
export interface Pos {
  akun_id: string
  kantong_id: string // '' = rekening itu sendiri (belum dialokasikan)
  nominal: number
}

/** Pembagian terakhir, disimpan di Pengaturan supaya bulan berikutnya tinggal pakai ulang (tersinkron ke dua HP). */
export interface PolaBagi {
  bulan: string // periode gaji terakhir yang dibagi (YYYY-MM), mis. "2026-12" untuk gaji Desember yang cair 25 Nov
  akun_id: string // rekening tempat gaji masuk
  gaji: number
  gaji_tx?: string // id transaksi gaji yang dibagi, supaya tidak ditawarkan lagi
  pos: Pos[]
}

export const KUNCI_POLA = 'pola_bagi_gaji'
export const KATEGORI_GAJI = 'Gaji'
const kunciPos = (p: { akun_id: string; kantong_id: string }) => `${p.akun_id}|${p.kantong_id}`

export function bacaPola(db: DB): PolaBagi | null {
  const raw = db.Pengaturan.find(p => p.id === KUNCI_POLA)?.nilai
  if (!raw) return null
  try {
    return JSON.parse(raw) as PolaBagi
  } catch {
    return null
  }
}

/**
 * Gaji cair di akhir bulan untuk bulan berikutnya: mulai tanggal ini, gaji dianggap untuk bulan depan
 * (25 Nov → gaji Desember). Sebelum tanggal ini → gaji bulan berjalan.
 */
export const HARI_GAJIAN_MULAI = 20

/** Periode gaji untuk uang yang cair pada `tanggal`. */
export function periodeDari(tanggal: string) {
  const ym = tanggal.slice(0, 7)
  return Number(tanggal.slice(8, 10)) >= HARI_GAJIAN_MULAI ? geserBulan(ym, 1) : ym
}

/** Periode yang sedang ditunggu untuk dibagi hari ini. */
export const periodeTarget = (t = today()) => periodeDari(t)

/** Periode `ym` sudah dibagi (periode berjalan maju, jadi cukup bandingkan dengan yang terakhir). */
export const sudahDibagi = (db: DB, ym: string) => (bacaPola(db)?.bulan ?? '') >= ym

const isGaji = (t: Transaksi) => t.tipe === 'masuk' && /gaji/i.test(t.kategori)

/** Gaji yang sudah dicatat tapi belum dibagi (31 hari terakhir), yang terbaru. */
export function gajiBelumDibagi(db: DB, t = today()): Transaksi | undefined {
  const pola = bacaPola(db)
  const batas = tambahHari(t, -31)
  return db.Transaksi
    .filter(x => isGaji(x) && x.tanggal >= batas && x.tanggal <= t && x.id !== pola?.gaji_tx && !sudahDibagi(db, periodeDari(x.tanggal)))
    .sort((a, b) => (b.tanggal + b.dibuat).localeCompare(a.tanggal + a.dibuat))[0]
}

/**
 * Pola dari riwayat, dipakai bila belum pernah memakai "Bagi gaji": transfer keluar dari rekening gaji
 * (bagian yang belum dialokasikan) dalam 7 hari setelah gajian sebelumnya, dijumlah per tujuan.
 * Bila belum ada gaji sebelumnya, pakai semua transfer seperti itu di bulan kalender sebelum `ym`.
 */
export function polaDariRiwayat(db: DB, akunId: string, ym: string, sebelum = today()): Pos[] {
  const gajiLalu = db.Transaksi
    .filter(t => isGaji(t) && t.akun_id === akunId && t.tanggal < sebelum && periodeDari(t.tanggal) < ym)
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal))[0]
  const dari = gajiLalu ? gajiLalu.tanggal : `${geserBulan(ym, -1)}-01`
  const sampai = gajiLalu ? tambahHari(gajiLalu.tanggal, 7) : `${geserBulan(ym, -1)}-31`
  const m = new Map<string, Pos>()
  for (const t of db.Transaksi) {
    if (t.tipe !== 'transfer' || t.tanggal < dari || t.tanggal > sampai || t.akun_id !== akunId || t.kantong_id) continue
    const k = kunciPos({ akun_id: t.ke_akun_id, kantong_id: t.ke_kantong_id })
    const p = m.get(k) ?? { akun_id: t.ke_akun_id, kantong_id: t.ke_kantong_id, nominal: 0 }
    p.nominal += t.nominal
    m.set(k, p)
  }
  return [...m.values()]
}

/** Pos awal untuk bulan `ym`: pola terakhir, atau riwayat bulan lalu, atau semua kantong rekening gaji dengan 0. */
export function posAwal(db: DB, akunId: string, ym: string): { pos: Pos[]; sumber: 'pola' | 'riwayat' | 'kosong'; gajiLalu: number } {
  const pola = bacaPola(db)
  const aktif = (p: Pos) =>
    db.Akun.some(a => a.id === p.akun_id && a.aktif) && (!p.kantong_id || db.Kantong.some(k => k.id === p.kantong_id && k.aktif))
  if (pola && pola.pos.length) return { pos: pola.pos.filter(aktif), sumber: 'pola', gajiLalu: pola.gaji }
  const riwayat = polaDariRiwayat(db, akunId, ym).filter(aktif)
  if (riwayat.length) return { pos: riwayat, sumber: 'riwayat', gajiLalu: 0 }
  const kantong = db.Kantong.filter(k => k.akun_id === akunId && k.aktif).sort((a, b) => a.urutan - b.urutan)
  return { pos: kantong.map(k => ({ akun_id: akunId, kantong_id: k.id, nominal: 0 })), sumber: 'kosong', gajiLalu: 0 }
}

/** Skala semua pos ke gaji baru, dibulatkan ke ribuan; selisih pembulatan masuk ke pos terbesar. */
export function sesuaikanProporsional(pos: Pos[], gajiLama: number, gajiBaru: number): Pos[] {
  if (gajiLama <= 0) return pos
  const total = pos.reduce((s, p) => s + p.nominal, 0)
  const target = Math.round((total * gajiBaru) / gajiLama / 1000) * 1000
  const hasil = pos.map(p => ({ ...p, nominal: Math.round((p.nominal * gajiBaru) / gajiLama / 1000) * 1000 }))
  const selisih = target - hasil.reduce((s, p) => s + p.nominal, 0)
  if (selisih && hasil.length) {
    const i = hasil.reduce((b, p, j) => (p.nominal > hasil[b].nominal ? j : b), 0)
    hasil[i].nominal += selisih
  }
  return hasil
}

/** Semua tujuan yang bisa dipilih: kantong aktif + rekening aktif, kecuali bagian bebas rekening gaji sendiri. */
export function daftarTujuan(db: DB, akunGaji: string) {
  const out: { akun_id: string; kantong_id: string; label: string }[] = []
  for (const a of [...db.Akun].filter(a => a.aktif).sort((x, y) => x.urutan - y.urutan)) {
    if (a.id !== akunGaji) out.push({ akun_id: a.id, kantong_id: '', label: a.nama })
    for (const k of db.Kantong.filter(k => k.akun_id === a.id && k.aktif).sort((x, y) => x.urutan - y.urutan)) {
      out.push({ akun_id: a.id, kantong_id: k.id, label: `${k.nama} · ${a.nama}` })
    }
  }
  return out
}

export const samaPos = (a: { akun_id: string; kantong_id: string }, b: { akun_id: string; kantong_id: string }) => kunciPos(a) === kunciPos(b)

/**
 * Operasi untuk satu kali "Bagi gaji": (opsional) pemasukan gaji, transfer ke tiap pos, dan simpan pola.
 * Semua dikirim dalam satu `commit`.
 */
export function opsBagiGaji(input: {
  ym: string // periode gaji
  tanggal: string
  akunGaji: string
  gaji: number
  /** id transaksi gaji yang sudah dicatat; kosong = catat gaji baru sekarang */
  gajiTxId?: string
  pos: Pos[]
}): Op[] {
  const dibuat = new Date().toISOString()
  const catatan = `Bagi gaji ${namaBulan(input.ym)}`
  const tx = (t: Partial<Transaksi>): Transaksi => ({
    id: uid(), tanggal: input.tanggal, tipe: 'transfer', nominal: 0, akun_id: input.akunGaji, kantong_id: '',
    ke_akun_id: '', ke_kantong_id: '', kategori: '', catatan, oleh: '', dibuat, ...t
  })
  const rows: Transaksi[] = []
  const gajiBaru = input.gajiTxId ? null : tx({ tipe: 'masuk', nominal: input.gaji, kategori: KATEGORI_GAJI, catatan: `Gaji ${namaBulan(input.ym)}` })
  if (gajiBaru) rows.push(gajiBaru)
  for (const p of input.pos) {
    if (p.nominal > 0) rows.push(tx({ nominal: p.nominal, ke_akun_id: p.akun_id, ke_kantong_id: p.kantong_id }))
  }
  const pola: PolaBagi = {
    bulan: input.ym, akun_id: input.akunGaji, gaji: input.gaji, gaji_tx: input.gajiTxId ?? gajiBaru?.id, pos: input.pos.filter(p => p.nominal > 0)
  }
  return [
    ...rows.map(row => ({ op: 'upsert' as const, table: 'Transaksi' as const, row: row as unknown as { id: string } & Record<string, unknown> })),
    { op: 'upsert', table: 'Pengaturan', row: { id: KUNCI_POLA, nilai: JSON.stringify(pola) } }
  ]
}
