import { useEffect, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, Save } from 'lucide-react'
import api from '../../api/axiosClient'
import { getErrorMessage } from '../../utils/errors'
import { inputClass, labelClass, btnPrimary, btnGhost } from '../../utils/styles'

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const today = new Date().toISOString().slice(0, 10)

const EMPTY = {
  firstName: '', lastName: '', gender: '', dateOfBirth: '',
  phone: '', bloodType: '', address: '', emergencyContact: '',
}

export default function PatientForm() {
  const { id } = useParams()
  const isEdit = !!id
  const navigate = useNavigate()

  const [form, setForm] = useState(EMPTY)
  const [mrn, setMrn] = useState(null)
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!isEdit) return
    api.get(`/patients/${id}`)
      .then(({ data }) => {
        setMrn(data.mrn)
        setForm({
          firstName: data.firstName, lastName: data.lastName, gender: data.gender,
          dateOfBirth: data.dateOfBirth, phone: data.phone, bloodType: data.bloodType || '',
          address: data.address || '', emergencyContact: data.emergencyContact || '',
        })
      })
      .catch((err) => {
        toast.error(getErrorMessage(err, 'Patient not found'))
        navigate('/patients', { replace: true })
      })
      .finally(() => setLoading(false))
  }, [id])

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const { data } = isEdit
        ? await api.put(`/patients/${id}`, form)
        : await api.post('/patients', form)
      toast.success(isEdit ? 'Patient updated' : `Patient registered (${data.mrn})`)
      navigate(`/patients/${data.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="text-slate-500">Loading...</p>

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link to="/patients" className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft size={16} /> Back to patients
      </Link>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold text-slate-800">
            {isEdit ? 'Edit patient' : 'Register new patient'}
          </h1>
          <span className="rounded-full border border-blue-300 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
            {isEdit ? `MRN: ${mrn}` : 'MRN: generated on save'}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>First name *</label>
            <input name="firstName" value={form.firstName} onChange={handleChange} className={inputClass} required />
          </div>
          <div>
            <label className={labelClass}>Last name *</label>
            <input name="lastName" value={form.lastName} onChange={handleChange} className={inputClass} required />
          </div>
          <div>
            <label className={labelClass}>Gender *</label>
            <select name="gender" value={form.gender} onChange={handleChange} className={inputClass} required>
              <option value="">Select gender</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Date of birth *</label>
            <input name="dateOfBirth" type="date" max={today} value={form.dateOfBirth}
              onChange={handleChange} className={inputClass} required />
          </div>
          <div>
            <label className={labelClass}>Phone number *</label>
            <input name="phone" value={form.phone} onChange={handleChange} className={inputClass}
              placeholder="+251 9XX XXX XXX" required />
          </div>
          <div>
            <label className={labelClass}>Blood type</label>
            <select name="bloodType" value={form.bloodType} onChange={handleChange} className={inputClass}>
              <option value="">Unknown</option>
              {BLOOD_TYPES.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass}>Address</label>
            <input name="address" value={form.address} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Emergency contact</label>
            <input name="emergencyContact" value={form.emergencyContact} onChange={handleChange}
              className={inputClass} placeholder="Name and phone" />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-slate-500">* required field</span>
          <div className="flex gap-2">
            <button type="button" className={btnGhost} onClick={() => navigate(-1)}>Cancel</button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              <Save size={16} /> {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Save patient'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}