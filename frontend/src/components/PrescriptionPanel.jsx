import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Ban, Pill, Plus, RefreshCw, Trash2 } from 'lucide-react'
import api from '../api/axiosClient'
import { useAuth } from '../context/AuthContext'
import Modal from './Modal'
import { getErrorMessage } from '../utils/errors'
import { RX_STATUS } from '../utils/pharmacy'
import { inputClass, labelClass, btnPrimary, btnGhost } from '../utils/styles'

const EMPTY_ROW = { medicationId: '', dosage: '', frequency: '', duration: '', quantity: '', instructions: '' }

function PrescribeModal({ open, encounterId, onClose, onSaved }) {
  const [meds, setMeds] = useState([])
  const [rows, setRows] = useState([{ ...EMPTY_ROW }])
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setRows([{ ...EMPTY_ROW }])
    setNotes('')
    api.get('/pharmacy/medications').then((res) => setMeds(res.data)).catch(() => setMeds([]))
  }, [open])

  const setRow = (i, patch) => setRows(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))
  const removeRow = (i) => setRows(rows.filter((_, idx) => idx !== i))

  const submit = async (e) => {
    e.preventDefault()
    const ids = rows.map((r) => r.medicationId)
    if (new Set(ids).size !== ids.length) {
      toast.error('The same medicine is listed more than once')
      return
    }
    setSaving(true)
    try {
      await api.post('/prescriptions', {
        encounterId,
        notes,
        items: rows.map((r) => ({
          medicationId: Number(r.medicationId),
          dosage: r.dosage,
          frequency: r.frequency,
          duration: r.duration,
          quantity: Number(r.quantity),
          instructions: r.instructions,
        })),
      })
      toast.success('Prescription sent to the pharmacy')
      onSaved()
      onClose()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} wide title="New prescription">
      <form onSubmit={submit} className="space-y-4">
        {meds.length === 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            The medicine catalog is empty. Ask the pharmacist or administrator to add medicines.
          </p>
        )}

        {rows.map((r, i) => (
          <div key={i} className="space-y-3 rounded-xl border border-slate-200 p-4">
            <div className="flex items-start gap-2">
              <div className="flex-1">
                <label className={labelClass}>Medicine *</label>
                <select value={r.medicationId} onChange={(e) => setRow(i, { medicationId: e.target.value })}
                  className={inputClass} required>
                  <option value="">Select medicine</option>
                  {meds.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} ({m.available > 0 ? `in stock: ${m.available}` : 'out of stock'})
                    </option>
                  ))}
                </select>
              </div>
              {rows.length > 1 && (
                <button type="button" onClick={() => removeRow(i)} title="Remove"
                  className="mt-6 rounded p-2 text-red-600 hover:bg-red-50">
                  <Trash2 size={16} />
                </button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className={labelClass}>Dosage *</label>
                <input value={r.dosage} onChange={(e) => setRow(i, { dosage: e.target.value })}
                  maxLength={100} className={inputClass} placeholder="1 tablet" required />
              </div>
              <div>
                <label className={labelClass}>Frequency *</label>
                <input value={r.frequency} onChange={(e) => setRow(i, { frequency: e.target.value })}
                  maxLength={100} className={inputClass} placeholder="3 times daily" required />
              </div>
              <div>
                <label className={labelClass}>Duration *</label>
                <input value={r.duration} onChange={(e) => setRow(i, { duration: e.target.value })}
                  maxLength={50} className={inputClass} placeholder="5 days" required />
              </div>
              <div>
                <label className={labelClass}>Total quantity *</label>
                <input type="number" min="1" max="10000" value={r.quantity}
                  onChange={(e) => setRow(i, { quantity: e.target.value })} className={inputClass} required />
              </div>
            </div>
            <div>
              <label className={labelClass}>Instructions</label>
              <input value={r.instructions} onChange={(e) => setRow(i, { instructions: e.target.value })}
                maxLength={200} className={inputClass} placeholder="e.g. After meals" />
            </div>
          </div>
        ))}

        {rows.length < 15 && (
          <button type="button" className={btnGhost} onClick={() => setRows([...rows, { ...EMPTY_ROW }])}>
            <Plus size={16} /> Add another medicine
          </button>
        )}

        <div>
          <label className={labelClass}>Note to the pharmacist</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} className={inputClass} />
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="submit" disabled={saving} className={btnPrimary}>
            {saving ? 'Sending...' : 'Send to pharmacy'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function PrescriptionPanel({ encounterId, canPrescribe }) {
  const { user } = useAuth()
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/prescriptions', { params: { encounterId, size: 50 } })
      setList(data.content)
    } catch {
      setList([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [encounterId])

  const cancel = async (rx) => {
    if (!window.confirm('Cancel this prescription?')) return
    try {
      await api.post(`/prescriptions/${rx.id}/cancel`, { reason: '' })
      toast.success('Prescription cancelled')
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Pill size={16} /> Prescriptions
        </h2>
        <div className="flex gap-2">
          <button onClick={load} title="Refresh" className="rounded p-2 text-slate-600 hover:bg-slate-100">
            <RefreshCw size={16} />
          </button>
          {canPrescribe && (
            <button onClick={() => setOpen(true)} className={btnPrimary}>
              <Plus size={16} /> Prescribe
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <p className="mt-3 text-sm text-slate-500">Loading...</p>
      ) : list.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No prescriptions for this consultation.</p>
      ) : (
        <div className="mt-3 space-y-4">
          {list.map((rx) => (
            <div key={rx.id} className="rounded-xl border border-slate-200 p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${RX_STATUS[rx.status].cls}`}>
                  {RX_STATUS[rx.status].label}
                </span>
                {rx.status === 'PENDING' && user.role === 'DOCTOR' && rx.doctorId === user.id && (
                  <button title="Cancel prescription" onClick={() => cancel(rx)}
                    className="rounded p-2 text-red-600 hover:bg-red-50">
                    <Ban size={16} />
                  </button>
                )}
              </div>
              <ul className="mt-3 divide-y divide-slate-100">
                {rx.items.map((it) => (
                  <li key={it.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
                    <div>
                      <p className="font-medium text-slate-800">{it.medicationName}</p>
                      <p className="text-slate-600">{it.dosage}, {it.frequency}, {it.duration}</p>
                      {it.instructions && <p className="text-xs text-slate-500">{it.instructions}</p>}
                    </div>
                    <span className="text-slate-600">{it.quantityDispensed} / {it.quantity} dispensed</span>
                  </li>
                ))}
              </ul>
              {rx.notes && <p className="mt-2 text-xs text-slate-500">Note: {rx.notes}</p>}
            </div>
          ))}
        </div>
      )}

      <PrescribeModal open={open} encounterId={encounterId} onClose={() => setOpen(false)} onSaved={load} />
    </div>
  )
}