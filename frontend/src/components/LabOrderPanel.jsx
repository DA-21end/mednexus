import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Ban, FlaskConical, Plus, RefreshCw } from 'lucide-react'
import api from '../api/axiosClient'
import { useAuth } from '../context/AuthContext'
import Modal from './Modal'
import { getErrorMessage } from '../utils/errors'
import { FLAG, ORDER_STATUS, formatResult } from '../utils/lab'
import { inputClass, labelClass, btnPrimary, btnGhost } from '../utils/styles'

function OrderTestsModal({ open, encounterId, onClose, onSaved }) {
  const [catalog, setCatalog] = useState([])
  const [selected, setSelected] = useState([])
  const [search, setSearch] = useState('')
  const [priority, setPriority] = useState('ROUTINE')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setSelected([])
    setSearch('')
    setPriority('ROUTINE')
    setNote('')
    api.get('/lab/tests').then((res) => setCatalog(res.data)).catch(() => setCatalog([]))
  }, [open])

  const toggle = (id) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  const shown = catalog.filter((t) =>
    `${t.name} ${t.code || ''}`.toLowerCase().includes(search.trim().toLowerCase()))

  const submit = async (e) => {
    e.preventDefault()
    if (selected.length === 0) {
      toast.error('Select at least one test')
      return
    }
    setSaving(true)
    try {
      await api.post('/lab/orders', { encounterId, testIds: selected, priority, clinicalNote: note })
      toast.success(`${selected.length} test${selected.length === 1 ? '' : 's'} ordered`)
      onSaved()
      onClose()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Order laboratory tests">
      <form onSubmit={submit} className="space-y-4">
        <input value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tests..." className={inputClass} />

        <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200">
          {catalog.length === 0 && (
            <p className="p-3 text-sm text-slate-500">
              The test catalog is empty. Ask the laboratory or administrator to add tests.
            </p>
          )}
          {shown.map((t) => (
            <label key={t.id} className="flex cursor-pointer items-center gap-3 border-b border-slate-100 px-3 py-2 text-sm last:border-b-0 hover:bg-slate-50">
              <input type="checkbox" checked={selected.includes(t.id)} onChange={() => toggle(t.id)} />
              <span className="text-slate-800">{t.name}</span>
              {t.code && <span className="text-xs text-slate-500">{t.code}</span>}
            </label>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Priority</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value)} className={inputClass}>
              <option value="ROUTINE">Routine</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Clinical note</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200}
              className={inputClass} placeholder="e.g. Suspected malaria" />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-slate-500">{selected.length} selected</span>
          <div className="flex gap-2">
            <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? 'Ordering...' : 'Order tests'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

export default function LabOrderPanel({ encounterId, canOrder }) {
  const { user } = useAuth()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [orderOpen, setOrderOpen] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/lab/orders', { params: { encounterId, size: 50 } })
      setOrders(data.content)
    } catch {
      setOrders([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [encounterId])

  const cancel = async (o) => {
    if (!window.confirm(`Cancel ${o.testName}?`)) return
    try {
      await api.post(`/lab/orders/${o.id}/cancel`, { reason: '' })
      toast.success('Order cancelled')
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <FlaskConical size={16} /> Laboratory
        </h2>
        <div className="flex gap-2">
          <button onClick={load} title="Refresh results" className="rounded p-2 text-slate-600 hover:bg-slate-100">
            <RefreshCw size={16} />
          </button>
          {canOrder && (
            <button onClick={() => setOrderOpen(true)} className={btnPrimary}>
              <Plus size={16} /> Order tests
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <p className="mt-3 text-sm text-slate-500">Loading...</p>
      ) : orders.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No tests ordered for this consultation.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100 text-sm">
          {orders.map((o) => {
            const pending = o.status === 'ORDERED' || o.status === 'SAMPLE_COLLECTED'
            return (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <span className="font-medium text-slate-800">{o.testName}</span>
                  {o.priority === 'URGENT' && (
                    <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">Urgent</span>
                  )}
                  {o.result && (
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-slate-700">
                      <span className="font-semibold">{formatResult(o.result)}</span>
                      {o.result.flag && (
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${FLAG[o.result.flag].cls}`}>
                          {FLAG[o.result.flag].label}
                        </span>
                      )}
                      {o.result.referenceRange && (
                        <span className="text-xs text-slate-500">
                          (ref {o.result.referenceRange}{o.result.unit ? ` ${o.result.unit}` : ''})
                        </span>
                      )}
                    </p>
                  )}
                  {o.result?.comments && <p className="mt-1 text-xs text-slate-500">{o.result.comments}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ORDER_STATUS[o.status].cls}`}>
                    {ORDER_STATUS[o.status].label}
                  </span>
                  {pending && user.role === 'DOCTOR' && o.orderedById === user.id && (
                    <button title="Cancel order" onClick={() => cancel(o)}
                      className="rounded p-2 text-red-600 hover:bg-red-50">
                      <Ban size={16} />
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <OrderTestsModal open={orderOpen} encounterId={encounterId}
        onClose={() => setOrderOpen(false)} onSaved={load} />
    </div>
  )
}