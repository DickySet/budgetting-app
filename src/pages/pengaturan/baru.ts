import { uid } from '../../format'
import { BERSAMA } from '../../store'
import type { Akun, Aset, DB, Kantong } from '../../types'

/** Data kosong untuk form "tambah baru" (dipakai di Atur dan di layar mulai). */
const nextUrut = (rows: { urutan: number }[]) => rows.reduce((m, r) => Math.max(m, r.urutan || 0), 0) + 1

export const akunBaru = (db: DB): Akun =>
  ({ id: uid(), nama: '', tipe: 'bank', pemilik: BERSAMA, saldo_awal: 0, urutan: nextUrut(db.Akun), aktif: true })

export const kantongBaru = (db: DB, akunId: string): Kantong =>
  ({ id: uid(), akun_id: akunId, nama: '', saldo_awal: 0, target: 0, urutan: nextUrut(db.Kantong), aktif: true })

export const asetBaru = (db: DB): Aset =>
  ({ id: uid(), nama: '', jenis: 'saham', kode: '', pemilik: BERSAMA, sumber_harga: 'auto', faktor: 1, return_tahunan: 0, urutan: nextUrut(db.Aset), aktif: true })
