import { useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { persenUbah, rpShort, rpShortSigned, tglPendek } from '../format'
import type { Transaksi } from '../types'
import { labelRentang, rentangDari, type FilterPeriode } from '../lib/periode'
import { usePersistentState } from '../hooks/usePersistentState'
import { PageHeader } from '../components/layout/Page'
import { FormTransaksi } from '../components/FormTransaksi'
import { Button, DateRangePicker, Delta, MetricCard, Panel, TrendPill } from '../components/ui'
import { useLaporan } from './laporan/useLaporan'
import { bukaBagiGaji } from '../lib/aksi'
import { TabelAktivitas } from './laporan/TabelAktivitas'
import { RincianKategori } from './laporan/RincianKategori'

/** Halaman transaksi di laptop: tabel lebar dengan saringan, ringkasan periode, dan rincian di samping. */
export function TransaksiDesktop({ tambah }: { tambah: (tipe: Transaksi['tipe']) => void }) {
  const [filter, setFilter] = usePersistentState<FilterPeriode>('kk_periode', { preset: 'bulan-ini' })
  const rentang = rentangDari(filter)
  const l = useLaporan(rentang)
  const [edit, setEdit] = useState<Transaksi | null>(null)
  const jumlahTx = l.masuk.ini + l.keluar.ini > 0 ? undefined : 'belum ada catatan'

  return (
    <>
      <PageHeader
        eyebrow="Buku kas"
        title="Transaksi"
        subtitle={<>Periode {labelRentang(rentang)}{l.berjalan && ` (data s.d. ${tglPendek(l.per)})`}, dibandingkan dengan {labelRentang(l.pembanding)}.</>}
        actions={
          <>
            <DateRangePicker value={filter} onChange={setFilter} />
            <Button variant="surface" size="md" icon="transfer" onClick={() => tambah('transfer')} className="h-11 border border-rule shadow-card">Transfer</Button>
            <Button variant="surface" size="md" icon="wallet" onClick={() => bukaBagiGaji()} className="h-11 border border-rule shadow-card">Bagi gaji</Button>
            <Button variant="primary" size="md" icon="plus" onClick={() => tambah('keluar')} className="h-11">Catat</Button>
          </>
        }
      />

      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-12 grid grid-cols-2 gap-4 xl:grid-cols-4">
          <MetricCard icon="in" label="Pemasukan" value={l.masuk.ini} badge={<TrendPill percent={persenUbah(l.masuk.ini, l.masuk.lalu)} />} foot="vs periode lalu" />
          <MetricCard icon="out" label="Pengeluaran" value={l.keluar.ini} badge={<TrendPill percent={persenUbah(l.keluar.ini, l.keluar.lalu)} naikBaik={false} />} foot="vs periode lalu" />
          <MetricCard
            highlight
            icon="wallet"
            label="Selisih"
            value={l.sisa.ini}
            format={rpShortSigned}
            foot={l.rasioTabungan !== null ? `${Math.round(l.rasioTabungan * 100)}% dari pemasukan` : jumlahTx}
          />
          <MetricCard
            icon="receipt"
            label="Gaji acuan periode ini"
            value={l.gajiPeriode}
            foot={l.gajiPeriode > 0 ? `pengeluaran ${Math.round((l.keluar.ini / l.gajiPeriode) * 100)}% dari gaji` : 'atur di menu Atur'}
          />
        </div>

        <TabelAktivitas
          title="Semua transaksi"
          rentang={{ dari: rentang.dari, sampai: l.per }}
          onEdit={setEdit}
          pilihRekening
          perHalaman={25}
          className="col-span-12 xl:col-span-8"
        />

        <div className="col-span-12 flex flex-col gap-5 xl:col-span-4">
          <RincianKategori kategori={l.kategori} total={l.keluar.ini} />
          <Panel title="Saldo rekening" subtitle={`Per ${tglPendek(l.per)}, perubahan selama periode.`}>
            <ul className="flex flex-col">
              {l.rekening.map(r => (
                <li key={r.akun.id} className="flex items-center justify-between gap-3 border-b border-rule py-2.5 last:border-0">
                  <span className="min-w-0 truncate text-[14px] font-medium">{r.akun.nama}</span>
                  <span className="text-right">
                    <span className="amt block font-display text-[14px] font-semibold tabular">{rpShort(r.saldo)}</span>
                    <Delta value={r.saldo - r.awal} className="text-[11px]" />
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <AnimatePresence>{edit && <FormTransaksi key="edit" edit={edit} onClose={() => setEdit(null)} />}</AnimatePresence>
    </>
  )
}
