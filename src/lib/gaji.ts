import type { DB } from '../types'

/** Gaji rutin per bulan yang berlaku mulai bulan tertentu (biasanya berubah setahun sekali). */
export interface GajiAcuan {
  mulai: string // YYYY-MM
  nominal: number
}

export const KUNCI_GAJI = 'gaji_acuan'

/** Riwayat gaji dari tabel Pengaturan, urut dari yang paling lama. */
export function bacaGaji(db: DB): GajiAcuan[] {
  const raw = db.Pengaturan.find(p => p.id === KUNCI_GAJI)?.nilai
  if (!raw) return []
  try {
    const list = JSON.parse(raw) as GajiAcuan[]
    return list
      .filter(g => /^\d{4}-\d{2}$/.test(g.mulai) && Number.isFinite(g.nominal))
      .sort((a, b) => a.mulai.localeCompare(b.mulai))
  } catch {
    return []
  }
}

export const tulisGaji = (list: GajiAcuan[]) => JSON.stringify([...list].sort((a, b) => a.mulai.localeCompare(b.mulai)))

/** Gaji yang berlaku di bulan `ym`; 0 bila belum ada acuan untuk bulan itu. */
export function gajiPada(list: GajiAcuan[], ym: string) {
  let n = 0
  for (const g of list) if (g.mulai <= ym) n = g.nominal
  return n
}
