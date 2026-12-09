import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { useStore, type Tema } from '../../store'
import { hitungSaldo } from '../../calc'
import { namaBulan, rp, today, waktuSinkron } from '../../format'
import { gajiPada, type GajiAcuan } from '../../lib/gaji'
import { useGaji } from '../../hooks/useGaji'
import { usePersistentState } from '../../hooks/usePersistentState'
import type { Akun, Aset, Kantong } from '../../types'
import { getApiUrl } from '../../api'
import { exportCsv } from '../../lib/exportCsv'
import { cekStatus, type StatusNotif } from '../../lib/push'
import { VERSI, useAdaVersiBaru } from '../../lib/versi'
import { cn } from '../../lib/cn'
import { Body, Hero, HeroTitle } from '../../components/layout/Page'
import { Button, Card, ListRow, RowValue, Segmented, berhasil, confirmTwice, gagal } from '../../components/ui'
import { Icon, type IconName } from '../../components/Icon'
import { FormAkun } from './FormAkun'
import { akunBaru as buatAkun, asetBaru as buatAset, kantongBaru as buatKantong } from './baru'
import { FormKantong } from './FormKantong'
import { FormAset } from './FormAset'
import { FormGaji } from './FormGaji'
import { PengaturanNotifikasi } from './Notifikasi'
import { ResetData } from './ResetData'
import { TentangAplikasi } from './TentangAplikasi'
import { FITUR_RESET_DATA } from '../../lib/fitur'
import { keteranganAset } from '../investasi/jenis'

const TEMA: { value: Tema; label: string }[] = [
  { value: 'terang', label: 'Terang' }, { value: 'gelap', label: 'Gelap' }, { value: 'sistem', label: 'Ikut HP' }
]
const Arrow = () => <Icon name="right" size={16} className="text-ink-2" />

type Bagian = 'rekening' | 'gaji' | 'aset' | 'notifikasi' | 'tampilan' | 'data' | 'tentang' | 'ujicoba'

const INFO: Record<Bagian, { judul: string; icon: IconName; ket: string }> = {
  rekening: { judul: 'Rekening & kantong', icon: 'bank', ket: 'Tempat uang kalian dan pembagiannya. Saldo rekening = jumlah kantongnya.' },
  gaji: { judul: 'Gaji acuan', icon: 'receipt', ket: 'Pembanding pemasukan & pengeluaran per bulan di laporan. Ubah bila gaji berubah, mis. tiap awal tahun.' },
  aset: { judul: 'Aset investasi', icon: 'gem', ket: 'Saham, emas, reksadana, dan lainnya beserta cara harganya diperbarui.' },
  notifikasi: { judul: 'Notifikasi', icon: 'bell', ket: '' },
  tampilan: { judul: 'Tampilan', icon: 'sun', ket: 'Tema terang atau gelap untuk perangkat ini.' },
  data: { judul: 'Data & sinkron', icon: 'refresh', ket: 'Status sinkron dengan Google Sheet dan unduh data.' },
  tentang: { judul: 'Versi aplikasi', icon: 'phone', ket: 'Versi yang sedang dipakai perangkat ini.' },
  ujicoba: { judul: 'Masa uji coba', icon: 'trash', ket: 'Khusus selama aplikasi masih diuji.' }
}

const GANTI_BAGIAN: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.2, staggerChildren: 0.03 } }
}

const GRUP: { judul: string; isi: Bagian[] }[] = [
  { judul: 'Keuangan', isi: ['rekening', 'gaji', 'aset'] },
  { judul: 'Aplikasi', isi: ['notifikasi', 'tampilan', 'data', 'tentang'] },
  ...(FITUR_RESET_DATA ? [{ judul: 'Lainnya', isi: ['ujicoba' as Bagian] }] : [])
]

/**
 * Atur sebagai menu: di HP daftar ringkas yang membuka halaman tiap bagian,
 * di layar lebar menu di kiri dan isi bagian terpilih di kanan.
 */
