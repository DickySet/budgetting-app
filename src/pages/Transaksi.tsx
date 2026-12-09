import { useMemo, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { useStore } from '../store'
import { hitungSaldo } from '../calc'
import { akhirBulanSebelum, namaBulan, rp, rpShortSigned, today } from '../format'
import type { Transaksi } from '../types'
import { useLedgerRows, type BarisBuku } from '../hooks/useLedgerRows'
import { Body, Hero, HeroTitle } from '../components/layout/Page'
import { MonthSwitcher } from '../components/MonthSwitcher'
import { Ledger } from '../components/Ledger'
import { FormTransaksi } from '../components/FormTransaksi'
import { BarList, Disclosure, Empty, SearchInput, Section, Segmented, Select, Stat, Stats } from '../components/ui'

type Filter = '' | 'keluar' | 'masuk' | 'transfer' | 'investasi'
const FILTER: { value: Filter; label: string }[] = [
  { value: '', label: 'Semua' }, { value: 'keluar', label: 'Keluar' }, { value: 'masuk', label: 'Masuk' },
  { value: 'transfer', label: 'Transfer' }, { value: 'investasi', label: 'Investasi' }
]

const cocokFilter = (b: BarisBuku, f: Filter) => !f || (f === 'investasi' ? b.jenis === 'beli' || b.jenis === 'jual' : b.jenis === f)
const total = (rows: BarisBuku[], jenis: BarisBuku['jenis']) => rows.filter(b => b.jenis === jenis).reduce((s, b) => s + b.nominal, 0)

export function TransaksiPage() {
  const { db } = useStore()
  const [bulan, setBulan] = useState(today().slice(0, 7))
  const [akun, setAkun] = useState('')
  const [filter, setFilter] = useState<Filter>('')
  const [cari, setCari] = useState('')
  const [edit, setEdit] = useState<Transaksi | null>(null)

  const daftarAkun = useMemo(() => [...db.Akun].sort((a, b) => a.urutan - b.urutan), [db.Akun])
  const semua = useLedgerRows(akun)
  const q = cari.trim().toLowerCase()
  const bulanIni = useMemo(() => semua.filter(b => b.tanggal.startsWith(bulan)), [semua, bulan])
  const list = bulanIni.filter(b => cocokFilter(b, filter) && (!q || `${b.judul} ${b.sub}`.toLowerCase().includes(q)))
  const masuk = total(bulanIni, 'masuk')
  const keluar = total(bulanIni, 'keluar')

  const perKategori = useMemo(() => {
    const m = new Map<string, number>()
    bulanIni.filter(b => b.jenis === 'keluar').forEach(b => m.set(b.kategori || 'Lainnya', (m.get(b.kategori || 'Lainnya') || 0) + b.nominal))
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ key: k, label: k, value: v }))
  }, [bulanIni])

  // saldo berjalan hanya masuk akal untuk satu rekening tanpa filter lain
  const saldoAwal = useMemo(
    () => (akun && !filter && !q ? hitungSaldo(db, akhirBulanSebelum(bulan)).akun.get(akun) || 0 : undefined),
    [db, akun, bulan, filter, q]
  )

  return (
    <>
      <Hero>
        <HeroTitle>Transaksi</HeroTitle>
        <MonthSwitcher value={bulan} onChange={setBulan} />
        <Stats className="mt-4">
          <Stat label="Masuk" value={masuk} />
          <Stat label="Keluar" value={keluar} />
          <Stat label="Selisih" value={masuk - keluar} format={rpShortSigned} warnNegative />
        </Stats>
      </Hero>

      <Body>
        <Segmented variant="scroll" label="Jenis" value={filter} onChange={setFilter} options={FILTER} />
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <Select value={akun} onChange={e => setAkun(e.target.value)} aria-label="Rekening" className="h-11.5 text-[15px]">
            <option value="">Semua rekening</option>
            {daftarAkun.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
          </Select>
          <SearchInput value={cari} onChange={setCari} />
        </div>

        {perKategori.length > 0 && (
          <Disclosure title="Pengeluaran per kategori" persistKey="kk_buka_kategori" className="mt-3">
            <BarList items={perKategori} />
          </Disclosure>
        )}

        <Section className="mt-3">
          {saldoAwal !== undefined && (
            <div className="flex justify-between gap-3 rounded-2xl bg-surface px-3.5 py-3 text-[15px]">
              <span className="text-ink-2">Saldo awal {namaBulan(bulan)}</span>
              <b className="amt font-display font-semibold">{rp(saldoAwal)}</b>
            </div>
          )}
          {list.length === 0
            ? <Empty>Tidak ada transaksi di {namaBulan(bulan)}{akun || filter || q ? ' dengan filter ini' : ''}.</Empty>
            : <Ledger baris={list} onEdit={setEdit} saldoAwal={saldoAwal} />}
        </Section>
      </Body>

      <AnimatePresence>{edit && <FormTransaksi key="edit" edit={edit} onClose={() => setEdit(null)} />}</AnimatePresence>
    </>
  )
}
