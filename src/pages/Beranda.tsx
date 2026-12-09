import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '../store'
import { hitungSaldo, riwayatKekayaan, ringkasan, semuaPosisi, type Saldo } from '../calc'
import { namaBulan, rp, rpShort, rpShortSigned, today } from '../format'
import type { Akun, Transaksi } from '../types'
import { cn } from '../lib/cn'
import { gajiBelumDibagi, periodeDari, periodeTarget, sudahDibagi } from '../lib/bagiGaji'
import { bukaBagiGaji } from '../lib/aksi'
import { itemVariants } from '../lib/motion'
import { useToggle } from '../hooks/usePersistentState'
import { Body, Hero, HeroTitle } from '../components/layout/Page'
import type { Tab } from '../components/layout/BottomNav'
import { NetWorthChart } from '../components/charts/NetWorthChart'
import { Ledger } from '../components/Ledger'
import { FormTransaksi } from '../components/FormTransaksi'
import { Icon, type IconName } from '../components/Icon'
import {
  Badge, Button, Chevron, Collapse, Empty, Glyph, ListRow, MetricCard, Money, RowValue, Section, TrendPill
} from '../components/ui'

const TIPE: Record<string, { label: string; icon: IconName }> = {
  bank: { label: 'Bank', icon: 'bank' },
  ewallet: { label: 'E-wallet', icon: 'phone' },
  cash: { label: 'Tunai', icon: 'cash' },
  piutang: { label: 'Piutang', icon: 'receipt' },
  lainnya: { label: 'Lainnya', icon: 'wallet' }
}

