import {
  LayoutDashboard, Building2, Users, HeartPulse, Stethoscope, CalendarDays,
  ClipboardList, FlaskConical, ListChecks, Pill, Package, Tablets,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  PATIENT_VIEW_ROLES, APPOINTMENT_VIEW_ROLES, CLINICAL_VIEW_ROLES, LAB_VIEW_ROLES, LAB_MANAGE_ROLES,
  PHARMACY_VIEW_ROLES, PHARMACY_STOCK_ROLES,
} from '../utils/roles'

const MENU = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: null },
  { to: '/patients', label: 'Patients', icon: Stethoscope, roles: PATIENT_VIEW_ROLES },
  { to: '/appointments', label: 'Appointments', icon: CalendarDays, roles: APPOINTMENT_VIEW_ROLES },
  { to: '/encounters', label: 'Consultations', icon: ClipboardList, roles: CLINICAL_VIEW_ROLES },
  { to: '/lab', label: 'Laboratory', icon: FlaskConical, roles: LAB_VIEW_ROLES },
  { to: '/lab/tests', label: 'Lab tests', icon: ListChecks, roles: LAB_MANAGE_ROLES },
  { to: '/pharmacy', label: 'Pharmacy', icon: Pill, roles: PHARMACY_VIEW_ROLES },
  { to: '/pharmacy/stock', label: 'Stock', icon: Package, roles: PHARMACY_STOCK_ROLES },
  { to: '/pharmacy/medications', label: 'Medicines', icon: Tablets, roles: PHARMACY_STOCK_ROLES },
  { to: '/institutions', label: 'Institutions', icon: Building2, roles: ['SUPER_ADMIN'] },
  { to: '/users', label: 'Users', icon: Users, roles: ['SUPER_ADMIN', 'INSTITUTION_ADMIN'] },
]

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth()

  // Filter menu items according to user roles
  const items = MENU.filter(
    (item) => !item.roles || item.roles.includes(user.role)
  )

  return (
    <>
      {/* Mobile sidebar overlay */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 bg-slate-900 text-slate-100 transition-transform
          lg:static lg:translate-x-0
          ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* Logo / Brand */}
        <div className="flex h-16 items-center gap-2 px-6 text-lg font-semibold">
          <HeartPulse className="text-blue-400" size={22} />
          MedNexus
        </div>

        {/* Navigation menu */}
        <nav className="mt-2 space-y-1 px-3">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/lab' || to === '/pharmacy'}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  )
}
