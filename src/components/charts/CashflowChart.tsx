import { useId, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { rp, rpShort, rpShortSigned } from '../../format'
import { useElementSize } from '../../hooks/useElementSize'
import { easeOut } from '../../lib/motion'
import { cn } from '../../lib/cn'
import type { ArusBulan } from '../../pages/laporan/useLaporan'
import { ChartTooltip, TooltipRow } from './ChartTooltip'
import { batang, sumbu } from './scale'

const H = 300
const PAD = { top: 20, right: 0, bottom: 26, left: 56 }

/** Keterangan seri: pemasukan polos, pengeluaran berarsir (tekstur = pembeda selain warna), gaji garis putus. */
export function CashflowLegend({ gaji }: { gaji?: boolean }) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-ink-2">
      <span className="inline-flex items-center gap-1.5"><i className="inline-block size-3 rounded-[4px] bg-series-1" />Pemasukan</span>
      <span className="inline-flex items-center gap-1.5">
        <i className="hatch inline-block size-3 rounded-[4px] border border-series-2 bg-series-2/25 text-series-2" />Pengeluaran
      </span>
      {gaji && <span className="inline-flex items-center gap-1.5"><i className="inline-block w-4 border-t-2 border-dashed border-ink" />Gaji acuan</span>}
    </div>
  )
}

