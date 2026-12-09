import { useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { useStore } from '../../store'
import { bulanPendek, persenUbah, rp, rpShort, rpShortSigned, tglPendek } from '../../format'
import type { Transaksi } from '../../types'
import { cn } from '../../lib/cn'
import { labelRentang, namaGranularitas, rentangDari, tglSingkat, type FilterPeriode } from '../../lib/periode'
import { usePersistentState } from '../../hooks/usePersistentState'
import type { Tab } from '../../components/layout/navigation'
import { FormTransaksi } from '../../components/FormTransaksi'
import { CashflowChart, CashflowLegend } from '../../components/charts/CashflowChart'
import { TrendChart } from '../../components/charts/TrendChart'
import { Button, DataTable, DateRangePicker, Empty, MetricCard, Panel, TrendPill } from '../../components/ui'
import { KOLOM_INVESTASI, TotalInvestasi } from '../investasi/kolom'
import { FormGaji } from '../pengaturan/FormGaji'
import { useGaji } from '../../hooks/useGaji'
import { gajiPada } from '../../lib/gaji'
import { PageHeader } from '../../components/layout/Page'
import { useLaporan } from './useLaporan'
import { KartuSaldo } from './KartuSaldo'
import { PoinEvaluasi } from './PoinEvaluasi'
import { RincianKategori } from './RincianKategori'
import { TabelAktivitas } from './TabelAktivitas'

/** Dasbor laptop untuk evaluasi bersama: semua angka mengikuti filter periode di kanan atas. */
export function LaporanPage({ go, tambah }: { go: (tab: Tab) => void; tambah: (tipe: Transaksi['tipe']) => void }) {
  const { db } = useStore()
  const [filter, setFilter] = usePersistentState<FilterPeriode>('kk_periode', { preset: 'bulan-ini' })
  const rentang = rentangDari(filter)
  const l = useLaporan(rentang)
  const [edit, setEdit] = useState<Transaksi | null>(null)
  const [formGaji, setFormGaji] = useState(false)
  const gaji = useGaji()
  const gajiAktif = gajiPada(gaji.list, l.per.slice(0, 7))

  if (!db.Akun.length && !db.Aset.length) {
    return (
      <Empty>
        <h1 className="font-display text-[28px] font-semibold text-ink">Belum ada data</h1>
        <p>Tambahkan rekening dan aset investasi dulu, dasbor akan terisi otomatis.</p>
        <Button variant="primary" size="md" className="mt-3" onClick={() => go('atur')}>Atur rekening & aset</Button>
      </Empty>
    )
  }

  const granularitas = namaGranularitas(l.ember)
  const labelX = (t: string) => (granularitas === 'bulanan' ? bulanPendek(t.slice(0, 7)) : tglSingkat(t))
  const untung = l.kekayaan.investasi - l.kekayaan.modal
  const vs = 'vs periode lalu'

  return (
    <>
      <PageHeader
        eyebrow="Laporan keuangan"
        title="Ikhtisar Kinerja Keuangan"
        subtitle={<>Periode {labelRentang(rentang)}{l.berjalan && ` (data s.d. ${tglPendek(l.per)})`}, dibandingkan dengan {labelRentang(l.pembanding)}.</>}
        actions={
          <>
            <DateRangePicker value={filter} onChange={setFilter} />
            <Button variant="surface" size="md" icon="printer" onClick={() => window.print()} className="h-11 border border-rule shadow-card">Cetak</Button>
          </>
        }
      />

      <div className="grid grid-cols-12 gap-5">
        <KartuSaldo l={l} onCatat={tambah} className="col-span-12 lg:col-span-6 xl:col-span-4" />

        <div className="col-span-12 grid grid-cols-2 gap-4 lg:col-span-6 xl:col-span-4">
          <MetricCard
            icon="in"
            label="Pemasukan"
            value={l.masuk.ini}
            badge={<TrendPill percent={persenUbah(l.masuk.ini, l.masuk.lalu)} />}
            foot={vs}
          />
          <MetricCard
            icon="out"
            label="Pengeluaran"
            value={l.keluar.ini}
            badge={<TrendPill percent={persenUbah(l.keluar.ini, l.keluar.lalu)} naikBaik={false} />}
            foot={vs}
          />
          <MetricCard
            highlight
            icon="wallet"
            label="Sisa uang"
            value={l.sisa.ini}
            format={rpShortSigned}
            badge={<TrendPill percent={persenUbah(l.sisa.ini, l.sisa.lalu)} />}
            foot={l.rasioTabungan !== null ? `${Math.round(l.rasioTabungan * 100)}% dari pemasukan` : vs}
          />
          <MetricCard
            icon="chart"
            label="Nilai investasi"
            value={l.kekayaan.investasi}
            onClick={() => go('investasi')}
            badge={l.kekayaan.modal > 0 && <TrendPill percent={(untung / l.kekayaan.modal) * 100} />}
            foot={l.kekayaan.modal > 0 ? 'dari modal' : 'belum ada modal'}
          />
        </div>

        <PoinEvaluasi l={l} className="col-span-12 xl:col-span-4" />

        <Panel
          className="col-span-12 xl:col-span-8"
          title="Pemasukan vs pengeluaran per bulan"
          subtitle="Dibandingkan dengan gaji acuan. Transfer antar rekening dan beli/jual investasi tidak dihitung; bulan di luar periode dipudarkan."
          action={
            <Button variant="surface" size="sm" icon={gajiAktif ? 'sliders' : 'plus'} className="border border-rule print:hidden" onClick={() => setFormGaji(true)}>
              {gajiAktif ? `Gaji ${rpShort(gajiAktif)}/bln` : 'Atur gaji acuan'}
            </Button>
          }
        >
          <div className="mb-3"><CashflowLegend gaji={gajiAktif > 0} /></div>
          <CashflowChart data={l.arus} />
        </Panel>

        <RincianKategori kategori={l.kategori} total={l.keluar.ini} className="col-span-12 lg:col-span-6 xl:col-span-4" />

        <Panel className="col-span-12 lg:col-span-6 xl:col-span-7" title="Kekayaan bersih" subtitle="Kas + nilai investasi sepanjang periode.">
          <TrendChart data={l.riwayat} labelX={labelX} />
        </Panel>

        <Panel className="col-span-12 xl:col-span-5" title="Pengeluaran terbesar" subtitle="Lima transaksi terbesar. Klik untuk mengubah.">
          {l.terbesar.length ? (
            <ol className="flex flex-col">
              {l.terbesar.map((t, i) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setEdit(t)}
                    className="grid w-full grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 border-b border-rule py-2.5 text-left transition-colors last:border-0 hover:bg-zone/50"
                  >
                    <span className={cn('grid size-8 place-items-center rounded-xl font-display text-[13px] font-semibold', i === 0 ? 'on-brand card-grad' : 'bg-zone')}>{i + 1}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-medium">{t.kategori || t.catatan || 'Tanpa kategori'}</span>
                      <span className="block truncate text-[12px] text-ink-2">
                        {[tglPendek(t.tanggal), db.Akun.find(a => a.id === t.akun_id)?.nama, t.kategori && t.catatan].filter(Boolean).join(', ')}
                      </span>
                    </span>
                    <span className="amt font-display font-semibold tabular">{rp(t.nominal)}</span>
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-6 text-[15px] text-ink-2">Belum ada pengeluaran.</p>
          )}
        </Panel>

        <TabelAktivitas rentang={{ dari: rentang.dari, sampai: l.per }} onEdit={setEdit} className="col-span-12" />

        <Panel className="col-span-12" title="Investasi" subtitle={`Nilai per ${tglPendek(l.per)}, memakai harga terakhir yang tercatat.`} action={
          <Button variant="ghost" size="link" className="print:hidden" onClick={() => go('investasi')}>Buka investasi</Button>
        }>
          <DataTable
            rows={l.investasi}
            rowKey={p => p.aset.id}
            columns={KOLOM_INVESTASI}
            empty="Belum ada aset investasi."
            footer={l.investasi.length > 1 && <TotalInvestasi posisi={l.investasi} />}
          />
        </Panel>
      </div>

      <AnimatePresence>
        {edit && <FormTransaksi key="edit" edit={edit} onClose={() => setEdit(null)} />}
        {formGaji && <FormGaji key="gaji" edit={gaji.list.find(g => g.nominal === gajiAktif)} onClose={() => setFormGaji(false)} />}
      </AnimatePresence>
    </>
  )
}