export function PengaturanPage() {
  const { db, logout, syncedAt, pending, sync, status, tema, setTema } = useStore()
  const [akunForm, setAkunForm] = useState<Akun | null>(null)
  const [kantongForm, setKantongForm] = useState<Kantong | null>(null)
  const [asetForm, setAsetForm] = useState<Aset | null>(null)
  const [gajiForm, setGajiForm] = useState<GajiAcuan | 'baru' | null>(null)
  // HP: null = menu; layar lebar: selalu tampil bagian terakhir dibuka
  const [bagian, setBagian] = useState<Bagian | null>(null)
  const [terakhir, setTerakhir] = usePersistentState<Bagian>('kk_atur_bagian', 'rekening')
  const aktif: Bagian = bagian ?? (INFO[terakhir] ? terakhir : 'rekening')
  const [statusNotif, setStatusNotif] = useState<StatusNotif | null>(null)
  useEffect(() => { void cekStatus().then(setStatusNotif) }, [bagian])
  const adaVersiBaru = useAdaVersiBaru()

  const gaji = useGaji()
  const gajiSekarang = gajiPada(gaji.list, today().slice(0, 7))
  const saldo = useMemo(() => hitungSaldo(db), [db])
  const akunAktif = db.Akun.filter(a => a.aktif)
  const totalKas = akunAktif.reduce((s, a) => s + (saldo.akun.get(a.id) || 0), 0)

  const buka = (b: Bagian) => {
    setBagian(b)
    setTerakhir(b)
    window.scrollTo({ top: 0 })
  }

  const ringkas: Record<Bagian, ReactNode> = {
    rekening: `${akunAktif.length} rekening · ${rp(totalKas)}`,
    gaji: gajiSekarang ? `${rp(gajiSekarang)} / bulan` : 'Belum diatur',
    aset: `${db.Aset.filter(a => a.aktif).length} aset`,
    notifikasi: statusNotif === null ? '…' : statusNotif === 'aktif' ? <span className="text-up">Aktif</span> : 'Mati',
    tampilan: TEMA.find(t => t.value === tema)?.label,
    data: pending > 0 ? <span className="text-down">{pending} belum terkirim</span> : `Tersinkron ${waktuSinkron(syncedAt)}`,
    tentang: adaVersiBaru ? <span className="text-up">Ada versi baru</span> : VERSI.commit ? VERSI.commit.slice(0, 7) : VERSI.versi,
    ujicoba: 'Reset data'
  }

  const keluar = () => (pending === 0 || confirmTwice('Ada data belum terkirim. Tekan sekali lagi untuk tetap keluar')) && (logout(), berhasil('Berhasil keluar'))

  const aksi: Partial<Record<Bagian, ReactNode>> = {
    rekening: <Button variant="ghost" size="link" icon="plus" onClick={() => setAkunForm(buatAkun(db))}>Rekening</Button>,
    gaji: <Button variant="ghost" size="link" icon="plus" onClick={() => setGajiForm('baru')}>Gaji</Button>,
    aset: <Button variant="ghost" size="link" icon="plus" onClick={() => setAsetForm(buatAset(db))}>Aset</Button>
  }

  const isi: Record<Bagian, () => ReactNode> = {
    rekening: () => (
      <Card>
        {db.Akun.length === 0 && <p className="py-3 text-ink-2">Belum ada rekening.</p>}
        {[...db.Akun].sort((a, b) => a.urutan - b.urutan).map(a => (
          <div key={a.id} className="border-b border-rule py-1 last:border-0">
            <ListRow
              title={a.nama}
              subtitle={a.aktif ? undefined : 'nonaktif'}
              onClick={() => setAkunForm(a)}
              trailing={<span className="inline-flex items-center gap-1"><RowValue>{rp(saldo.akun.get(a.id) || 0)}</RowValue><Arrow /></span>}
            />
            <div className="pl-4">
              {db.Kantong.filter(k => k.akun_id === a.id).sort((x, y) => x.urutan - y.urutan).map(k => (
                <ListRow
                  key={k.id}
                  className="py-2 text-[15px]"
                  title={<span className="font-normal">{k.nama}{!k.aktif && <span className="text-ink-2"> (nonaktif)</span>}</span>}
                  onClick={() => setKantongForm(k)}
                  trailing={<RowValue tone="muted">{rp(saldo.kantong.get(k.id) || 0)}</RowValue>}
                />
              ))}
              <Button variant="ghost" size="link" icon="plus" className="mb-1 text-sm" onClick={() => setKantongForm(buatKantong(db, a.id))}>Kantong di {a.nama}</Button>
            </div>
          </div>
        ))}
      </Card>
    ),
    gaji: () => (
      <Card>
        {gaji.list.length === 0 && <p className="py-3 text-ink-2">Belum diatur.</p>}
        {[...gaji.list].reverse().map(g => (
          <div key={g.mulai} className="border-b border-rule last:border-0">
            <ListRow
              title={`${rp(g.nominal)} / bulan`}
              subtitle={`Mulai ${namaBulan(g.mulai)}${g.nominal === gajiSekarang && g.mulai <= today().slice(0, 7) ? ', berlaku sekarang' : ''}`}
              onClick={() => setGajiForm(g)}
              trailing={<Arrow />}
            />
          </div>
        ))}
      </Card>
    ),
    aset: () => (
      <Card>
        {db.Aset.length === 0 && <p className="py-3 text-ink-2">Belum ada aset.</p>}
        {[...db.Aset].sort((a, b) => a.urutan - b.urutan).map(a => (
          <div key={a.id} className="border-b border-rule last:border-0">
            <ListRow
              title={a.nama}
              subtitle={`${keteranganAset(a)}, harga ${a.sumber_harga === 'auto' ? 'otomatis' : 'manual'}${a.aktif ? '' : ', nonaktif'}`}
              onClick={() => setAsetForm(a)}
              trailing={<Arrow />}
            />
          </div>
        ))}
      </Card>
    ),
    notifikasi: () => <PengaturanNotifikasi polos />,
    tampilan: () => <Segmented value={tema} onChange={setTema} options={TEMA} label="Tema" />,
    data: () => (
      <Card className="py-3.5">
        <p className="text-[15px]">
          Sinkron terakhir <b className="font-semibold">{waktuSinkron(syncedAt)}</b>
          {pending > 0 && <>, <b className="font-semibold">{pending}</b> perubahan menunggu dikirim</>}
        </p>
        <p className="mt-1 text-[13px] text-ink-2">Data dicek otomatis tiap menit selama aplikasi terbuka.</p>
        <p className="mt-1 text-[13px] break-all text-ink-2">Server: {getApiUrl() || 'belum diisi'}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button icon="refresh" spinning={status === 'syncing'} onClick={async () => ((await sync()) ? berhasil('Data tersinkron') : gagal('Gagal sinkron. Data tetap aman di HP ini, coba lagi nanti.'))} disabled={status === 'syncing'}>Sinkron sekarang</Button>
          <Button icon="download" onClick={() => { exportCsv(db); berhasil('File CSV diunduh') }}>Export CSV</Button>
        </div>
      </Card>
    ),
    tentang: () => <TentangAplikasi polos />,
    ujicoba: () => <ResetData />
  }

  return (
    <>
      <Hero>
        {bagian && (
          <button type="button" onClick={() => setBagian(null)} className="-ml-1 mb-1 inline-flex items-center gap-0.5 text-[15px] font-medium text-ink-2 lg:hidden">
            <Icon name="left" size={18} />Atur
          </button>
        )}
        <div className={cn(bagian && 'max-lg:hidden')}><HeroTitle>Atur</HeroTitle></div>
        {bagian && <div className="lg:hidden"><HeroTitle>{INFO[bagian].judul}</HeroTitle></div>}
      </Hero>

      <Body>
        <div className="lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-10">
          {/* menu */}
          <nav aria-label="Menu atur" className={cn('flex flex-col gap-5 lg:sticky lg:top-24', bagian && 'max-lg:hidden')}>
            {GRUP.map(g => (
              <div key={g.judul}>
                <h2 className="mb-1.5 px-1 text-[13px] font-medium tracking-wide text-ink-2 uppercase">{g.judul}</h2>
                <Card className="px-2 py-1">
                  {g.isi.map(b => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => buka(b)}
                      aria-current={aktif === b ? 'page' : undefined}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition-colors active:bg-zone',
                        aktif === b && 'lg:bg-zone'
                      )}
                    >
                      <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl bg-zone text-ink', aktif === b && 'lg:bg-ink lg:text-bg')}>
                        <Icon name={INFO[b].icon} size={17} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{INFO[b].judul}</span>
                        <span className="mt-px block truncate text-[13px] text-ink-2">{ringkas[b]}</span>
                      </span>
                      <Arrow />
                    </button>
                  ))}
                </Card>
              </div>
            ))}
            <Button variant="danger" icon="logout" className="w-full" onClick={keluar}>Keluar</Button>
          </nav>

          {/* isi bagian */}
          <div className={cn('min-w-0', !bagian && 'max-lg:hidden')}>
            {/* label varian sama dengan itemVariants supaya bagian di dalamnya ikut tampil saat berganti */}
            <motion.div key={aktif} variants={GANTI_BAGIAN} initial="hidden" animate="show">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-[22px] font-semibold tracking-tight max-lg:hidden">{INFO[aktif].judul}</h2>
                  {INFO[aktif].ket && <p className="text-[14px] text-ink-2">{INFO[aktif].ket}</p>}
                </div>
                {aksi[aktif] && <span className="shrink-0">{aksi[aktif]}</span>}
              </div>
              {isi[aktif]()}
            </motion.div>
          </div>
        </div>
      </Body>

      <AnimatePresence>
        {akunForm && <FormAkun key="akun" akun={akunForm} onClose={() => setAkunForm(null)} />}
        {kantongForm && <FormKantong key="kantong" kantong={kantongForm} onClose={() => setKantongForm(null)} />}
        {asetForm && <FormAset key="aset" aset={asetForm} onClose={() => setAsetForm(null)} />}
        {gajiForm && <FormGaji key="gaji" edit={gajiForm === 'baru' ? undefined : gajiForm} onClose={() => setGajiForm(null)} />}
      </AnimatePresence>
    </>
  )
}
