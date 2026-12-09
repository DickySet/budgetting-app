import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import type { TitikKekayaan } from '../../calc'
import { rp, rpShort, tglPanjang } from '../../format'
import { useElementSize } from '../../hooks/useElementSize'
import { easeOut } from '../../lib/motion'
import { ChartTooltip, TooltipRow } from './ChartTooltip'
import { sumbu } from './scale'

const H = 240
const PAD = { top: 16, right: 12, bottom: 26, left: 56 }

/**
 * Kekayaan bersih dari waktu ke waktu: satu garis, crosshair + keterangan, nilai terakhir diberi label.
 * `labelX` memberi label sumbu-x per titik (hari, minggu, atau bulan).
 */
export function TrendChart({ data, labelX }: { data: TitikKekayaan[]; labelX: (tanggal: string) => string }) {
  const [ref, { width }] = useElementSize<HTMLDivElement>()
  const w = Math.max(320, width)
  const [hover, setHover] = useState<number | null>(null)

  const g = useMemo(() => {
    if (data.length < 2) return null
    const iw = w - PAD.left - PAD.right
    const ih = H - PAD.top - PAD.bottom
    const vals = data.map(d => d.total)
    const span = Math.max(...vals) - Math.min(...vals)
    const ax = sumbu(Math.min(...vals) - span * 0.15, Math.max(...vals) + span * 0.1)
    const x = (i: number) => PAD.left + (i / (data.length - 1)) * iw
    const y = (v: number) => PAD.top + ih - ((v - ax.lo) / (ax.hi - ax.lo)) * ih
    const pts = data.map((d, i) => [x(i), y(d.total)] as const)
    const line = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join('')
    const base = PAD.top + ih
    const area = `${line}L${pts[pts.length - 1][0].toFixed(1)},${base}L${pts[0][0].toFixed(1)},${base}Z`
    const langkahLabel = Math.max(1, Math.ceil(data.length / Math.max(1, iw / 44)))
    return { ax, x, y, pts, line, area, base, step: iw / (data.length - 1), langkahLabel }
  }, [data, w])

  if (!g) return <div ref={ref} className="py-10 text-center text-[15px] text-ink-2">Grafik muncul bila periode berisi lebih dari satu titik.</div>

  const last = g.pts.length - 1
  const sorot = hover ?? last
  const titik = data[sorot]

  return (
    <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
      <svg width={w} height={H} role="img" aria-label="Kekayaan bersih dari waktu ke waktu" className="block overflow-visible">
        <defs>
          <linearGradient id="trend-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--series-1)" stopOpacity="0.22" />
            <stop offset="1" stopColor="var(--series-1)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {g.ax.ticks.map(t => (
          <g key={t}>
            <line x1={PAD.left} x2={w - PAD.right} y1={g.y(t)} y2={g.y(t)} className="stroke-rule" strokeDasharray="3 4" strokeWidth={1} />
            <text x={PAD.left - 10} y={g.y(t)} dy="0.32em" textAnchor="end" className="fill-ink-2 text-[11px] tabular">{rpShort(t)}</text>
          </g>
        ))}
        <motion.path d={g.area} fill="url(#trend-area)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.3 }} />
        <motion.path
          d={g.line}
          fill="none"
          className="stroke-series-1"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1, ease: easeOut }}
        />
        {data.map((d, i) => (i % g.langkahLabel === 0 || i === last) && (
          <text key={d.tanggal} x={g.pts[i][0]} y={H - 6} textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'} className={i === last ? 'fill-ink text-[11px] font-semibold' : 'fill-ink-2 text-[11px]'}>
            {labelX(d.tanggal)}
          </text>
        ))}
        {hover !== null && <line x1={g.pts[sorot][0]} x2={g.pts[sorot][0]} y1={PAD.top} y2={g.base} className="stroke-rule-strong" strokeWidth={1} />}
        <circle cx={g.pts[sorot][0]} cy={g.pts[sorot][1]} r={5} className="fill-series-1 stroke-surface" strokeWidth={2} />
        {hover === null && (
          <text x={g.pts[last][0]} y={g.pts[last][1] - 12} textAnchor="end" className="amt fill-ink font-display text-[12px] font-semibold">
            {rpShort(data[last].total)}
          </text>
        )}
        {data.map((d, i) => (
          <rect
            key={d.tanggal}
            x={g.pts[i][0] - g.step / 2}
            y={0}
            width={g.step}
            height={H}
            fill="transparent"
            onPointerEnter={() => setHover(i)}
            onPointerDown={() => setHover(i)}
          />
        ))}
      </svg>
      <ChartTooltip open={hover !== null} x={g.pts[sorot][0]} width={w}>
        <div className="mb-1 font-semibold">{tglPanjang(titik.tanggal)}</div>
        <TooltipRow label="Kas" value={rp(titik.kas)} />
        <TooltipRow label="Investasi" value={rp(titik.investasi)} />
        <div className="mt-1 border-t border-rule pt-1"><TooltipRow swatch="bg-series-1" label="Total" value={rp(titik.total)} /></div>
      </ChartTooltip>
      <table className="sr-only">
        <caption>Kekayaan bersih dari waktu ke waktu</caption>
        <thead><tr><th>Tanggal</th><th>Kas</th><th>Investasi</th><th>Total</th></tr></thead>
        <tbody>{data.map(d => <tr key={d.tanggal}><td>{tglPanjang(d.tanggal)}</td><td>{rp(d.kas)}</td><td>{rp(d.investasi)}</td><td>{rp(d.total)}</td></tr>)}</tbody>
      </table>
    </div>
  )
}
