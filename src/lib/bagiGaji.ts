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
  akun_id: string // dulu: rekening tempat gaji masuk; sekarang '' (gaji langsung ke kantong)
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

const kunciTujuan = (db: DB) => new Set(daftarTujuan(db).map(kunciPos))

/**
 * Pola dari riwayat, bila belum pernah memakai "Bagi gaji": pemasukan gaji periode sebelumnya, dijumlah per kantong.
 */
export function polaDariRiwayat(db: DB, ym: string): Pos[] {
  const lalu = db.Transaksi.filter(t => isGaji(t) && periodeDari(t.tanggal) < ym)
  if (!lalu.length) return []
  const periode = lalu.reduce((m, t) => (periodeDari(t.tanggal) > m ? periodeDari(t.tanggal) : m), '')
  const m = new Map<string, Pos>()
  for (const t of lalu) {
    if (periodeDari(t.tanggal) !== periode) continue
    const k = kunciPos(t)
    const p = m.get(k) ?? { akun_id: t.akun_id, kantong_id: t.kantong_id, nominal: 0 }
    p.nominal += t.nominal
    m.set(k, p)
  }
  return [...m.values()]
}

/** Pos awal untuk periode `ym`: pembagian terakhir, atau gaji periode lalu per kantong, atau kosong (dipilih sendiri). */
export function posAwal(db: DB, ym: string): { pos: Pos[]; sumber: 'pola' | 'riwayat' | 'kosong'; gajiLalu: number } {
  const sah = kunciTujuan(db)
  const valid = (p: Pos) => sah.has(kunciPos(p))
  const pola = bacaPola(db)
  const dariPola = pola?.pos.filter(valid) ?? []
  if (dariPola.length) return { pos: dariPola, sumber: 'pola', gajiLalu: pola!.gaji }
  const riwayat = polaDariRiwayat(db, ym).filter(valid)
  if (riwayat.length) return { pos: riwayat, sumber: 'riwayat', gajiLalu: riwayat.reduce((s, p) => s + p.nominal, 0) }
  return { pos: [], sumber: 'kosong', gajiLalu: 0 }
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

/**
 * Tujuan gaji: kantong aktif; rekening tanpa kantong sama sekali (mis. Cash) jadi tujuan sendiri.
 * Rekening yang punya kantong tidak bisa dituju langsung, supaya saldonya tetap = jumlah kantongnya.
 */
export function daftarTujuan(db: DB) {
  const out: { akun_id: string; kantong_id: string; nama: string; akun: string }[] = []
  for (const a of [...db.Akun].filter(a => a.aktif).sort((x, y) => x.urutan - y.urutan)) {
    const kantong = db.Kantong.filter(k => k.akun_id === a.id)
    if (!kantong.length) out.push({ akun_id: a.id, kantong_id: '', nama: a.nama, akun: '' })
    for (const k of kantong.filter(k => k.aktif).sort((x, y) => x.urutan - y.urutan)) {
      out.push({ akun_id: a.id, kantong_id: k.id, nama: k.nama, akun: a.nama })
    }
  }
  return out
}

export const samaPos = (a: { akun_id: string; kantong_id: string }, b: { akun_id: string; kantong_id: string }) => kunciPos(a) === kunciPos(b)

/**
 * Operasi untuk satu kali "Bagi gaji": gaji dicatat sebagai pemasukan langsung ke tiap kantong (jumlahnya = gaji),
 * gaji yang sebelumnya dicatat utuh di satu rekening (`gajiTxId`) diganti, lalu pola disimpan. Satu `commit`.
 */
export function opsBagiGaji(input: {
  ym: string // periode gaji
  tanggal: string
  gaji: number
  /** id transaksi gaji utuh yang sudah dicatat; dipecah ke kantong (yang lama dihapus) */
  gajiTxId?: string
  pos: Pos[]
}): Op[] {
  const dibuat = new Date().toISOString()
  const catatan = `Gaji ${namaBulan(input.ym)}`
  const rows: Transaksi[] = input.pos.filter(p => p.nominal > 0).map(p => ({
    id: uid(), tanggal: input.tanggal, tipe: 'masuk', nominal: p.nominal, akun_id: p.akun_id, kantong_id: p.kantong_id,
    ke_akun_id: '', ke_kantong_id: '', kategori: KATEGORI_GAJI, catatan, oleh: '', dibuat
  }))
  const pola: PolaBagi = {
    bulan: input.ym, akun_id: '', gaji: input.gaji, gaji_tx: rows[0]?.id, pos: input.pos.filter(p => p.nominal > 0)
  }
  return [
    ...(input.gajiTxId ? [{ op: 'delete' as const, table: 'Transaksi' as const, id: input.gajiTxId }] : []),
    ...rows.map(row => ({ op: 'upsert' as const, table: 'Transaksi' as const, row: row as unknown as { id: string } & Record<string, unknown> })),
    { op: 'upsert', table: 'Pengaturan', row: { id: KUNCI_POLA, nilai: JSON.stringify(pola) } }
  ]
}
