import { useCallback, useMemo } from 'react'
import { useStore } from '../store'
import { KUNCI_GAJI, bacaGaji, tulisGaji, type GajiAcuan } from '../lib/gaji'

/** Baca & ubah riwayat gaji acuan (tersimpan & tersinkron lewat tabel Pengaturan). */
export function useGaji() {
  const { db, upsert } = useStore()
  const list = useMemo(() => bacaGaji(db), [db])
  const simpan = useCallback((next: GajiAcuan[]) => upsert('Pengaturan', { id: KUNCI_GAJI, nilai: tulisGaji(next) }), [upsert])
  const set = useCallback((g: GajiAcuan) => simpan([...list.filter(x => x.mulai !== g.mulai), g]), [list, simpan])
  const hapus = useCallback((mulai: string) => simpan(list.filter(x => x.mulai !== mulai)), [list, simpan])
  return { list, set, hapus }
}
