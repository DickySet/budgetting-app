import { useStore } from '../../store'
import type { Op, TableName } from '../../types'
import { Button, berhasil, confirmTwice } from '../../components/ui'

const NAMA: Partial<Record<TableName, string>> = { Akun: 'Rekening', Kantong: 'Kantong', Aset: 'Aset' }

/** Tombol hapus; bila data sudah dipakai, tampilkan saran menonaktifkan saja. */
export function HapusAtauNonaktif({ table, id, dipakai, onDone, opsTambahan = [] }: { table: TableName; id: string; dipakai: boolean; onDone: () => void; opsTambahan?: Op[] }) {
  const { db, commit } = useStore()
  // form untuk data baru: belum ada yang bisa dihapus
  if (!(db[table] as { id?: string }[]).some(r => r.id === id)) return null
  if (dipakai) return <p className="self-center text-[13px] text-ink-2">Sudah dipakai, jadi tidak bisa dihapus. Nonaktifkan saja.</p>
  return (
    <Button variant="danger" onClick={() => confirmTwice() && (commit([{ op: 'delete', table, id }, ...opsTambahan]), onDone(), berhasil(`${NAMA[table] ?? 'Data'} dihapus`))}>
      Hapus
    </Button>
  )
}
