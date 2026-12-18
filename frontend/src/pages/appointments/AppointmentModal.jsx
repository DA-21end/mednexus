import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Search, X } from 'lucide-react'
import api from '../../api/axiosClient'
import Modal from '../../components/Modal'
import { getErrorMessage } from '../../utils/errors'
import { dateOf, nowInput, timeOf } from '../../utils/dates'
import { DURATIONS } from '../../utils/appointments'
import { inputClass, labelClass, btnPrimary, btnGhost } from '../../utils/styles'

export default function AppointmentModal({ open, onClose, onSaved, doctors, editing, initialPatient }) {
  const [patient, setPatient] = useState(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [doctorId, setDoctorId] = useState('')
  const [scheduledAt, setScheduledAt] = useState('')
  const [duration, setDuration] = useState(30)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState([])
  const [saving, setSaving] = useState(false)

  const day = scheduledAt.slice(0, 10)

  // Reset the form every time the modal opens
  useEffect(() => {
    if (!open) return
    if (editing) {
      setPatient({ id: editing.patientId, fullName: editing.patientName, mrn: editing.patientMrn })
      setDoctorId(String(editing.doctorId))
      setScheduledAt(editing.scheduledAt.slice(0, 16))
      setDuration(editing.durationMinutes)
      setReason(editing.reason || '')
    } else {
      setPatient(initialPatient || null)
      setDoctorId('')
      setScheduledAt('')
      setDuration(30)
      setReason('')
    }
    setQuery('')
    setResults([])
    setBusy([])
  }, [open, editing, initialPatient])

  // Patient search (debounced)
  useEffect(() => {
    if (!open || editing || patient || query.trim().length < 2) {
      setResults([])
      return
    }
    const t = setTimeout(() => {
      api.get('/patients', { params: { search: query.trim(), size: 6 } })
        .then(({ data }) => setResults(data.content))
        .catch(() => setResults([]))
    }, 300)
    return () => clearTimeout(t)
  }, [query, patient, open, editing])

  // The chosen doctor's booked times on the chosen day
  useEffect(() => {
    if (!open || !doctorId || day.length < 10) {
      setBusy([])
      return
    }
    api.get('/appointments/busy', { params: { doctorId, date: day } })
      .then(({ data }) => setBusy(data.filter((b) => b.id !== editing?.id)))
      .catch(() => setBusy([]))
  }, [open, doctorId, day])

  const durations = DURATIONS.includes(duration) ? DURATIONS : [...DURATIONS, duration].sort((a, b) => a - b)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!patient) {
      toast.error('Please select a patient')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await api.put(`/appointments/${editing.id}`, {
          doctorId: Number(doctorId), scheduledAt, durationMinutes: Number(duration), reason,
        })
        toast.success('Appointment updated')
      } else {
        await api.post('/appointments', {
          patientId: patient.id, doctorId: Number(doctorId), scheduledAt,
          durationMinutes: Number(duration), reason,
        })
        toast.success('Appointment booked')
      }
      onSaved()
      onClose()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit appointment' : 'Book appointment'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Patient */}
        <div>
          <label className={labelClass}>Patient *</label>
          {patient ? (
            <div className="flex items-center justify-between rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm">
              <span>
                <span className="font-medium text-slate-800">{patient.fullName}</span>
                <span className="ml-2 font-mono text-xs text-slate-500">{patient.mrn}</span>
              </span>
              {!editing && (
                <button type="button" onClick={() => setPatient(null)} className="rounded p-1 text-slate-500 hover:bg-slate-200">
                  <X size={16} />
                </button>
              )}
            </div>
          ) : (
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type name, MRN or phone (min 2 characters)"
                className={`${inputClass} pl-9`}
              />
              {results.length > 0 && (
                <ul className="absolute z-10 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                  {results.map((r) => (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => setPatient({ id: r.id, fullName: r.fullName, mrn: r.mrn })}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-50"
                      >
                        <span className="text-slate-800">{r.fullName}</span>
                        <span className="font-mono text-xs text-slate-500">{r.mrn}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Doctor */}
        <div>
          <label className={labelClass}>Doctor *</label>
          <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className={inputClass} required>
            <option value="">Select doctor</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.fullName}</option>)}
          </select>
        </div>

        {/* Date, time and duration */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Date and time *</label>
            <input
              type="datetime-local"
              step="300"
              min={editing ? undefined : nowInput()}
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label className={labelClass}>Duration *</label>
            <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={inputClass}>
              {durations.map((d) => <option key={d} value={d}>{d} minutes</option>)}
            </select>
          </div>
        </div>

        {doctorId && day.length === 10 && (
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            <p className="font-medium text-slate-700">Doctor's booked times on {dateOf(scheduledAt)}</p>
            {busy.length === 0 ? (
              <p className="mt-1">No appointments booked on this day.</p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {busy.map((b) => (
                  <span key={b.id} className="rounded-full bg-white px-2 py-0.5 ring-1 ring-slate-300">
                    {timeOf(b.start)} - {timeOf(b.end)}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div>
          <label className={labelClass}>Reason for visit</label>
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200}
            className={inputClass} placeholder="e.g. Follow-up, fever, check-up" />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
          <button type="submit" disabled={saving} className={btnPrimary}>
            {saving ? 'Saving...' : editing ? 'Save changes' : 'Book appointment'}
          </button>
        </div>
      </form>
    </Modal>
  )
}