export function Beranda({ go, tambah }: { go: (tab: Tab) => void; tambah: (tipe: Transaksi['tipe']) => void }) {
  const { db, sembunyi, setSembunyi } = useStore()
  const [edit, setEdit] = useState<Transaksi | null>(null)
  const [grafik, toggleGrafik] = useToggle('kk_grafik_beranda')

  const saldo = useMemo(() => hitungSaldo(db), [db])
  const posisi = useMemo(() => semuaPosisi(db), [db])
  const r = useMemo(() => ringkasan(db, saldo, posisi), [db, saldo, posisi])
  const riwayat = useMemo(() => riwayatKekayaan(db), [db])
  const modal = posisi.reduce((s, p) => s + p.modal, 0)

  const akunTampil = db.Akun
    .filter(a => a.aktif || (saldo.akun.get(a.id) || 0) !== 0)
    .sort((a, b) => a.urutan - b.urutan)
  const bulan = today().slice(0, 7)
  const { masuk, keluar } = useArusBulan(bulan)
  const berubah = riwayat.length > 1 ? r.total - riwayat[riwayat.length - 2].total : null

  if (!db.Akun.length && !db.Aset.length) {
    return (
      <>
        <Hero><HeroTitle>Mulai dari rekening</HeroTitle></Hero>
        <Body>
          <Empty>
            <p>Tambahkan rekening (BCA, Seabank, tunai) dan aset investasi kalian beserta saldonya sekarang.</p>
            <Button variant="primary" className="mt-3" onClick={() => go('atur')}>Atur rekening & aset</Button>
          </Empty>
        </Body>
      </>
    )
  }

  return (
    <>
      <Hero>
        <div className="flex flex-col items-center pt-1 text-center">
          <button
            type="button"
            onClick={() => setSembunyi(!sembunyi)}
            aria-label={sembunyi ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
            className="inline-flex items-center gap-1.5 px-2 py-1 text-[15px] text-ink-2"
          >
            Kekayaan bersih
            <Icon name={sembunyi ? 'eyeOff' : 'eye'} size={16} />
          </button>
          <Money value={r.total} className="mt-1" />
          <div className="mt-3 flex items-center gap-2">
            {berubah !== null && (
              <Badge icon={berubah >= 0 ? 'out' : 'in'}>
                <span className="amt">{rpShortSigned(berubah)}</span>
                <span className="text-ink-2">bulan ini</span>
              </Badge>
            )}
            <Badge icon="chart" onClick={toggleGrafik}>
              Grafik <Chevron open={grafik} size={14} />
            </Badge>
          </div>
        </div>
        <Collapse open={grafik} className="-mx-4">
          <div className="pt-3"><NetWorthChart data={riwayat} /></div>
        </Collapse>
        <div className="mt-5 grid grid-cols-3 gap-2">
          <Button variant="primary" size="md" icon="out" onClick={() => tambah('keluar')}>Keluar</Button>
          <Button size="md" icon="in" onClick={() => tambah('masuk')}>Masuk</Button>
          <Button size="md" icon="transfer" onClick={() => tambah('transfer')}>Transfer</Button>
        </div>
      </Hero>

      <Body>
        {(db.Kantong.length > 0 || db.Akun.length > 1) && <KartuBagiGaji />}

        <motion.div variants={itemVariants} className="grid grid-cols-3 gap-2.5">
          <MetricCard
            size="sm"
            icon="wallet"
            label="Kas"
            value={r.kas}
            foot={`${akunTampil.length} rekening`}
          />
          <MetricCard
            size="sm"
            highlight
            icon="chart"
            label="Investasi"
            value={r.investasi}
            onClick={() => go('investasi')}
            badge={modal > 0 ? <TrendPill percent={((r.investasi - modal) / modal) * 100} /> : undefined}
            foot={modal > 0 ? undefined : 'belum ada'}
          />
          <MetricCard
            size="sm"
            icon="receipt"
            label={`Sisa ${namaBulan(bulan).slice(0, 3)}`}
            value={masuk - keluar}
            format={rpShortSigned}
            tone="neg"
            onClick={() => go('transaksi')}
            foot={masuk > 0 ? `${Math.round(((masuk - keluar) / masuk) * 100)}% dari masuk` : 'belum ada masuk'}
          />
        </motion.div>

        <Section title="Rekening" action={<Button variant="ghost" size="link" onClick={() => go('atur')}>Atur</Button>}>
          {akunTampil.length === 0 && <Empty>Belum ada rekening.</Empty>}
          {akunTampil.map(a => <AkunRow key={a.id} akun={a} saldo={saldo} />)}
        </Section>

        <Section title="Transaksi terakhir" action={<Button variant="ghost" size="link" onClick={() => go('transaksi')}>Lihat semua</Button>}>
          <Ledger limit={6} onEdit={setEdit} />
        </Section>
      </Body>

      <AnimatePresence>{edit && <FormTransaksi key="edit" edit={edit} onClose={() => setEdit(null)} />}</AnimatePresence>
    </>
  )
}

/** Total masuk & keluar dalam satu bulan. */
function useArusBulan(bulan: string) {
  const { db } = useStore()
  return useMemo(() => {
    const tx = db.Transaksi.filter(t => t.tanggal.startsWith(bulan))
    const jumlah = (tipe: Transaksi['tipe']) => tx.filter(t => t.tipe === tipe).reduce((s, t) => s + t.nominal, 0)
    return { masuk: jumlah('masuk'), keluar: jumlah('keluar') }
  }, [db, bulan])
}

/** Satu rekening; diketuk untuk membuka kantong-kantongnya. */
function AkunRow({ akun, saldo }: { akun: Akun; saldo: Saldo }) {
  const { db } = useStore()
  const [buka, setBuka] = useState(false)
  const kantong = db.Kantong
    .filter(k => k.akun_id === akun.id && (k.aktif || (saldo.kantong.get(k.id) || 0) !== 0))
    .sort((a, b) => a.urutan - b.urutan)
  const total = saldo.akun.get(akun.id) || 0
  const teralokasi = kantong.reduce((s, k) => s + (saldo.kantong.get(k.id) || 0), 0)
  const tipe = TIPE[akun.tipe] ?? TIPE.lainnya

  return (
    <>
      <ListRow
        leading={<Glyph icon={tipe.icon} />}
        title={akun.nama}
        subtitle={
          kantong.length
            ? <span className="inline-flex items-center gap-1">{tipe.label}, {kantong.length} kantong <Chevron open={buka} size={12} /></span>
            : tipe.label
        }
        onClick={kantong.length ? () => setBuka(!buka) : undefined}
        expanded={kantong.length ? buka : undefined}
        trailing={<RowValue tone={total < 0 ? 'neg' : undefined}>{rp(total)}</RowValue>}
      />
      <Collapse open={buka}>
        <div className="mb-2 ml-14 rounded-2xl bg-surface px-3.5 py-1">
          {kantong.map(k => <KantongItem key={k.id} nama={k.nama} saldo={saldo.kantong.get(k.id) || 0} target={k.target} />)}
          <KantongItem nama="Belum dialokasikan" saldo={total - teralokasi} muted />
        </div>
      </Collapse>
    </>
  )
}

function KantongItem({ nama, saldo, target = 0, muted }: { nama: string; saldo: number; target?: number; muted?: boolean }) {
  const persen = target > 0 ? Math.min(100, Math.max(0, (saldo / target) * 100)) : null
  return (
    <div className={cn('grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-b border-rule py-2.5 text-[15px] last:border-0', muted && 'text-ink-2')}>
      <span className="truncate">{nama}</span>
      <span className={cn('amt font-display font-medium tabular', saldo < 0 && 'text-down')}>{rp(saldo)}</span>
      {persen !== null && (
        <>
          <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-zone" role="progressbar" aria-valuenow={Math.round(persen)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-brand-grad transition-[width] duration-700" style={{ width: `${persen}%` }} />
          </div>
          <small className="col-span-2 text-[13px] text-ink-2">{Math.round(persen)}% dari target {rpShort(target)}</small>
        </>
      )}
    </div>
  )
}

/**
 * Pengingat bagi gaji untuk periode yang sedang ditunggu (mulai tgl 20 = gaji bulan depan).
 * Hilang begitu periode itu sudah dibagi, mis. gaji Desember sudah dibagi 25 Nov → tidak muncul sepanjang Desember.
 */
function KartuBagiGaji() {
  const { db } = useStore()
  const gaji = gajiBelumDibagi(db)
  const periode = gaji ? periodeDari(gaji.tanggal) : periodeTarget()
  if (sudahDibagi(db, periode)) return null
  return (
    <motion.button
      type="button"
      variants={itemVariants}
      whileTap={{ scale: 0.97 }}
      onClick={() => bukaBagiGaji(gaji)}
      className="on-brand card-grad shadow-card relative mb-3 flex w-full items-center gap-3 overflow-hidden rounded-[20px] p-4 text-left"
    >
      <span aria-hidden="true" className="pointer-events-none absolute -right-6 -bottom-8 size-24 rounded-full border-[14px] border-ink/[0.07]" />
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ink/12"><Icon name="transfer" size={18} /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[16px] font-semibold">{gaji ? 'Bagi' : 'Catat & bagi'} gaji {namaBulan(periode).split(' ')[0]}</span>
        <span className="block text-[13px] text-ink-2">
          {gaji ? `Gaji ${rp(gaji.nominal)} sudah masuk, tinggal dibagi ke pos-pos.` : 'Sudah gajian? Catat dan bagikan ke pos-pos sekali tekan.'}
        </span>
      </span>
      <Icon name="right" size={18} className="text-ink-2" />
    </motion.button>
  )
}
