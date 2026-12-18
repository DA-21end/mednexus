
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'

import {
  Ban, CalendarPlus, CheckCheck, ChevronLeft, ChevronRight, Pencil,
  Stethoscope, UserCheck, UserX,
} from 'lucide-react'

import api from '../../api/axiosClient'
import { useAuth } from '../../context/AuthContext'
import Modal from '../../components/Modal'
import AppointmentModal from './AppointmentModal'
import { getErrorMessage } from '../../utils/errors'
import { APPOINTMENT_MANAGE_ROLES } from '../../utils/roles'
import { STATUS } from '../../utils/appointments'
import { addDays, dateOf, nowInput, timeOf, todayStr } from '../../utils/dates'
import { inputClass, btnPrimary, btnGhost } from '../../utils/styles'

const PAGE_SIZE = 15

export default function Appointments() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const canManage = APPOINTMENT_MANAGE_ROLES.includes(user.role)
  const isDoctor = user.role === 'DOCTOR'

  const canComplete = user.role === 'INSTITUTION_ADMIN'
  const canConsult = user.role === 'DOCTOR' || user.role === 'NURSE'
  const navigate = useNavigate()

  const [date, setDate] = useState(todayStr())
  const [allDates, setAllDates] = useState(false)
  const [doctorFilter, setDoctorFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(0)

  const [data, setData] = useState({
    content: [],
    totalElements: 0,
    totalPages: 0
  })

  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)

  const [modal, setModal] = useState({ open: false, editing: null })
  const [initialPatient, setInitialPatient] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelReason, setCancelReason] = useState('')
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)

    try {
      const { data } = await api.get('/appointments', {
        params: {
          from: allDates ? undefined : date,
          to: allDates ? undefined : date,
          doctorId: doctorFilter || undefined,
          status: statusFilter || undefined,
          page,
          size: PAGE_SIZE,
        },
      })

      setData(data)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load appointments'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [date, allDates, doctorFilter, statusFilter, page])

  useEffect(() => {
    api.get('/appointments/doctors')
      .then((res) => setDoctors(res.data))
      .catch(() => {})
  }, [])

  // Opened from the patient page: /appointments?bookFor=<patientId>
  useEffect(() => {
    const id = searchParams.get('bookFor')

    if (!id || !canManage) return

    api.get(`/patients/${id}`)
      .then(({ data }) => {
        setInitialPatient({
          id: data.id,
          fullName: data.fullName,
          mrn: data.mrn
        })

        setModal({ open: true, editing: null })
      })
      .catch(() => {})

    setSearchParams({}, { replace: true })
  }, [])

  const changeDate = (d) => {
    setDate(d)
    setPage(0)
  }

  const changeStatus = async (a, status, reason) => {
    setSaving(true)

    try {
      await api.patch(`/appointments/${a.id}/status`, {
        status,
        cancelReason: reason
      })

      toast.success(`Appointment: ${STATUS[status].label}`)

      setCancelTarget(null)
      setCancelReason('')
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  // Start a consultation from a checked-in appointment
  const startConsultation = async (a) => {
    try {
      const { data } = await api.post('/encounters', {
        patientId: a.patientId,
        appointmentId: a.id
      })

      navigate(`/encounters/${data.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const confirmThen = (message, fn) => {
    if (window.confirm(message)) fn()
  }

  const today = todayStr()
  const now = nowInput()

  return (
    <div className="space-y-4">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-800">
          Appointments
        </h1>

        {canManage && (
          <button
            className={btnPrimary}
            onClick={() => {
              setInitialPatient(null)
              setModal({ open: true, editing: null })
            }}
          >
            <CalendarPlus size={16} />
            Book appointment
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">

        <div className="flex items-center gap-1">
          <button
            className={btnGhost}
            disabled={allDates}
            onClick={() => changeDate(addDays(date, -1))}
          >
            <ChevronLeft size={16} />
          </button>

          <input
            type="date"
            value={date}
            disabled={allDates}
            onChange={(e) => e.target.value && changeDate(e.target.value)}
            className={`${inputClass} w-44`}
          />

          <button
            className={btnGhost}
            disabled={allDates}
            onClick={() => changeDate(addDays(date, 1))}
          >
            <ChevronRight size={16} />
          </button>

          <button
            className={btnGhost}
            disabled={allDates}
            onClick={() => changeDate(today)}
          >
            Today
          </button>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={allDates}
            onChange={(e) => {
              setAllDates(e.target.checked)
              setPage(0)
            }}
          />
          All dates
        </label>

        {!isDoctor && (
          <select
            value={doctorFilter}
            onChange={(e) => {
              setDoctorFilter(e.target.value)
              setPage(0)
            }}
            className={`${inputClass} max-w-[14rem]`}
          >
            <option value="">All doctors</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.fullName}
              </option>
            ))}
          </select>
        )}

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            setPage(0)
          }}
          className={`${inputClass} max-w-[12rem]`}
        >
          <option value="">All statuses</option>
          {Object.entries(STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </div>

      {/* Appointments Table */}
      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="min-w-full text-sm">

          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Patient</th>
              <th className="px-4 py-3">Doctor</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">

            {loading && (
              <tr>
                <td colSpan="6" className="px-4 py-6 text-center text-slate-500">
                  Loading...
                </td>
              </tr>
            )}

            {!loading && data.content.length === 0 && (
              <tr>
                <td colSpan="6" className="px-4 py-6 text-center text-slate-500">
                  No appointments found
                </td>
              </tr>
            )}

            {!loading && data.content.map((a) => {
              const isToday = dateOf(a.scheduledAt) === today
              const started = a.scheduledAt.slice(0, 16) <= now

              return (
                <tr key={a.id} className="hover:bg-slate-50">

                  <td className="whitespace-nowrap px-4 py-3">
                    {allDates && (
                      <span className="mr-2 text-xs text-slate-500">
                        {dateOf(a.scheduledAt)}
                      </span>
                    )}

                    <span className="font-medium text-slate-800">
                      {timeOf(a.scheduledAt)} - {timeOf(a.endAt)}
                    </span>
                  </td>

                  <td className="px-4 py-3">
                    <Link
                      to={`/patients/${a.patientId}`}
                      className="font-medium text-blue-700 hover:underline"
                    >
                      {a.patientName}
                    </Link>

                    <span className="ml-2 font-mono text-xs text-slate-500">
                      {a.patientMrn}
                    </span>
                  </td>

                  <td className="px-4 py-3">
                    {a.doctorName}
                  </td>

                  <td
                    className="max-w-[14rem] truncate px-4 py-3 text-slate-600"
                    title={a.reason || ''}
                  >
                    {a.reason || '-'}
                  </td>

                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[a.status].cls}`}>
                      {STATUS[a.status].label}
                    </span>
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">

                      {canManage && a.status === 'SCHEDULED' && (
                        <>
                          {isToday && (
                            <button
                              title="Check in"
                              className="rounded p-2 text-slate-600 hover:bg-slate-100"
                              onClick={() => changeStatus(a, 'CHECKED_IN')}
                            >
                              <UserCheck size={16} />
                            </button>
                          )}

                          <button
                            title="Edit"
                            className="rounded p-2 text-slate-600 hover:bg-slate-100"
                            onClick={() => {
                              setInitialPatient(null)
                              setModal({ open: true, editing: a })
                            }}
                          >
                            <Pencil size={16} />
                          </button>

                          {started && (
                            <button
                              title="Mark no-show"
                              className="rounded p-2 text-slate-600 hover:bg-slate-100"
                              onClick={() =>
                                confirmThen(
                                  `Mark ${a.patientName} as no-show?`,
                                  () => changeStatus(a, 'NO_SHOW')
                                )
                              }
                            >
                              <UserX size={16} />
                            </button>
                          )}
                        </>
                      )}

                      {/* Open consultation for Doctor / Nurse */}
                      {canConsult && a.status === 'CHECKED_IN' && (
                        <button
                          title="Open consultation"
                          className="rounded p-2 text-blue-700 hover:bg-blue-50"
                          onClick={() => startConsultation(a)}
                        >
                          <Stethoscope size={16} />
                        </button>
                      )}

                      {/* Manual completion for Institution Admin */}
                      {canComplete && a.status === 'CHECKED_IN' && (
                        <button
                          title="Mark completed"
                          className="rounded p-2 text-slate-600 hover:bg-slate-100"
                          onClick={() =>
                            confirmThen(
                              `Mark the appointment of ${a.patientName} as completed?`,
                              () => changeStatus(a, 'COMPLETED')
                            )
                          }
                        >
                          <CheckCheck size={16} />
                        </button>
                      )}

                      {canManage &&
                        (a.status === 'SCHEDULED' || a.status === 'CHECKED_IN') && (
                          <button
                            title="Cancel appointment"
                            className="rounded p-2 text-red-600 hover:bg-red-50"
                            onClick={() => {
                              setCancelTarget(a)
                              setCancelReason('')
                            }}
                          >
                            <Ban size={16} />
                          </button>
                        )}

                    </div>
                  </td>
                </tr>
              )
            })}

          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-sm text-slate-600">

        <span>
          {data.totalElements} appointment{data.totalElements === 1 ? '' : 's'}
        </span>

        <div className="flex items-center gap-2">

          <button
            className={btnGhost}
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft size={16} />
            Prev
          </button>

          <span>
            Page {data.totalPages === 0 ? 0 : page + 1} of {data.totalPages}
          </span>

          <button
            className={btnGhost}
            disabled={page + 1 >= data.totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next
            <ChevronRight size={16} />
          </button>

        </div>
      </div>

      {/* Appointment Modal */}
      <AppointmentModal
        open={modal.open}
        editing={modal.editing}
        initialPatient={initialPatient}
        doctors={doctors}
        onClose={() => setModal({ open: false, editing: null })}
        onSaved={load}
      />

      {/* Cancel Appointment Modal */}
      <Modal
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        title="Cancel appointment"
      >
        <p className="text-sm text-slate-600">
          Cancel the appointment of{' '}
          <span className="font-medium">
            {cancelTarget?.patientName}
          </span>{' '}
          at{' '}
          {cancelTarget &&
            `${dateOf(cancelTarget.scheduledAt)} ${timeOf(cancelTarget.scheduledAt)}`}?
        </p>

        <textarea
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          maxLength={200}
          rows={3}
          placeholder="Reason (optional)"
          className={`${inputClass} mt-3`}
        />

        <div className="mt-4 flex justify-end gap-2">

          <button
            className={btnGhost}
            onClick={() => setCancelTarget(null)}
          >
            Keep appointment
          </button>

          <button
            disabled={saving}
            onClick={() =>
              changeStatus(cancelTarget, 'CANCELLED', cancelReason)
            }
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
          >
            {saving ? 'Cancelling...' : 'Cancel appointment'}
          </button>

        </div>
      </Modal>

    </div>
  )
}
