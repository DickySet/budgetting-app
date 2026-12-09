import { useState, type FormEvent } from 'react'
import { motion } from 'motion/react'
import { useStore } from '../store'
import { getApiUrl, setApiUrl } from '../api'
import { bodyVariants, itemVariants, pageVariants } from '../lib/motion'
import { Button, Collapse, Field, Input } from '../components/ui'

const urlValid = (url: string) =>
  url.startsWith('https://script.google.com/') || (import.meta.env.DEV && url.startsWith('http://localhost'))

export function Login() {
  const { login } = useStore()
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [url, setUrl] = useState(getApiUrl())
  const [showUrl, setShowUrl] = useState(!getApiUrl())
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!urlValid(url.trim())) {
      setShowUrl(true)
      return setErr('Isi alamat server: URL Web App dari Apps Script (https://script.google.com/macros/s/…/exec)')
    }
    setApiUrl(url)
    setLoading(true)
    try {
      await login(u, p)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <motion.div variants={pageVariants} initial="hidden" animate="show" className="mx-auto min-h-dvh max-w-app bg-bg">
      <div className="on-brand hero-bg px-5 pt-[calc(64px+env(safe-area-inset-top))] pb-16">
        <motion.div variants={itemVariants}>
          <h1 className="font-display text-[40px] leading-[1.05] font-semibold tracking-[-0.03em]">Keuangan Kita</h1>
          <p className="mt-2 text-ink-2">Catatan keuangan & investasi keluarga</p>
        </motion.div>
      </div>
      <motion.form variants={bodyVariants} onSubmit={submit} className="relative -mt-7 flex flex-col rounded-t-sheet bg-bg px-5 py-7">
        <Field label="Username">
          <Input autoComplete="username" autoCapitalize="none" value={u} onChange={e => setU(e.target.value)} required />
        </Field>
        <Field label="Password">
          <Input type="password" autoComplete="current-password" value={p} onChange={e => setP(e.target.value)} required />
        </Field>
        <Collapse open={showUrl}>
          <Field label="Alamat server (URL Web App Apps Script)">
            <Input value={url} placeholder="https://script.google.com/macros/s/…/exec" onChange={e => setUrl(e.target.value)} />
          </Field>
        </Collapse>
        {!showUrl && <Button variant="ghost" size="link" className="mb-3 self-start" onClick={() => setShowUrl(true)}>Ubah alamat server</Button>}
        {err && <p className="mb-2 text-[15px] text-down">{err}</p>}
        <Button type="submit" variant="primary" disabled={loading}>{loading ? 'Masuk…' : 'Masuk'}</Button>
      </motion.form>
    </motion.div>
  )
}
