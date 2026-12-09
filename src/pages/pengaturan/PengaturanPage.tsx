import { useMemo, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { useStore, type Tema } from '../../store'
import { hitungSaldo } from '../../calc'
import { namaBulan, rp, today, waktuSinkron } from '../../format'
import { gajiPada, type GajiAcuan } from '../../lib/gaji'
import { useGaji } from '../../hooks/useGaji'
import type { Akun, Aset, Kantong } from '../../types'
import { getApiUrl } from '../../api'
import { exportCsv } from '../../lib/exportCsv'
import { Body, Hero, HeroTitle } from '../../components/layout/Page'
import { Button, Card, ListRow, RowValue, Section, Segmented, berhasil, confirmTwice, gagal } from '../../components/ui'
import { Icon } from '../../components/Icon'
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

export function PengaturanPage() {
  const { db, logout, syncedAt, pending, sync, status, tema, setTema } = useStore()
  const [akunForm, setAkunForm] = useState<Akun | null>(null)
  const [kantongForm, setKantongForm] = useState<Kantong | null>(null)
  const [asetForm, setAsetForm] = useState<Aset | null>(null)
  const [gajiForm, setGajiForm] = useState<GajiAcuan | 'baru' | null>(null)
  const gaji = useGaji()
  const gajiSekarang = gajiPada(gaji.list, today().slice(0, 7))
  const saldo = useMemo(() => hitungSaldo(db), [db])

  const akunBaru = () => setAkunForm(buatAkun(db))
  const kantongBaru = (akunId: string) => setKantongForm(buatKantong(db, akunId))
  const asetBaru = () => setAsetForm(buatAset(db))

  return (
    <>
      <Hero><HeroTitle>Atur</HeroTitle></Hero>

      <Body>
        <div className="lg:grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start lg:gap-10">
        <div>
        <Section title="Rekening & kantong" className="mt-0" action={<Button variant="ghost" size="link" icon="plus" onClick={akunBaru}>Rekening</Button>}>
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
                  <Button variant="ghost" size="link" icon="plus" className="mb-1 text-sm" onClick={() => kantongBaru(a.id)}>Kantong di {a.nama}</Button>
                </div>
              </div>
            ))}
          </Card>
        </Section>

        <Section title="Aset investasi" action={<Button variant="ghost" size="link" icon="plus" onClick={asetBaru}>Aset</Button>}>
          <Card>
            {db.Aset.length === 0 && <p className="py-3 text-ink-2">Belum ada aset.</p>}
            {[...db.Aset].sort((a, b) => a.urutan - b.urutan).map(a => (
              <div key={a.id} className="border-b border-rule last:border-0">
                <ListRow
                  title={a.nama}
                  subtitle={`${keteranganAset(a)}, harga ${a.sumber_harga}${a.aktif ? '' : ', nonaktif'}`}
                  onClick={() => setAsetForm(a)}
                  trailing={<Arrow />}
                />
              </div>
            ))}
          </Card>
        </Section>

        </div>

        <div>
        <Section title="Gaji acuan" className="max-lg:mt-6 lg:mt-0" action={<Button variant="ghost" size="link" icon="plus" onClick={() => setGajiForm('baru')}>Gaji</Button>}>
          <p className="mb-2 text-[14px] text-ink-2">Pembanding pemasukan & pengeluaran per bulan di laporan. Ubah bila gaji berubah, mis. tiap awal tahun.</p>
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
        </Section>

        <PengaturanNotifikasi />

        <Section title="Tampilan">
          <Segmented value={tema} onChange={setTema} options={TEMA} label="Tema" />
        </Section>

        <Section
          title="Data & sinkron"
          lipat="kk_lipat_data"
          ringkas={pending > 0 ? <span className="text-down">{pending} belum terkirim</span> : status === 'syncing' ? 'Menyinkron…' : `Tersinkron ${waktuSinkron(syncedAt)}`}
        >
          <p className="text-[15px]">
            Sinkron terakhir <b className="font-semibold">{waktuSinkron(syncedAt)}</b>
            {pending > 0 && <>, <b className="font-semibold">{pending}</b> perubahan menunggu dikirim</>}
          </p>
          <p className="mt-1 text-[13px] break-all text-ink-2">Server: {getApiUrl() || 'belum diisi'}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button icon="refresh" spinning={status === 'syncing'} onClick={async () => ((await sync()) ? berhasil('Data tersinkron') : gagal('Gagal sinkron. Data tetap aman di HP ini, coba lagi nanti.'))} disabled={status === 'syncing'}>Sinkron sekarang</Button>
            <Button icon="download" onClick={() => { exportCsv(db); berhasil('File CSV diunduh') }}>Export CSV</Button>
            <Button variant="danger" icon="logout" onClick={() => (pending === 0 || confirmTwice('Ada data belum terkirim. Tekan sekali lagi untuk tetap keluar')) && (logout(), berhasil('Berhasil keluar'))}>
              Keluar
            </Button>
          </div>
        </Section>

        <TentangAplikasi />

        {FITUR_RESET_DATA && <Section title="Masa uji coba"><ResetData /></Section>}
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
