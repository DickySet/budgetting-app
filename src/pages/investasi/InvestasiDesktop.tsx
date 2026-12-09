import { useMemo, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { useStore } from '../../store'
import { returnTahunanTersirat, riwayatNilai, semuaPosisi } from '../../calc'
import { rpShortSigned, tglPendek } from '../../format'
import { PageHeader } from '../../components/layout/Page'
import type { Tab } from '../../components/layout/navigation'
import { LineChart } from '../../components/charts/LineChart'
import { BarList, Button, DataTable, Empty, MetricCard, Panel, Segmented, TrendPill } from '../../components/ui'
import { JENIS } from './jenis'
import { useSudutPandang } from './sudut'
import { KOLOM_INVESTASI_LENGKAP, TotalInvestasi } from './kolom'
import { Proyeksi } from './Proyeksi'
import { AsetDetail } from './AsetDetail'
import { useRefreshHarga } from './useRefreshHarga'

/** Halaman investasi di laptop: angka kunci, grafik nilai vs modal, komposisi, dan tabel semua aset. */
export function InvestasiDesktop({ go }: { go: (tab: Tab) => void }) {
  const { db, status } = useStore()
  const [detail, setDetail] = useState<string | null>(null)
  const { refresh, loading, msg } = useRefreshHarga()

  const semua = useMemo(() => semuaPosisi(db), [db])
  const sp = useSudutPandang(semua)
  const posisi = sp.terpilih
  const riwayat = useMemo(() => riwayatNilai(db, posisi.map(p => p.aset.id)), [db, posisi])
  const nilai = sp.nilai
  const modal = posisi.reduce((s, p) => s + p.modal, 0)
  const realisasi = posisi.reduce((s, p) => s + p.realisasi, 0)
  const hargaTerakhir = posisi.map(p => p.hargaTanggal).filter(Boolean).sort().pop()

  const header = (
    <PageHeader
      eyebrow="Portofolio"
      title="Investasi"
      subtitle={hargaTerakhir ? `Nilai memakai harga terakhir per ${tglPendek(hargaTerakhir)}.${msg ? ` ${msg}` : ''}` : msg || undefined}
      actions={
        <>
          <Button variant="surface" size="md" icon="refresh" spinning={loading} disabled={loading || status === 'offline'} onClick={refresh} className="h-11 border border-rule shadow-card">
            {loading ? 'Mengambil harga' : 'Perbarui harga'}
          </Button>
          <Button variant="primary" size="md" icon="plus" onClick={() => go('atur')} className="h-11">Tambah aset</Button>
        </>
      }
    />
  )

  if (!semua.length) {
    return (
      <>
        {header}
        <Empty>
          <p>Belum ada aset investasi.</p>
          <p>Tambahkan saham, emas, atau reksadana beserta jumlah yang dipegang.</p>
        </Empty>
      </>
    )
  }

  return (
    <>
      {header}
      {sp.tampilPilihan && (
        <div className="mb-5 flex items-center gap-3">
          <span className="text-[13px] font-medium text-ink-2">Lihat</span>
          <Segmented value={sp.pov} onChange={sp.setPov} options={sp.opsi} label="Sudut pandang investasi" className="w-auto [&_button]:px-4" />
        </div>
      )}
      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-12 grid grid-cols-2 gap-4 xl:grid-cols-4">
          <MetricCard
            highlight
            icon={sp.pov === 'semua' ? 'chart' : JENIS[sp.pov].icon}
            label={sp.pov === 'semua' ? 'Nilai investasi' : `Nilai ${sp.namaPov}`}
            value={nilai}
            foot={[`${posisi.length} aset`, sp.totalJumlah].filter(Boolean).join(' · ')}
          />
          <MetricCard icon="wallet" label="Modal" value={modal} foot="harga beli rata-rata" />
          <MetricCard
            icon="in"
            label="Untung berjalan"
            value={nilai - modal}
            format={rpShortSigned}
            tone="neg"
            badge={modal > 0 ? <TrendPill percent={((nilai - modal) / modal) * 100} /> : undefined}
            foot="belum terealisasi"
          />
          <MetricCard icon="check" label="Terealisasi" value={realisasi} format={rpShortSigned} tone="neg" foot="dari penjualan" />
        </div>

        <Panel className="col-span-12 xl:col-span-8" title="Nilai vs modal" subtitle={`Perkembangan nilai ${sp.pov === 'semua' ? 'portofolio' : sp.namaPov} dibanding uang yang ditanam.`}>
          <LineChart data={riwayat} title="Nilai investasi dibanding modal" />
        </Panel>

        <Panel className="col-span-12 xl:col-span-4" title={sp.judulKomposisi} subtitle={sp.subKomposisi}>
          <BarList items={sp.komposisi} />
        </Panel>

        <Panel className="col-span-12" title={sp.pov === 'semua' ? 'Semua aset' : `Aset ${sp.namaPov}`} subtitle="Klik baris untuk melihat riwayat, mencatat beli/jual, atau mengubah harga.">
          <DataTable
            rows={posisi}
            rowKey={p => p.aset.id}
            columns={KOLOM_INVESTASI_LENGKAP}
            onRowClick={p => setDetail(p.aset.id)}
            footer={posisi.length > 1 && <TotalInvestasi posisi={posisi} kosongSebelumModal={2} />}
          />
        </Panel>

        <div className="col-span-12 xl:col-span-6">
          <Proyeksi nilaiSekarang={nilai} saran={returnTahunanTersirat(posisi, db)} />
        </div>
      </div>

      <AnimatePresence>{detail && <AsetDetail key="detail" asetId={detail} onClose={() => setDetail(null)} />}</AnimatePresence>
    </>
  )
}
