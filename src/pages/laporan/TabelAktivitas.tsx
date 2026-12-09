import { useMemo, useState } from 'react'
import { rpDigits, tglPendek } from '../../format'
import { cn } from '../../lib/cn'
import type { Rentang } from '../../lib/periode'
import { useLedgerRows, type BarisBuku, type JenisBaris } from '../../hooks/useLedgerRows'
import type { Transaksi } from '../../types'
import { useStore } from '../../store'
import { Button, DataTable, Panel, SearchInput, Segmented, Select, type Kolom } from '../../components/ui'
import { TombolAksi, useAksiBaris } from '../../components/AksiBaris'

type FilterJenis = 'semua' | 'masuk' | 'keluar' | 'transfer' | 'investasi'

const FILTER: { value: FilterJenis; label: string }[] = [
  { value: 'semua', label: 'Semua' },
  { value: 'masuk', label: 'Masuk' },
  { value: 'keluar', label: 'Keluar' },
  { value: 'transfer', label: 'Transfer' },
  { value: 'investasi', label: 'Investasi' }
]

const JENIS: Record<JenisBaris, { label: string; dot: string }> = {
  masuk: { label: 'Masuk', dot: 'bg-up' },
  keluar: { label: 'Keluar', dot: 'bg-down' },
  transfer: { label: 'Transfer', dot: 'bg-ink-2' },
  beli: { label: 'Beli aset', dot: 'bg-series-2' },
  jual: { label: 'Jual aset', dot: 'bg-series-1' }
}

const cocokJenis = (b: BarisBuku, f: FilterJenis) =>
  f === 'semua' || (f === 'investasi' ? b.jenis === 'beli' || b.jenis === 'jual' : b.jenis === f)

const KOLOM: Kolom<BarisBuku>[] = [
  { key: 'tgl', label: 'Tanggal', className: 'w-28 whitespace-nowrap text-ink-2', render: b => tglPendek(b.tanggal) },
  { key: 'ket', label: 'Keterangan', render: b => (
    <span className="block min-w-0">
      <span className="block truncate font-medium">{b.judul}</span>
      <span className="block truncate text-[12px] text-ink-2">{b.sub}</span>
    </span>
  ) },
  { key: 'kat', label: 'Kategori', className: 'w-40', render: b => b.kategori
    ? <span className="inline-flex h-6 max-w-36 items-center truncate rounded-full bg-zone px-2.5 text-[12px]">{b.kategori}</span>
    : <span className="text-ink-2">–</span> },
  { key: 'jenis', label: 'Jenis', className: 'w-32', render: b => (
    <span className="inline-flex items-center gap-1.5 text-[13px]"><i className={cn('size-1.5 rounded-full', JENIS[b.jenis].dot)} />{JENIS[b.jenis].label}</span>
  ) },
  { key: 'nominal', label: 'Nominal', align: 'right', className: 'w-36', render: b => (
    <span className={cn('amt font-semibold', b.delta > 0 && 'text-up')}>
      {b.delta > 0 ? '+' : b.delta < 0 ? '−' : ''}Rp {rpDigits(b.nominal)}
    </span>
  ) }
]


/**
 * Semua aktivitas di periode terpilih: cari, saring jenis (dan rekening bila `pilihRekening`),
 * klik baris (atau tombol di kanan) untuk mengubah / menghapus.
 */
export function TabelAktivitas({
  rentang, onEdit, className, title = 'Aktivitas', pilihRekening, perHalaman = 10
}: { rentang: Rentang; onEdit: (t: Transaksi) => void; className?: string; title?: string; pilihRekening?: boolean; perHalaman?: number }) {
  const { db } = useStore()
  const PER_HALAMAN = perHalaman
  const [akun, setAkun] = useState('')
  const semua = useLedgerRows(akun)
  const [q, setQ] = useState('')
  const [jenis, setJenis] = useState<FilterJenis>('semua')
  const [n, setN] = useState(PER_HALAMAN)
  const aksi = useAksiBaris(onEdit)
  const kolom: Kolom<BarisBuku>[] = [
    ...KOLOM,
    { key: 'aksi', label: <span className="sr-only">Aksi</span>, align: 'right', className: 'w-24 print:hidden', render: b => <TombolAksi baris={b} aksi={aksi} /> }
  ]

  const rows = useMemo(() => {
    const cari = q.trim().toLowerCase()
    return semua.filter(b =>
      b.tanggal >= rentang.dari && b.tanggal <= rentang.sampai && cocokJenis(b, jenis) &&
      (!cari || `${b.judul} ${b.sub} ${b.kategori}`.toLowerCase().includes(cari))
    )
  }, [semua, rentang, jenis, q])

  return (
    <Panel
      className={className}
      title={title}
      subtitle={`${rows.length} catatan di periode ini`}
      action={
        <div className="flex flex-wrap items-center justify-end gap-2 print:hidden [--surface:var(--zone)]">
          {pilihRekening && (
            <Select value={akun} onChange={e => { setAkun(e.target.value); setN(PER_HALAMAN) }} aria-label="Rekening" className="h-10 w-44 text-[14px]">
              <option value="">Semua rekening</option>
              {[...db.Akun].sort((a, b) => a.urutan - b.urutan).map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
            </Select>
          )}
          <Segmented value={jenis} onChange={v => { setJenis(v); setN(PER_HALAMAN) }} options={FILTER} label="Saring jenis" className="[&_button]:h-8 [&_button]:px-3 [&_button]:text-[13px]" />
          <div className="w-56 [&>label]:h-10"><SearchInput value={q} onChange={v => { setQ(v); setN(PER_HALAMAN) }} placeholder="Cari keterangan, kategori" /></div>
        </div>
      }
    >
      <DataTable
        rows={rows.slice(0, n)}
        rowKey={b => b.key}
        columns={kolom}
        empty={q || jenis !== 'semua' ? 'Tidak ada yang cocok dengan saringan.' : 'Belum ada aktivitas di periode ini.'}
        onRowClick={aksi.ubah}
      />
      {rows.length > n && (
        <div className="mt-3 flex justify-center print:hidden">
          <Button variant="soft" size="sm" onClick={() => setN(n + PER_HALAMAN)}>Tampilkan {Math.min(PER_HALAMAN, rows.length - n)} lagi</Button>
        </div>
      )}
      {aksi.lembar}
    </Panel>
  )
}
