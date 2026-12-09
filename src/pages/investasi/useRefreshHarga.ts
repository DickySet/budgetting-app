import { useState } from 'react'
import { useStore } from '../../store'

/** Minta server memperbarui harga pasar, simpan pesan hasilnya. */
export function useRefreshHarga() {
  const { updateHarga } = useStore()
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')
  const refresh = async () => {
    setLoading(true)
    setMsg('')
    try {
      setMsg(await updateHarga())
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }
  return { refresh, loading, msg }
}
