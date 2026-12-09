import { useEffect, useState, type ReactNode } from 'react'
import { AnimatePresence } from 'motion/react'
import { useStore } from './store'
import type { Transaksi } from './types'
import { useIsDesktop } from './hooks/useMediaQuery'
import { Login } from './pages/Login'
import { Beranda } from './pages/Beranda'
import { LaporanPage } from './pages/laporan/LaporanPage'
import { TransaksiPage } from './pages/Transaksi'
import { TransaksiDesktop } from './pages/TransaksiDesktop'
import { InvestasiPage } from './pages/investasi/InvestasiPage'
import { InvestasiDesktop } from './pages/investasi/InvestasiDesktop'
import { PengaturanPage } from './pages/pengaturan/PengaturanPage'
import { AppHeader } from './components/layout/AppHeader'
import { BottomNav } from './components/layout/BottomNav'
import { DesktopShell } from './components/layout/DesktopShell'
import type { Tab } from './components/layout/navigation'
import { Page } from './components/layout/Page'
import { FormTransaksi } from './components/FormTransaksi'
import { BagiGaji } from './components/BagiGaji'
import { dengarBukaBagiGaji } from './lib/aksi'
import { Toaster } from './components/ui'
import { PitaVersiBaru } from './components/VersiBaru'
import { useHargaOtomatis } from './lib/hargaOtomatis'

/**
 * Dua tampilan, data sama:
 * - HP: aplikasi untuk mencatat sehari-hari (blok coklat, tab bar bawah).
 * - Laptop (≥1024px): laporan bulanan untuk evaluasi bersama (sidebar, tabel, grafik terbuka).
 */
export default function App() {
  const { loggedIn, db } = useStore()
  const desktop = useIsDesktop()
  const [tab, setTab] = useState<Tab>('beranda')
  const [tambah, setTambah] = useState<Transaksi['tipe'] | null>(null)
  // null = tertutup; { gaji } = terbuka (gaji = transaksi gaji yang baru dicatat, bila ada)
  const [bagiGaji, setBagiGaji] = useState<{ gaji?: Transaksi } | null>(null)
  useEffect(() => dengarBukaBagiGaji(gaji => setBagiGaji({ gaji })), [])
  useHargaOtomatis()

  if (!loggedIn) return <><Login /><Toaster /><PitaVersiBaru /></>

  const catat = () => (db.Akun.length ? setTambah('keluar') : setTab('atur'))
  const halaman: Record<Tab, ReactNode> = {
    beranda: desktop ? <LaporanPage go={setTab} tambah={setTambah} /> : <Beranda go={setTab} tambah={setTambah} />,
    transaksi: desktop ? <TransaksiDesktop tambah={setTambah} /> : <TransaksiPage />,
    investasi: desktop ? <InvestasiDesktop go={setTab} /> : <InvestasiPage go={setTab} />,
    atur: <PengaturanPage />
  }
  // halaman lama memudar keluar dulu, lalu scroll kembali ke atas sebelum halaman baru masuk
  const isi = (
    <AnimatePresence mode="wait" onExitComplete={() => window.scrollTo({ top: 0, behavior: 'instant' })}>
      <Page key={`${desktop ? 'd' : 'm'}:${tab}`}>{halaman[tab]}</Page>
    </AnimatePresence>
  )
  const form = (
    <AnimatePresence>
      {tambah && <FormTransaksi key="tambah" tipeAwal={tambah} onClose={() => setTambah(null)} />}
      {bagiGaji && <BagiGaji key="bagi-gaji" gaji={bagiGaji.gaji} onClose={() => setBagiGaji(null)} />}
    </AnimatePresence>
  )

  if (desktop) {
    return (
      <>
        <DesktopShell tab={tab} onTab={setTab} onAdd={catat}>{isi}</DesktopShell>
        {form}
        <Toaster />
        <PitaVersiBaru />
      </>
    )
  }

  return (
    <div className="relative mx-auto min-h-dvh max-w-app bg-bg pb-[calc(68px+24px+env(safe-area-inset-bottom))]">
      <AppHeader />
      <main className="px-4">{isi}</main>
      <BottomNav tab={tab} onTab={setTab} onAdd={catat} />
      {form}
      <Toaster />
      <PitaVersiBaru />
    </div>
  )
}
