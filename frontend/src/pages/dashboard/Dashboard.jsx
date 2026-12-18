import { Building2, Users, Stethoscope, CalendarDays, ClipboardList, FlaskConical, Pill } from 'lucide-react'
import {
  APPOINTMENT_VIEW_ROLES, CLINICAL_VIEW_ROLES, LAB_VIEW_ROLES, PATIENT_VIEW_ROLES,
  PHARMACY_VIEW_ROLES, ROLE_LABELS,
} from '../../utils/roles'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function Dashboard() {
  const { user } = useAuth()
  const isSuper = user.role === 'SUPER_ADMIN'
  const isAdmin = isSuper || user.role === 'INSTITUTION_ADMIN'

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-800">Welcome, {user.fullName}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {ROLE_LABELS[user.role]} · {user.institutionName || 'Platform Administration'}
        </p>
      </div>

            <div className="grid gap-4 sm:grid-cols-2">
        {PATIENT_VIEW_ROLES.includes(user.role) && (
          <Link to="/patients" className="rounded-2xl bg-white p-6 shadow-sm transition hover:shadow">
            <Stethoscope className="text-blue-600" />
            <p className="mt-3 font-medium text-slate-800">Patients</p>
            <p className="text-sm text-slate-500">Search, register and view patient records.</p>
          </Link>
        )}
        {APPOINTMENT_VIEW_ROLES.includes(user.role) && (
          <Link to="/appointments" className="rounded-2xl bg-white p-6 shadow-sm transition hover:shadow">
            <CalendarDays className="text-blue-600" />
            <p className="mt-3 font-medium text-slate-800">Appointments</p>
            <p className="text-sm text-slate-500">
              {user.role === 'DOCTOR' ? 'See your schedule for the day.' : 'Book and manage appointments.'}
            </p>
          </Link>
        )}
               {CLINICAL_VIEW_ROLES.includes(user.role) && (
          <Link to="/encounters" className="rounded-2xl bg-white p-6 shadow-sm transition hover:shadow">
            <ClipboardList className="text-blue-600" />
            <p className="mt-3 font-medium text-slate-800">Consultations</p>
            <p className="text-sm text-slate-500">Vitals, diagnosis and clinical notes.</p>
          </Link>
        )}
                {LAB_VIEW_ROLES.includes(user.role) && (
          <Link to="/lab" className="rounded-2xl bg-white p-6 shadow-sm transition hover:shadow">
            <FlaskConical className="text-blue-600" />
            <p className="mt-3 font-medium text-slate-800">Laboratory</p>
            <p className="text-sm text-slate-500">
              {user.role === 'LAB_TECHNICIAN' ? 'Work list, samples and results.' : 'Lab orders and results.'}
            </p>
          </Link>
        )}
                {PHARMACY_VIEW_ROLES.includes(user.role) && (
                  <Link to="/pharmacy" className="rounded-2xl bg-white p-6 shadow-sm transition hover:shadow">
                    <Pill className="text-blue-600" />
                    <p className="mt-3 font-medium text-slate-800">Pharmacy</p>
                    <p className="text-sm text-slate-500">
                      {user.role === 'PHARMACIST' ? 'Prescriptions to dispense and stock.' : 'Prescriptions and dispensing status.'}
                    </p>
                  </Link>
                )}
      </div>

      {isAdmin && (
        <div className="grid gap-4 sm:grid-cols-2">
          {isSuper && (
            <Link to="/institutions" className="rounded-2xl bg-white p-6 shadow-sm transition hover:shadow">
              <Building2 className="text-blue-600" />
              <p className="mt-3 font-medium text-slate-800">Institutions</p>
              <p className="text-sm text-slate-500">Register and manage healthcare institutions.</p>
            </Link>
          )}
          <Link to="/users" className="rounded-2xl bg-white p-6 shadow-sm transition hover:shadow">
            <Users className="text-blue-600" />
            <p className="mt-3 font-medium text-slate-800">Users</p>
            <p className="text-sm text-slate-500">
              {isSuper ? 'Create Institution Admin accounts.' : 'Manage your institution staff accounts.'}
            </p>
          </Link>
        </div>
      )}
    </div>
  )
}