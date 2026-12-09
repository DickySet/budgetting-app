import { useStore } from '../store'
import { Field, Select } from './ui'

/** Pilih rekening aktif (rekening nonaktif tetap muncul bila sedang terpilih). */
export function AkunSelect({
  value, onChange, label = 'Rekening', kosong
}: { value: string; onChange: (id: string) => void; label?: string; kosong?: string }) {
  const { db } = useStore()
  const akun = db.Akun.filter(a => a.aktif || a.id === value).sort((a, b) => a.urutan - b.urutan)
  return (
    <Field label={label}>
      <Select value={value} onChange={e => onChange(e.target.value)}>
        <option value="">{kosong ?? 'Pilih rekening'}</option>
        {akun.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
      </Select>
    </Field>
  )
}

/** Pilih kantong di dalam rekening; tidak tampil bila rekening tidak punya kantong. */
export function KantongSelect({
  akunId, value, onChange, label = 'Kantong'
}: { akunId: string; value: string; onChange: (id: string) => void; label?: string }) {
  const { db } = useStore()
  const list = db.Kantong.filter(k => k.akun_id === akunId && (k.aktif || k.id === value)).sort((a, b) => a.urutan - b.urutan)
  if (!akunId || !list.length) return null
  return (
    <Field label={label}>
      <Select value={value} onChange={e => onChange(e.target.value)}>
        <option value="">Belum dialokasikan</option>
        {list.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
      </Select>
    </Field>
  )
}
