import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, CheckCheck, Plus, Save } from 'lucide-react'
import api from '../../api/axiosClient'
import { useAuth } from '../../context/AuthContext'
import { getErrorMessage } from '../../utils/errors'
import { ENCOUNTER_STATUS } from '../../utils/clinical'
import { dateOf, timeOf } from '../../utils/dates'
import { inputClass, labelClass, btnPrimary } from '../../utils/styles'
import LabOrderPanel from '../../components/LabOrderPanel'
import PrescriptionPanel from '../../components/PrescriptionPanel'

const EMPTY_VITALS = {
  temperature: '', pulse: '', bpSystolic: '', bpDiastolic: '',
  respiratoryRate: '', oxygenSaturation: '', weightKg: '', heightCm: '',
}

const VITAL_FIELDS = [
  { name: 'temperature', label: 'Temp (°C)', step: '0.1', min: 30, max: 45 },
  { name: 'pulse', label: 'Pulse (bpm)', step: '1', min: 20, max: 250 },
  { name: 'bpSystolic', label: 'BP systolic', step: '1', min: 50, max: 300 },
  { name: 'bpDiastolic', label: 'BP diastolic', step: '1', min: 30, max: 200 },
  { name: 'respiratoryRate', label: 'Resp. rate', step: '1', min: 5, max: 80 },
  { name: 'oxygenSaturation', label: 'SpO2 (%)', step: '1', min: 50, max: 100 },
  { name: 'weightKg', label: 'Weight (kg)', step: '0.01', min: 0.5, max: 400 },
  { name: 'heightCm', label: 'Height (cm)', step: '0.1', min: 20, max: 250 },
]

const toNum = (v) => (v === '' ? null : Number(v))
const dash = (v) => (v === null || v === undefined ? '-' : v)

