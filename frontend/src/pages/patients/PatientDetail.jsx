import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, CalendarPlus, Pencil, Stethoscope } from 'lucide-react'
import api from '../../api/axiosClient'
import { useAuth } from '../../context/AuthContext'
import { getErrorMessage } from '../../utils/errors'
import {
  APPOINTMENT_MANAGE_ROLES, APPOINTMENT_VIEW_ROLES, CLINICAL_VIEW_ROLES, LAB_VIEW_ROLES,
  PATIENT_EDIT_ROLES, PHARMACY_VIEW_ROLES,
} from '../../utils/roles'
import { STATUS } from '../../utils/appointments'
import { ENCOUNTER_STATUS } from '../../utils/clinical'
import { dateOf, timeOf } from '../../utils/dates'
import { btnPrimary, btnGhost } from '../../utils/styles'
import { FLAG, formatResult } from '../../utils/lab'
import { RX_STATUS } from '../../utils/pharmacy'

function Field({ label, value }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm text-slate-800">{value || '-'}</p>
    </div>
  )
}

export default function PatientDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [p, setP] = useState(null)
  const [appointments, setAppointments] = useState([])
  const [encounters, setEncounters] = useState([])
  const [labs, setLabs] = useState([])
  const [prescriptions, setPrescriptions] = useState([])

  const canSeeAppointments = APPOINTMENT_VIEW_ROLES.includes(user.role)
  const canSeeClinical = CLINICAL_VIEW_ROLES.includes(user.role)

  useEffect(() => {
    api.get(`/patients/${id}`)
      .then(({ data }) => setP(data))
      .catch((err) => {
        toast.error(getErrorMessage(err, 'Patient not found'))
        navigate('/patients', { replace: true })
      })

    if (canSeeAppointments) {
      api.get('/appointments', { params: { patientId: id, order: 'desc', size: 5 } })
        .then(({ data }) => setAppointments(data.content))
        .catch(() => {})
    }
    if (LAB_VIEW_ROLES.includes(user.role)) {
      api.get('/lab/orders', { params: { patientId: id, status: 'COMPLETED', size: 5 } })
        .then(({ data }) => setLabs(data.content))
        .catch(() => {})
    }
    if (PHARMACY_VIEW_ROLES.includes(user.role)) {
      api.get('/prescriptions', { params: { patientId: id, size: 5 } })
        .then(({ data }) => setPrescriptions(data.content))
        .catch(() => {})
    }

    if (canSeeClinical) {
      api.get('/encounters', { params: { patientId: id, size: 5 } })
        .then(({ data }) => setEncounters(data.content))
        .catch(() => {})
    }
  }, [id])

  const startWalkIn = async () => {
    try {
      const { data } = await api.post('/encounters', { patientId: Number(id) })
      navigate(`/encounters/${data.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  if (!p) return <p className="text-slate-500">Loading...</p>

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link to="/patients" className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft size={16} /> Back to patients
      </Link>

      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-slate-800">{p.fullName}</h1>
            <p className="mt-1 font-mono text-sm text-slate-500">{p.mrn}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              p.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
              {p.active ? 'Active' : 'Inactive'}
            </span>
            {user.role === 'DOCTOR' && p.active && (
              <button onClick={startWalkIn} className={btnGhost}>
                <Stethoscope size={16} /> Start consultation
              </button>
            )}
            {APPOINTMENT_MANAGE_ROLES.includes(user.role) && p.active && (
              <Link to={`/appointments?bookFor=${p.id}`} className={btnGhost}>
                <CalendarPlus size={16} /> Book appointment
              </Link>
            )}
            {PATIENT_EDIT_ROLES.includes(user.role) && (
              <Link to={`/patients/${p.id}/edit`} className={btnPrimary}><Pencil size={16} /> Edit</Link>
            )}
          </div>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-3">
          <Field label="Gender" value={p.gender === 'MALE' ? 'Male' : 'Female'} />
          <Field label="Date of birth" value={`${p.dateOfBirth} (${p.age} yrs)`} />
          <Field label="Blood type" value={p.bloodType} />
          <Field label="Phone" value={p.phone} />
          <Field label="Address" value={p.address} />
          <Field label="Emergency contact" value={p.emergencyContact} />
        </div>
      </div>

      {canSeeAppointments && (
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-800">Recent appointments</h2>
          {appointments.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No appointments yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {appointments.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-slate-800">
                    {dateOf(a.scheduledAt)} {timeOf(a.scheduledAt)}
                    <span className="ml-2 text-slate-500">with {a.doctorName}</span>
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[a.status].cls}`}>
                    {STATUS[a.status].label}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {canSeeClinical && (
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-800">Clinical history</h2>
          {encounters.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No consultations yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {encounters.map((e) => (
                <li key={e.id} className="py-3">
                  <Link to={`/encounters/${e.id}`} className="flex flex-wrap items-center justify-between gap-2 hover:opacity-80">
                    <span>
                      <span className="font-medium text-slate-800">{dateOf(e.visitDate)}</span>
                      <span className="ml-2 text-slate-500">{e.doctorName}</span>
                      <span className="mt-0.5 block text-slate-600">
                        {e.diagnosis || e.chiefComplaint || 'In progress'}
                      </span>
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ENCOUNTER_STATUS[e.status].cls}`}>
                      {ENCOUNTER_STATUS[e.status].label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      
      {LAB_VIEW_ROLES.includes(user.role) && (
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-800">Recent lab results</h2>
          {labs.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No lab results yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {labs.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-slate-800">
                    {l.testName}
                    <span className="ml-2 text-xs text-slate-500">{dateOf(l.result.resultedAt)}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-medium">{formatResult(l.result)}</span>
                    {l.result.flag && (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${FLAG[l.result.flag].cls}`}>
                        {FLAG[l.result.flag].label}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {PHARMACY_VIEW_ROLES.includes(user.role) && (
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-800">Recent prescriptions</h2>
          {prescriptions.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No prescriptions yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {prescriptions.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-slate-800">
                    <span className="text-xs text-slate-500">{dateOf(r.prescribedAt)}</span>
                    <span className="ml-2">{r.items.map((i) => i.medicationName).join(', ')}</span>
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${RX_STATUS[r.status].cls}`}>
                    {RX_STATUS[r.status].label}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}