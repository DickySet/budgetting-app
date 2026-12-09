import type { Akun, DB, Kantong, Op } from '../types'

/**
 * Rekening yang punya kantong: saldo awalnya = jumlah saldo awal semua kantongnya (tidak diketik sendiri),
 * supaya total rekening selalu sama dengan isi kantong-kantongnya.
 */
export const kantongDari = (db: DB, akunId: string) => db.Kantong.filter(k => k.akun_id === akunId)

export const jumlahSaldoKantong = (list: Kantong[]) => list.reduce((s, k) => s + (k.saldo_awal || 0), 0)

/** Upsert rekening dengan saldo awal = jumlah kantong `list` (dipakai setelah kantong ditambah/diubah/dihapus). */
export function opsSamakanSaldoAkun(akun: Akun | undefined, list: Kantong[]): Op[] {
  if (!akun) return []
  const saldo_awal = jumlahSaldoKantong(list)
  if (saldo_awal === akun.saldo_awal) return []
  return [{ op: 'upsert', table: 'Akun', row: { ...akun, saldo_awal } as unknown as { id: string } & Record<string, unknown> }]
}
