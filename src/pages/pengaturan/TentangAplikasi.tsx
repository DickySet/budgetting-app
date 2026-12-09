import { useState } from 'react'
import { waktuSinkron } from '../../format'
import { NAMA_APP } from '../../lib/merek'
import { VERSI, cekPembaruan, perbarui, useAdaVersiBaru } from '../../lib/versi'
import { Button, Card, Section, berhasil, gagal, toast } from '../../components/ui'

/** Versi yang sedang dipakai HP ini (commit + waktu build) dan tombol cek pembaruan. */
export function TentangAplikasi({ polos = false }: { polos?: boolean }) {
  const ada = useAdaVersiBaru()
  const [sibuk, setSibuk] = useState(false)
  const dev = import.meta.env.DEV

  const cek = async () => {
    setSibuk(true)
    try {
      const hasil = await cekPembaruan()
      if (hasil === null) toast('Mode dev selalu memakai kode terbaru')
      else if (hasil) berhasil('Versi baru siap. Tekan Perbarui.')
      else berhasil('Sudah versi terbaru')
    } catch {
      gagal('Gagal mengecek. Periksa koneksi internet.')
    } finally {
      setSibuk(false)
    }
  }

  return (
    <Section title={polos ? undefined : 'Versi aplikasi'} className={polos ? 'mt-0' : undefined}>
      <Card className="py-3.5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-display text-[17px] font-semibold">{NAMA_APP} {VERSI.versi}</span>
          {dev ? <span className="rounded-full bg-zone px-2 py-0.5 text-[12px] font-medium">dev</span>
            : ada ? <span className="rounded-full bg-up/15 px-2 py-0.5 text-[12px] font-medium text-up">ada versi baru</span>
              : <span className="text-[13px] text-ink-2">terbaru</span>}
        </div>
        <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[14px]">
          <dt className="text-ink-2">Commit</dt>
          <dd className="min-w-0"><code className="font-mono text-[13px]">{VERSI.commit || '-'}</code>{VERSI.pesan && <span className="text-ink-2"> · {VERSI.pesan}</span>}</dd>
          <dt className="text-ink-2">Dibangun</dt>
          <dd>{waktuSinkron(VERSI.dibangun)}</dd>
        </dl>
        <p className="mt-2 text-[13px] text-ink-2">
          Setelah push, cocokkan commit ini dengan yang dikirim. Pembaruan dicek otomatis tiap menit; tombol di bawah untuk cek sekarang.
        </p>
        <div className="mt-3 flex gap-2">
          {ada
            ? <Button variant="primary" icon="refresh" spinning={sibuk} disabled={sibuk} onClick={() => (setSibuk(true), void perbarui())}>{sibuk ? 'Memperbarui…' : 'Perbarui sekarang'}</Button>
            : <Button icon="refresh" spinning={sibuk} disabled={sibuk} onClick={cek}>{sibuk ? 'Mengecek…' : 'Cek pembaruan'}</Button>}
        </div>
      </Card>
    </Section>
  )
}
