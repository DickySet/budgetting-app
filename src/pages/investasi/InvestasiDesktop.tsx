import { useMemo, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { useStore } from '../../store'
import { returnTahunanTersirat, riwayatNilai, semuaPosisi } from '../../calc'
import { rpShortSigned, tglPendek } from '../../format'
import { PageHeader } from '../../components/layout/Page'
import type { Tab } from '../../components/layout/navigation'
import { LineChart } from '../../components/charts/LineChart'
import { BarList, Button, DataTable, Empty, MetricCard, Panel, TrendPill } from '../../components/ui'
import { JENIS, URUTAN_JENIS } from './jenis'
import { KOLOM_INVESTASI_LENGKAP, TotalInvestasi } from './kolom'
import { Proyeksi } from './Proyeksi'
import { AsetDetail } from './AsetDetail'
import { useRefreshHarga } from './useRefreshHarga'

/** Halaman investasi di laptop: angka kunci, grafik nilai vs modal, komposisi, dan tabel semua aset. */
export function InvestasiDesktop({ go }: { go: (tab: Tab) => void }) {
  const { db, status } = useStore()
  const [detail, setDetail] = useState<string | null>(null)
  const { refresh, loading, msg } = useRefreshHarga()

  const posisi = useMemo(() => semuaPosisi(db), [db])
  const riwayat = useMemo(() => riwayatNilai(db, posisi.map(p => p.aset.id)), [db, posisi])
  const nilai = posisi.reduce((s, p) => s + p.nilai, 0)
  const modal = posisi.reduce((s, p) => s + p.modal, 0)
  const realisasi = posisi.reduce((s, p) => s + p.realisasi, 0)
  const hargaTerakhir = posisi.map(p => p.hargaTanggal).filter(Boolean).sort().pop()
  const komposisi = URUTAN_JENIS
    .map(j => ({ j, v: posisi.filter(p => p.aset.jenis === j).reduce((s, p) => s + p.nilai, 0) }))
    .filter(x => x.v > 0)
    .map(({ j, v }) => ({ key: j, value: v, label: <>{JENIS[j].label} <span className="text-ink-2">{nilai ? Math.round((v / nilai) * 100) : 0}%</span></> }))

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

  if (!posisi.length) {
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
      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-12 grid grid-cols-2 gap-4 xl:grid-cols-4">
          <MetricCard highlight icon="chart" label="Nilai investasi" value={nilai} foot={`${posisi.length} aset`} />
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

        <Panel className="col-span-12 xl:col-span-8" title="Nilai vs modal" subtitle="Perkembangan nilai portofolio dibanding uang yang ditanam.">
          <LineChart data={riwayat} title="Nilai investasi dibanding modal" />
        </Panel>

        <Panel className="col-span-12 xl:col-span-4" title="Komposisi" subtitle="Porsi nilai per jenis aset.">
          <BarList items={komposisi} />
        </Panel>

        <Panel className="col-span-12" title="Semua aset" subtitle="Klik baris untuk melihat riwayat, mencatat beli/jual, atau mengubah harga.">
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
