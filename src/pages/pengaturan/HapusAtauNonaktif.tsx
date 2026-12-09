import { useStore } from '../../store'
import type { TableName } from '../../types'
import { Button, confirmTwice } from '../../components/ui'

/** Tombol hapus; bila data sudah dipakai, tampilkan saran menonaktifkan saja. */
export function HapusAtauNonaktif({ table, id, dipakai, onDone }: { table: TableName; id: string; dipakai: boolean; onDone: () => void }) {
  const { remove } = useStore()
  if (dipakai) return <p className="self-center text-[13px] text-ink-2">Sudah dipakai, jadi tidak bisa dihapus. Nonaktifkan saja.</p>
  return (
    <Button variant="danger" onClick={() => confirmTwice() && (remove(table, id), onDone())}>
      Hapus
    </Button>
  )
}
