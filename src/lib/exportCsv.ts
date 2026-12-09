import type { DB } from '../types'

/** Unduh seluruh data sebagai satu CSV (per tabel dipisah baris "# NamaTabel"). */
export function exportCsv(db: DB) {
  const esc = (v: unknown) => {
    const s = String(v ?? '')
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const parts: string[] = []
  for (const [table, rows] of Object.entries(db) as [string, Record<string, unknown>[]][]) {
    if (!rows.length) continue
    const cols = Object.keys(rows[0])
    parts.push(`# ${table}`, cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(',')), '')
  }
  const blob = new Blob(['\ufeff' + parts.join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `keuangan-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
