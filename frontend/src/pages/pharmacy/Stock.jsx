import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { AlertTriangle, ChevronLeft, ChevronRight, PackagePlus, Trash2 } from 'lucide-react'
import api from '../../api/axiosClient'
import { useAuth } from '../../context/AuthContext'
import Modal from '../../components/Modal'
import { getErrorMessage } from '../../utils/errors'
import { addDays, todayStr } from '../../utils/dates'
import { inputClass, labelClass, btnPrimary, btnGhost } from '../../utils/styles'

const PAGE_SIZE = 15
const EMPTY_RECEIVE = { medicationId: '', batchNo: '', expiryDate: '', quantity: '', unitCost: '', supplier: '' }

function ExpiryBadge({ b }) {
  if (b.expired) return <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">Expired</span>
  if (b.daysToExpiry <= 90) {
    return <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
      {b.daysToExpiry} day{b.daysToExpiry === 1 ? '' : 's'} left
    </span>
  }
  return null
}

export default function Stock() {
  const { user } = useAuth()
  const isPharmacist = user.role === 'PHARMACIST'

  const [alerts, setAlerts] = useState({ lowStock: [], expiringSoon: [], expired: [] })
  const [medications, setMedications] = useState([])
  const [medFilter, setMedFilter] = useState('')
  const [inStock, setInStock] = useState(true)
  const [page, setPage] = useState(0)
  const [data, setData] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)

  const [receiveOpen, setReceiveOpen] = useState(false)
  const [receive, setReceive] = useState(EMPTY_RECEIVE)
  const [writeOff, setWriteOff] = useState(null)
  const [woForm, setWoForm] = useState({ quantity: '', reason: '' })
  const [saving, setSaving] = useState(false)

  const loadAlerts = () =>
    api.get('/pharmacy/alerts').then((res) => setAlerts(res.data)).catch(() => {})

  const loadBatches = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/pharmacy/batches', {
        params: { medicationId: medFilter || undefined, inStock, page, size: PAGE_SIZE },
      })
      setData(data)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load stock'))
    } finally {
      setLoading(false)
    }
  }

  const reloadAll = () => { loadAlerts(); loadBatches() }

  useEffect(() => { loadBatches() }, [medFilter, inStock, page])
  useEffect(() => {
    loadAlerts()
    api.get('/pharmacy/medications').then((res) => setMedications(res.data)).catch(() => {})
  }, [])

  const submitReceive = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.post('/pharmacy/batches', {
        medicationId: Number(receive.medicationId),
        batchNo: receive.batchNo,
        expiryDate: receive.expiryDate,
        quantity: Number(receive.quantity),
        unitCost: receive.unitCost === '' ? null : Number(receive.unitCost),
        supplier: receive.supplier,
      })
      toast.success('Stock received')
      setReceiveOpen(false)
      setReceive(EMPTY_RECEIVE)
      reloadAll()
      api.get('/pharmacy/medications').then((res) => setMedications(res.data)).catch(() => {})
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const submitWriteOff = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.post(`/pharmacy/batches/${writeOff.id}/write-off`, {
        quantity: Number(woForm.quantity), reason: woForm.reason,
      })
      toast.success('Stock written off')
      setWriteOff(null)
      reloadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const alertCount = alerts.lowStock.length + alerts.expiringSoon.length + alerts.expired.length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-800">Stock</h1>
        {isPharmacist && (
          <button onClick={() => { setReceive(EMPTY_RECEIVE); setReceiveOpen(true) }} className={btnPrimary}>
            <PackagePlus size={16} /> Receive stock
          </button>
        )}
      </div>

      {/* Alerts */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className={`rounded-2xl p-4 shadow-sm ${alerts.lowStock.length ? 'bg-red-50' : 'bg-white'}`}>
          <p className="text-xs uppercase tracking-wide text-slate-500">Low stock</p>
          <p className="mt-1 text-2xl font-semibold text-slate-800">{alerts.lowStock.length}</p>
        </div>
        <div className={`rounded-2xl p-4 shadow-sm ${alerts.expiringSoon.length ? 'bg-amber-50' : 'bg-white'}`}>
          <p className="text-xs uppercase tracking-wide text-slate-500">Expiring within 90 days</p>
          <p className="mt-1 text-2xl font-semibold text-slate-800">{alerts.expiringSoon.length}</p>
        </div>
        <div className={`rounded-2xl p-4 shadow-sm ${alerts.expired.length ? 'bg-red-50' : 'bg-white'}`}>
          <p className="text-xs uppercase tracking-wide text-slate-500">Expired, still in stock</p>
          <p className="mt-1 text-2xl font-semibold text-slate-800">{alerts.expired.length}</p>
        </div>
      </div>

      {alertCount > 0 && (
        <div className="space-y-2 rounded-2xl bg-white p-4 text-sm shadow-sm">
          <p className="flex items-center gap-2 font-medium text-slate-800">
            <AlertTriangle size={16} className="text-amber-600" /> Needs attention
          </p>
          <ul className="space-y-1 text-slate-700">
            {alerts.lowStock.map((m) => (
              <li key={`low-${m.id}`}>
                <span className="font-medium">{m.label}</span>: {m.available} left (reorder level {m.reorderLevel})
              </li>
            ))}
            {alerts.expired.map((b) => (
              <li key={`exp-${b.id}`} className="text-red-700">
                <span className="font-medium">{b.medicationName}</span>, batch {b.batchNo}: expired on {b.expiryDate},{' '}
                {b.quantityRemaining} still in stock. Write it off.
              </li>
            ))}
            {alerts.expiringSoon.map((b) => (
              <li key={`soon-${b.id}`}>
                <span className="font-medium">{b.medicationName}</span>, batch {b.batchNo}: expires {b.expiryDate}{' '}
                ({b.daysToExpiry} days), {b.quantityRemaining} left
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4">
        <select value={medFilter} onChange={(e) => { setMedFilter(e.target.value); setPage(0) }}
          className={`${inputClass} max-w-xs`}>
          <option value="">All medicines</option>
          {medications.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={inStock} onChange={(e) => { setInStock(e.target.checked); setPage(0) }} />
          Only batches with stock
        </label>
      </div>

      {/* Batches */}
      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-4 py-3">Medicine</th>
              <th className="px-4 py-3">Batch</th>
              <th className="px-4 py-3">Expiry</th>
              <th className="px-4 py-3">Remaining</th>
              <th className="px-4 py-3">Received</th>
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && <tr><td colSpan="7" className="px-4 py-6 text-center text-slate-500">Loading...</td></tr>}
            {!loading && data.content.length === 0 && (
              <tr><td colSpan="7" className="px-4 py-6 text-center text-slate-500">No batches found</td></tr>
            )}
            {!loading && data.content.map((b) => (
              <tr key={b.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-800">{b.medicationName}</td>
                <td className="px-4 py-3 font-mono text-xs">{b.batchNo}</td>
                <td className="whitespace-nowrap px-4 py-3">
                  {b.expiryDate} <ExpiryBadge b={b} />
                </td>
                <td className="px-4 py-3">{b.quantityRemaining} / {b.quantityReceived}</td>
                <td className="whitespace-nowrap px-4 py-3">{b.receivedAt.slice(0, 10)}</td>
                <td className="px-4 py-3">{b.supplier || '-'}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end">
                    {isPharmacist && b.quantityRemaining > 0 && (
                      <button title="Write off" className="rounded p-2 text-red-600 hover:bg-red-50"
                        onClick={() => { setWriteOff(b); setWoForm({ quantity: String(b.quantityRemaining), reason: '' }) }}>
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>{data.totalElements} batch{data.totalElements === 1 ? '' : 'es'}</span>
        <div className="flex items-center gap-2">
          <button className={btnGhost} disabled={page === 0} onClick={() => setPage(page - 1)}>
            <ChevronLeft size={16} /> Prev
          </button>
          <span>Page {data.totalPages === 0 ? 0 : page + 1} of {data.totalPages}</span>
          <button className={btnGhost} disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>
            Next <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Receive stock */}
      <Modal open={receiveOpen} onClose={() => setReceiveOpen(false)} title="Receive stock">
        <form onSubmit={submitReceive} className="space-y-4">
          <div>
            <label className={labelClass}>Medicine *</label>
            <select value={receive.medicationId} onChange={(e) => setReceive({ ...receive, medicationId: e.target.value })}
              className={inputClass} required>
              <option value="">Select medicine</option>
              {medications.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Batch number *</label>
              <input value={receive.batchNo} onChange={(e) => setReceive({ ...receive, batchNo: e.target.value })}
                maxLength={50} className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Expiry date *</label>
              <input type="date" min={addDays(todayStr(), 1)} value={receive.expiryDate}
                onChange={(e) => setReceive({ ...receive, expiryDate: e.target.value })}
                className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Quantity *</label>
              <input type="number" min="1" value={receive.quantity}
                onChange={(e) => setReceive({ ...receive, quantity: e.target.value })}
                className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Unit cost</label>
              <input type="number" step="0.01" min="0" value={receive.unitCost}
                onChange={(e) => setReceive({ ...receive, unitCost: e.target.value })} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Supplier</label>
              <input value={receive.supplier} onChange={(e) => setReceive({ ...receive, supplier: e.target.value })}
                maxLength={120} className={inputClass} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={() => setReceiveOpen(false)}>Cancel</button>
            <button type="submit" disabled={saving} className={btnPrimary}>{saving ? 'Saving...' : 'Receive'}</button>
          </div>
        </form>
      </Modal>

      {/* Write-off */}
      <Modal open={!!writeOff} onClose={() => setWriteOff(null)} title="Write off stock">
        {writeOff && (
          <form onSubmit={submitWriteOff} className="space-y-4">
            <p className="text-sm text-slate-600">
              {writeOff.medicationName}, batch <span className="font-mono">{writeOff.batchNo}</span>:{' '}
              {writeOff.quantityRemaining} remaining.
            </p>
            <div>
              <label className={labelClass}>Quantity to remove *</label>
              <input type="number" min="1" max={writeOff.quantityRemaining} value={woForm.quantity}
                onChange={(e) => setWoForm({ ...woForm, quantity: e.target.value })}
                className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Reason *</label>
              <input value={woForm.reason} onChange={(e) => setWoForm({ ...woForm, reason: e.target.value })}
                maxLength={200} className={inputClass} placeholder="e.g. Expired, damaged" required />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className={btnGhost} onClick={() => setWriteOff(null)}>Cancel</button>
              <button type="submit" disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60">
                {saving ? 'Saving...' : 'Write off'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}