export default function EncounterDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [e, setE] = useState(null)
  const [form, setForm] = useState({ chiefComplaint: '', diagnosis: '', notes: '' })
  const [vitals, setVitals] = useState(EMPTY_VITALS)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.get(`/encounters/${id}`)
      .then(({ data }) => {
        setE(data)
        setForm({
          chiefComplaint: data.chiefComplaint || '',
          diagnosis: data.diagnosis || '',
          notes: data.notes || '',
        })
      })
      .catch((err) => {
        toast.error(getErrorMessage(err, 'Consultation not found'))
        navigate('/encounters', { replace: true })
      })
  }, [id])

  if (!e) return <p className="text-slate-500">Loading...</p>

  const isOpen = e.status === 'OPEN'
  const isAssignedDoctor = user.role === 'DOCTOR' && e.doctorId === user.id
  const canEditNotes = isOpen && isAssignedDoctor
  const canRecordVitals = isOpen && (user.role === 'NURSE' || isAssignedDoctor)

  const handleForm = (ev) => setForm({ ...form, [ev.target.name]: ev.target.value })
  const handleVitals = (ev) => setVitals({ ...vitals, [ev.target.name]: ev.target.value })

  const saveDraft = async () => {
    setBusy(true)
    try {
      const { data } = await api.put(`/encounters/${id}`, form)
      setE(data)
      toast.success('Draft saved')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const complete = async () => {
    if (!form.chiefComplaint.trim() || !form.diagnosis.trim()) {
      toast.error('Chief complaint and diagnosis are required')
      return
    }
    if (!window.confirm('Complete this consultation? It will be locked and can no longer be edited.')) return
    setBusy(true)
    try {
      const { data } = await api.post(`/encounters/${id}/complete`, form)
      setE(data)
      toast.success('Consultation completed')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const submitVitals = async (ev) => {
    ev.preventDefault()
    const payload = Object.fromEntries(Object.entries(vitals).map(([k, v]) => [k, toNum(v)]))
    if (Object.values(payload).every((v) => v === null)) {
      toast.error('Enter at least one measurement')
      return
    }
    setBusy(true)
    try {
      const { data } = await api.post(`/encounters/${id}/vitals`, payload)
      // Update only the vitals so unsaved clinical notes are not overwritten
      setE((prev) => ({ ...prev, vitals: data.vitals }))
      setVitals(EMPTY_VITALS)
      toast.success('Vitals recorded')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Link to="/encounters" className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft size={16} /> Back to consultations
      </Link>

      {/* Header */}
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link to={`/patients/${e.patientId}`} className="text-2xl font-semibold text-slate-800 hover:underline">
              {e.patientName}
            </Link>
            <p className="mt-1 text-sm text-slate-500">
              <span className="font-mono">{e.patientMrn}</span> · {e.patientAge} yrs ·{' '}
              {e.patientGender === 'MALE' ? 'Male' : 'Female'}
              {e.patientBloodType && <> · Blood type {e.patientBloodType}</>}
            </p>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${ENCOUNTER_STATUS[e.status].cls}`}>
            {ENCOUNTER_STATUS[e.status].label}
          </span>
        </div>
        <p className="mt-3 text-sm text-slate-600">
          Doctor: <span className="font-medium text-slate-800">{e.doctorName}</span> · Visit:{' '}
          {dateOf(e.visitDate)} {timeOf(e.visitDate)}
          {e.completedAt && <> · Completed: {dateOf(e.completedAt)} {timeOf(e.completedAt)}</>}
          {!e.appointmentId && <> · Walk-in</>}
        </p>
      </div>

      {/* Vital signs */}
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-800">Vital signs</h2>

        {e.vitals.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No measurements recorded yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Time</th>
                  <th className="py-2 pr-4">Temp</th>
                  <th className="py-2 pr-4">Pulse</th>
                  <th className="py-2 pr-4">BP</th>
                  <th className="py-2 pr-4">Resp</th>
                  <th className="py-2 pr-4">SpO2</th>
                  <th className="py-2 pr-4">Weight</th>
                  <th className="py-2 pr-4">Height</th>
                  <th className="py-2 pr-4">BMI</th>
                  <th className="py-2">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {e.vitals.map((v) => (
                  <tr key={v.id}>
                    <td className="whitespace-nowrap py-2 pr-4">{timeOf(v.recordedAt)}</td>
                    <td className="py-2 pr-4">{dash(v.temperature)}</td>
                    <td className="py-2 pr-4">{dash(v.pulse)}</td>
                    <td className="py-2 pr-4">{v.bpSystolic ? `${v.bpSystolic}/${v.bpDiastolic}` : '-'}</td>
                    <td className="py-2 pr-4">{dash(v.respiratoryRate)}</td>
                    <td className="py-2 pr-4">{dash(v.oxygenSaturation)}</td>
                    <td className="py-2 pr-4">{dash(v.weightKg)}</td>
                    <td className="py-2 pr-4">{dash(v.heightCm)}</td>
                    <td className="py-2 pr-4">{dash(v.bmi)}</td>
                    <td className="whitespace-nowrap py-2 text-slate-500">{v.recordedByName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {canRecordVitals && (
          <form onSubmit={submitVitals} className="mt-5 border-t border-slate-100 pt-4">
            <p className="mb-3 text-sm font-medium text-slate-700">Record new measurements</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {VITAL_FIELDS.map((f) => (
                <div key={f.name}>
                  <label className="mb-1 block text-xs font-medium text-slate-600">{f.label}</label>
                  <input type="number" name={f.name} value={vitals[f.name]} onChange={handleVitals}
                    step={f.step} min={f.min} max={f.max} className={inputClass} />
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <button type="submit" disabled={busy} className={btnPrimary}>
                <Plus size={16} /> Add reading
              </button>
            </div>
          </form>
        )}
      </div>
      <LabOrderPanel encounterId={e.id} canOrder={canEditNotes} />
      <PrescriptionPanel encounterId={e.id} canPrescribe={canEditNotes} />

      {/* Clinical notes */}
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-800">Clinical notes</h2>

        {isOpen && !isAssignedDoctor && (
          <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Only the assigned doctor can edit the clinical notes.
          </p>
        )}

        <div className="mt-4 space-y-4">
          <div>
            <label className={labelClass}>Chief complaint *</label>
            {canEditNotes ? (
              <textarea name="chiefComplaint" value={form.chiefComplaint} onChange={handleForm}
                rows={2} maxLength={500} className={inputClass} />
            ) : (
              <p className="whitespace-pre-wrap text-sm text-slate-800">{e.chiefComplaint || '-'}</p>
            )}
          </div>
          <div>
            <label className={labelClass}>Diagnosis *</label>
            {canEditNotes ? (
              <input name="diagnosis" value={form.diagnosis} onChange={handleForm}
                maxLength={500} className={inputClass} />
            ) : (
              <p className="whitespace-pre-wrap text-sm text-slate-800">{e.diagnosis || '-'}</p>
            )}
          </div>
          <div>
            <label className={labelClass}>Examination findings and plan</label>
            {canEditNotes ? (
              <textarea name="notes" value={form.notes} onChange={handleForm}
                rows={6} maxLength={4000} className={inputClass} />
            ) : (
              <p className="whitespace-pre-wrap text-sm text-slate-800">{e.notes || '-'}</p>
            )}
          </div>
        </div>

        {canEditNotes && (
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button onClick={saveDraft} disabled={busy}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">
              <Save size={16} /> Save draft
            </button>
            <button onClick={complete} disabled={busy} className={btnPrimary}>
              <CheckCheck size={16} /> Complete consultation
            </button>
          </div>
        )}

        {!isOpen && (
          <p className="mt-4 text-xs text-slate-500">
            This consultation is completed and locked.
          </p>
        )}
      </div>
    </div>
  )
}