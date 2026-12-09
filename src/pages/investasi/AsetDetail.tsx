import { useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { useStore } from '../../store'
import { hitungPosisi, mutasiUrut, riwayatNilai } from '../../calc'
import { num, rp, rpShort, tglPendek } from '../../format'
import { SATUAN, type Aset, type MutasiAset } from '../../types'
import { LineChart } from '../../components/charts/LineChart'
import {
  Button, Disclosure, Empty, Glyph, ListRow, ProfitLoss, RowValue, Section, Sheet, Stat, Stats, berhasil, confirmTwice
} from '../../components/ui'
import { JENIS, LABEL_HARGA, bentukEmas } from './jenis'
import { FormMutasi } from './FormMutasi'
import { FormHarga } from './FormHarga'

type Layar = { tipe: 'detail' } | { tipe: 'mutasi'; jenis: 'beli' | 'jual'; edit?: MutasiAset } | { tipe: 'harga' }

/** Detail satu aset; beli/jual dan input harga terbuka sebagai lembar pengganti. */
export function AsetDetail({ asetId, onClose }: { asetId: string; onClose: () => void }) {
  const { db } = useStore()
  const [layar, setLayar] = useState<Layar>({ tipe: 'detail' })
  const aset = db.Aset.find(a => a.id === asetId)
  if (!aset) return null
  const kembali = () => setLayar({ tipe: 'detail' })

  return (
    <AnimatePresence mode="wait" propagate>
      {layar.tipe === 'mutasi' ? (
        <FormMutasi key="mutasi" aset={aset} tipe={layar.jenis} edit={layar.edit} onClose={kembali} />
      ) : layar.tipe === 'harga' ? (
        <FormHarga key="harga" aset={aset} onClose={kembali} />
      ) : (
        <DetailSheet key="detail" asetId={asetId} onClose={onClose} buka={setLayar} />
      )}
    </AnimatePresence>
  )
}

function DetailSheet({ asetId, onClose, buka }: { asetId: string; onClose: () => void; buka: (l: Layar) => void }) {
  const { db, remove } = useStore()
  const aset = db.Aset.find(a => a.id === asetId)!
  const p = hitungPosisi(db, aset)
  const sat = SATUAN[aset.jenis]
  const mutasi = mutasiUrut(db.MutasiAset.filter(m => m.aset_id === aset.id))
  const harga = db.Harga.filter(h => h.aset_id === aset.id).sort((a, b) => b.tanggal.localeCompare(a.tanggal)).slice(0, 10)

  return (
    <Sheet title={aset.nama} onClose={onClose}>
      <Stats>
        <Stat label="Nilai" value={p.nilai} />
        <Stat label="Modal" value={p.modal} />
        <Stat label="Untung" value={p.untung} format={v => (v < 0 ? '−' : '+') + rpShort(Math.abs(v))} warnNegative extra={<ProfitLoss compact className="text-[13px]" value={p.untung} percent={p.untungPct} />} />
      </Stats>
      <p className="mt-3 text-[13px] text-ink-2">
        {num(p.jumlah)} {sat.label} × {rp(p.harga)}/{sat.hargaPer}
        {p.hargaTanggal && <> ({LABEL_HARGA[p.hargaJenis]}, {tglPendek(p.hargaTanggal)})</>}
        {p.jumlah > 0 && <>, harga rata-rata beli {rp(p.modal / (p.jumlah * sat.pengali))}/{sat.hargaPer}</>}
      </p>
      {aset.jenis === 'emas' && aset.sumber_harga === 'auto' && <KeteranganEmas aset={aset} onKalibrasi={() => buka({ tipe: 'harga' })} />}

      <div className="mt-4 flex gap-2">
        <Button variant="primary" size="md" grow icon="plus" onClick={() => buka({ tipe: 'mutasi', jenis: 'beli' })}>Beli</Button>
        <Button size="md" grow onClick={() => buka({ tipe: 'mutasi', jenis: 'jual' })} disabled={p.jumlah <= 0}>Jual</Button>
        <Button size="md" grow onClick={() => buka({ tipe: 'harga' })}>Input harga</Button>
      </div>

      <Disclosure title="Grafik nilai" persistKey="kk_grafik_aset" className="mt-4">
        <div className="pb-3"><LineChart data={riwayatNilai(db, [aset.id])} title={`Nilai ${aset.nama}`} /></div>
      </Disclosure>

      <Section title="Riwayat beli/jual" className="mt-5">
        {mutasi.length ? mutasi.map(m => (
          <ListRow
            key={m.id}
            leading={<Glyph icon={m.tipe === 'beli' ? 'out' : 'in'} tone={m.tipe === 'jual' ? 'in' : 'default'} />}
            title={`${m.tipe === 'beli' ? 'Beli' : 'Jual'} ${num(m.jumlah)} ${sat.label}`}
            subtitle={[tglPendek(m.tanggal), m.catatan].filter(Boolean).join(', ')}
            onClick={() => buka({ tipe: 'mutasi', jenis: m.tipe, edit: m })}
            trailing={<RowValue tone={m.tipe === 'jual' ? 'in' : undefined}>{rp(m.nominal)}</RowValue>}
          />
        )) : <Empty>Belum ada. Catat pembelian (atau kepemilikan awal) dengan tombol Beli.</Empty>}
      </Section>

      {harga.length > 0 && (
        <Section title="Harga terakhir" className="mt-5">
          {harga.map(h => (
            <ListRow
              key={h.id}
              leading={<Glyph icon={JENIS[aset.jenis].icon} />}
              title={rp(h.harga)}
              subtitle={`${tglPendek(h.tanggal)}, ${h.sumber}`}
              trailing={h.sumber === 'manual'
                ? <Button variant="ghost" size="link" className="text-down" onClick={() => confirmTwice() && (remove('Harga', h.id), berhasil('Harga dihapus'))}>Hapus</Button>
                : undefined}
            />
          ))}
        </Section>
      )}
    </Sheet>
  )
}

/** Cara harga emas otomatis dihitung, sesuai bentuknya. */
function KeteranganEmas({ aset, onKalibrasi }: { aset: Aset; onKalibrasi: () => void }) {
  const { bentuk, karat } = bentukEmas(aset)
  if (bentuk === 'tring') {
    const belum = (aset.faktor || 1) === 1
    return (
      <p className="mt-1 text-[13px] text-ink-2">
        {belum ? 'Harga belum disamakan dengan aplikasi Tring; sementara memakai harga emas murni. ' : 'Harga mengikuti aplikasi Tring dan ikut naik-turun harian bersama harga emas dunia. Kalau mulai beda, samakan lagi. '}
        <Button variant="ghost" size="link" onClick={onKalibrasi}>{belum ? 'Samakan dengan Tring' : 'Samakan lagi'}</Button>
      </p>
    )
  }
  return (
    <p className="mt-1 text-[13px] text-ink-2">
      {bentuk === 'perhiasan'
        ? `Nilai = berat × kadar ${karat}K (${Math.round((karat / 24) * 1000) / 10}% emas) × harga emas murni hari ini. Ongkos bikin tidak ikut dinilai, jadi wajar terlihat rugi di awal.`
        : 'Nilai = kandungan emas murni × harga emas murni hari ini, sama untuk toko mana pun. Harga jual sebenarnya tercatat saat kamu Jual.'}
    </p>
  )
}