/** Pemasukan vs pengeluaran per bulan dengan garis gaji acuan; bulan di luar periode filter dipudarkan. */
export function CashflowChart({ data }: { data: ArusBulan[] }) {
  const [ref, { width }] = useElementSize<HTMLDivElement>()
  const w = Math.max(320, width)
  const [hover, setHover] = useState<number | null>(null)
  const pola = `arsir-${useId().replace(/[^a-zA-Z0-9]/g, '')}`

  const g = useMemo(() => {
    const iw = w - PAD.left - PAD.right
    const ih = H - PAD.top - PAD.bottom
    const ax = sumbu(0, Math.max(1, ...data.flatMap(d => [d.masuk, d.keluar, d.gaji])))
    const y = (v: number) => PAD.top + ih - (v / ax.hi) * ih
    const band = iw / Math.max(1, data.length)
    // batang gemuk: pasangan batang mengisi ±76% lebar tiap bulan, sisanya jarak antar bulan
    const celah = Math.max(10, band * 0.24)
    const bw = Math.max(4, Math.min(56, (band - celah) / 2 - 1)) // 2px jarak antar batang berpasangan
    const r = Math.min(10, bw / 3)
    const base = PAD.top + ih
    const cols = data.map((d, i) => {
      const cx = PAD.left + band * i + band / 2
      return {
        ...d,
        cx,
        x0: PAD.left + band * i,
        masukPath: batang(cx - bw - 1, y(d.masuk), bw, base - y(d.masuk), r),
        keluarPath: batang(cx + 1, y(d.keluar), bw, base - y(d.keluar), r)
      }
    })
    // garis gaji: bertangga per bulan, putus bila belum ada acuan
    let gajiPath = ''
    cols.forEach((c, i) => {
      if (!c.gaji) return
      const yy = y(c.gaji).toFixed(1)
      const sambung = i > 0 && cols[i - 1].gaji
      gajiPath += `${sambung ? 'L' : 'M'}${c.x0.toFixed(1)},${yy}L${(c.x0 + band).toFixed(1)},${yy}`
    })
    const terakhirGaji = [...cols].reverse().find(c => c.gaji)
    return { ax, y, band, cols, base, gajiPath, terakhirGaji }
  }, [data, w])

  const h = hover !== null ? g.cols[hover] : null

  return (
    <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
      <svg width={w} height={H} role="img" aria-label="Pemasukan dan pengeluaran per bulan dibanding gaji acuan" className="block overflow-visible">
        <defs>
          <pattern id={pola} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" className="fill-series-2" fillOpacity={0.28} />
            <line x1="0" y1="0" x2="0" y2="6" className="stroke-series-2" strokeWidth={2.4} />
          </pattern>
        </defs>
        {g.ax.ticks.map(t => (
          <g key={t}>
            <line x1={PAD.left} x2={w} y1={g.y(t)} y2={g.y(t)} className={cn('stroke-rule', t === 0 && 'stroke-rule-strong')} strokeDasharray={t === 0 ? undefined : '3 4'} strokeWidth={1} />
            <text x={PAD.left - 10} y={g.y(t)} dy="0.32em" textAnchor="end" className="fill-ink-2 text-[11px] tabular">{rpShort(t)}</text>
          </g>
        ))}
        {g.cols.map((c, i) => (
          <g key={c.bulan} opacity={c.dalamPeriode ? 1 : 0.4} className="transition-opacity">
            {hover === i && <rect x={c.x0 + 2} y={PAD.top - 8} width={g.band - 4} height={g.base - PAD.top + 8} rx={10} className="fill-zone" />}
            <motion.path
              d={c.masukPath}
              className="fill-series-1"
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              style={{ originY: 1, transformBox: 'fill-box' }}
              transition={{ duration: 0.7, ease: easeOut, delay: i * 0.04 }}
            />
            <motion.path
              d={c.keluarPath}
              fill={`url(#${pola})`}
              className="stroke-series-2"
              strokeWidth={1}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              style={{ originY: 1, transformBox: 'fill-box' }}
              transition={{ duration: 0.7, ease: easeOut, delay: 0.06 + i * 0.04 }}
            />
            <text x={c.cx} y={H - 6} textAnchor="middle" className={cn('text-[11px]', hover === i || c.dalamPeriode ? 'fill-ink font-medium' : 'fill-ink-2')}>{c.label}</text>
          </g>
        ))}
        {g.gajiPath && (
          <motion.path
            d={g.gajiPath}
            fill="none"
            className="stroke-ink"
            strokeWidth={1.75}
            strokeDasharray="6 5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.4 }}
          />
        )}
        {g.terakhirGaji && hover === null && (
          <text x={w - 2} y={g.y(g.terakhirGaji.gaji) - 7} textAnchor="end" className="amt fill-ink text-[11px] font-semibold">
            Gaji {rpShort(g.terakhirGaji.gaji)}
          </text>
        )}
        {g.cols.map((c, i) => (
          <rect key={c.bulan} x={c.x0} y={0} width={g.band} height={H} fill="transparent" onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)} />
        ))}
      </svg>
      <ChartTooltip open={!!h} x={h?.cx ?? 0} width={w}>
        {h && (
          <>
            <div className="mb-1 font-semibold">{h.nama}</div>
            <TooltipRow swatch="bg-series-1" label="Pemasukan" value={rp(h.masuk)} />
            <TooltipRow swatch="bg-series-2" label="Pengeluaran" value={rp(h.keluar)} />
            <div className="mt-1 border-t border-rule pt-1">
              <TooltipRow label="Selisih" value={rpShortSigned(h.masuk - h.keluar)} />
              {h.gaji > 0 && <TooltipRow label="Gaji acuan" value={rpShort(h.gaji)} />}
              {h.gaji > 0 && <TooltipRow label="Keluar / gaji" value={`${Math.round((h.keluar / h.gaji) * 100)}%`} />}
            </div>
          </>
        )}
      </ChartTooltip>
      <table className="sr-only">
        <caption>Pemasukan dan pengeluaran per bulan</caption>
        <thead><tr><th>Bulan</th><th>Pemasukan</th><th>Pengeluaran</th><th>Gaji acuan</th></tr></thead>
        <tbody>{data.map(d => <tr key={d.bulan}><td>{d.nama}</td><td>{rp(d.masuk)}</td><td>{rp(d.keluar)}</td><td>{d.gaji ? rp(d.gaji) : '–'}</td></tr>)}</tbody>
      </table>
    </div>
  )
}
