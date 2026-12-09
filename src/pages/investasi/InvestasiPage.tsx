import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '../../store'
import { returnTahunanTersirat, riwayatNilai, semuaPosisi } from '../../calc'
import { num, rp, rpShort, rpShortSigned, tglPendek } from '../../format'
import { SATUAN } from '../../types'
import { useToggle } from '../../hooks/usePersistentState'
import { itemVariants } from '../../lib/motion'
import { Body, Hero, HeroTitle } from '../../components/layout/Page'
import type { Tab } from '../../components/layout/BottomNav'
import { LineChart } from '../../components/charts/LineChart'
import {
  Badge, BarList, Button, Chevron, Collapse, Empty, Glyph, ListRow, MetricCard, Money, ProfitLoss, RowValue, Section, Segmented, TrendPill
} from '../../components/ui'
import { JENIS, LABEL_HARGA } from './jenis'
import { useSudutPandang } from './sudut'
import { Proyeksi } from './Proyeksi'
import { AsetDetail } from './AsetDetail'
import { useRefreshHarga } from './useRefreshHarga'

export function InvestasiPage({ go }: { go: (tab: Tab) => void }) {
  const { db, status } = useStore()
  const [detail, setDetail] = useState<string | null>(null)
  const [grafik, toggleGrafik] = useToggle('kk_grafik_investasi')
  const { refresh, loading, msg } = useRefreshHarga()

  const semua = useMemo(() => semuaPosisi(db), [db])
  const sp = useSudutPandang(semua)
  const posisi = sp.terpilih
  const riwayat = useMemo(() => riwayatNilai(db, posisi.map(p => p.aset.id)), [db, posisi])
  const nilai = sp.nilai
  const modal = posisi.reduce((s, p) => s + p.modal, 0)
  const realisasi = posisi.reduce((s, p) => s + p.realisasi, 0)
  const jenisAda = sp.pov === 'semua' ? sp.jenisAda : [sp.pov]
  const hargaTerakhir = posisi.map(p => p.hargaTanggal).filter(Boolean).sort().pop()

  if (!semua.length) {
    return (
      <>
        <Hero><HeroTitle>Investasi</HeroTitle></Hero>
        <Body>
          <Empty>
            <p>Belum ada aset investasi.</p>
            <p>Tambahkan saham, emas, atau reksadana beserta jumlah yang dipegang.</p>
            <Button variant="primary" className="mt-3" onClick={() => go('atur')}>Tambah aset</Button>
          </Empty>
        </Body>
      </>
    )
  }

  return (
    <>
      <Hero>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[15px] text-ink-2">{sp.pov === 'semua' ? 'Nilai investasi' : `Nilai ${sp.namaPov}`}{sp.totalJumlah && ` · ${sp.totalJumlah}`}</span>
          <Button variant="ghost" size="link" icon="refresh" spinning={loading} onClick={refresh} disabled={loading || status === 'offline'}>
            {loading ? 'Mengambil' : 'Perbarui harga'}
          </Button>
        </div>
        <Money value={nilai} className="mt-1" />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge>
            <ProfitLoss value={nilai - modal} percent={modal ? ((nilai - modal) / modal) * 100 : 0} />
          </Badge>
          <Badge icon="chart" onClick={toggleGrafik}>Grafik <Chevron open={grafik} size={14} /></Badge>
        </div>
        {msg && <p className="mt-2 text-[13px] text-ink-2">{msg}</p>}
        <Collapse open={grafik}>
          <div className="pt-4"><LineChart data={riwayat} title="Nilai investasi dibanding modal" /></div>
        </Collapse>
      </Hero>

      <Body>
        {sp.tampilPilihan && (
          <motion.div variants={itemVariants} className="mb-3">
            <Segmented variant="scroll" value={sp.pov} onChange={sp.setPov} options={sp.opsi} label="Sudut pandang investasi" />
          </motion.div>
        )}
        <motion.div variants={itemVariants} className="grid grid-cols-3 gap-2.5">
          <MetricCard size="sm" icon="wallet" label="Modal" value={modal} foot={`${posisi.length} aset`} />
          <MetricCard
            size="sm"
            highlight
            icon="chart"
            label="Untung berjalan"
            value={nilai - modal}
            format={rpShortSigned}
            tone="neg"
            badge={modal > 0 ? <TrendPill percent={((nilai - modal) / modal) * 100} /> : undefined}
          />
          <MetricCard size="sm" icon="check" label="Terealisasi" value={realisasi} format={rpShortSigned} tone="neg" foot="dari penjualan" />
        </motion.div>

        <Section title={sp.judulKomposisi} action={hargaTerakhir && <span className="text-[13px] text-ink-2">harga per {tglPendek(hargaTerakhir)}</span>}>
          <BarList items={sp.komposisi} />
        </Section>

        {jenisAda.map(j => (
          <Section key={j} title={JENIS[j].label}>
            {posisi.filter(p => p.aset.jenis === j).map(p => (
              <ListRow
                key={p.aset.id}
                leading={<Glyph icon={JENIS[j].icon} />}
                title={p.aset.nama}
                subtitle={`${num(p.jumlah)} ${SATUAN[p.aset.jenis].label} × ${rp(p.harga)}${p.hargaJenis !== 'auto' && p.hargaJenis !== 'manual' ? ` (${LABEL_HARGA[p.hargaJenis]})` : ''}`}
                onClick={() => setDetail(p.aset.id)}
                trailing={<RowValue sub={<ProfitLoss compact value={p.untung} percent={p.untungPct} />}>{rpShort(p.nilai)}</RowValue>}
              />
            ))}
          </Section>
        ))}

        <Section>
          <Proyeksi nilaiSekarang={nilai} saran={returnTahunanTersirat(posisi, db)} />
        </Section>
      </Body>

      <AnimatePresence>{detail && <AsetDetail key="detail" asetId={detail} onClose={() => setDetail(null)} />}</AnimatePresence>
    </>
  )
}
