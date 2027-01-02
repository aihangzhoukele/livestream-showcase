import { useRef, useState, useEffect } from 'react'
import { api, seed } from './core'
export function useWorkspace() {
  const [state, setState] = useState(null),
    [status, setStatus] = useState('saving'),
    [error, setError] = useState('')
  const [remount, bump] = useState(0)
  const ref = useRef(),
    rev = useRef(0),
    saved = useRef(),
    timer = useRef(),
    inflight = useRef()
  function fail(err) {
    setError(err.message)
    setStatus('error')
  }
  function load(data) {
    rev.current = data.revision
    saved.current = data.state
    ref.current = data.state
    setState(data.state)
    setStatus('saved')
    setError('')
  }
  function patch(changes) {
    const st = ref.current
    const next = { ...st, ...(typeof changes === 'function' ? changes(st) : changes) }
    ref.current = next
    setState(next)
    setStatus('saving')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => flush().catch(() => {}), 380)
  }
  async function flush() {
    clearTimeout(timer.current)
    if (inflight.current) await inflight.current
    if (ref.current === saved.current) return rev.current
    if (inflight.current) return flush()
    const state = ref.current
    if (!state) return
    inflight.current = api('workspace/save', { state, revision: rev.current })
    try {
      const response = await inflight.current
      rev.current = response.revision
      saved.current = state
      setError('')
    } catch (e) {
      fail(e)
      throw e
    } finally {
      inflight.current = null
    }
    if (ref.current !== saved.current) return flush()
    setStatus('saved')
    return rev.current
  }
  async function version(action, body) {
    const revision = await flush()
    const result = await api('workspace/' + action, { ...body, revision })
    if (action === 'restore') {
      load(result)
      bump((n) => n + 1)
    }
    return result
  }
  useEffect(() => {
    api('workspace/load')
      .then((data) => {
        if (data.state) load(data)
        else {
          const initial = seed()
          patch(initial)
          version('snapshot', { docId: initial.current, message: '示例稿 · 初始版本' }).catch(fail)
        }
      })
      .catch(fail)
    const before = (e) => {
      if (ref.current !== saved.current) {
        flush().catch(() => {})
        e.preventDefault()
        e.returnValue = ''
      }
    }
    const save = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        flush().catch(() => {})
      }
    }
    const blur = () => {
      if (document.hidden) flush().catch(() => {})
    }
    window.addEventListener('beforeunload', before)
    document.addEventListener('visibilitychange', blur)
    document.addEventListener('keydown', save)
    return () => {
      window.removeEventListener('beforeunload', before)
      document.removeEventListener('keydown', save)
      document.removeEventListener('visibilitychange', blur)
    }
  }, [])
  return { s: state, patch, flush, version, status, error, remount }
}
