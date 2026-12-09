import { useState } from 'react'
import { useStore } from '../../store'
import { berhasil, gagal } from '../../components/ui'

/** Minta server memperbarui harga pasar, simpan pesan hasilnya. */
export function useRefreshHarga() {
  const { updateHarga } = useStore()
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')
  const refresh = async () => {
    setLoading(true)
    setMsg('')
    try {
      const m = await updateHarga()
      setMsg(m)
      berhasil(m)
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      setMsg(m)
      gagal(m)
    } finally {
      setLoading(false)
    }
  }
  return { refresh, loading, msg }
}
