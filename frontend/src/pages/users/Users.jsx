import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus, Pencil, KeyRound, Power, Search } from 'lucide-react'
import api from '../../api/axiosClient'
import { useAuth } from '../../context/AuthContext'
import Modal from '../../components/Modal'
import { getErrorMessage } from '../../utils/errors'
import { ROLE_LABELS, STAFF_ROLES } from '../../utils/roles'
import { inputClass, labelClass, btnPrimary, btnGhost } from '../../utils/styles'

export default function Users() {
  const { user: me } = useAuth()
  const isSuper = me.role === 'SUPER_ADMIN'
  const assignableRoles = isSuper ? ['INSTITUTION_ADMIN'] : STAFF_ROLES

  const emptyForm = {
    username: '', fullName: '', email: '', password: '',
    role: assignableRoles[0], institutionId: '',
  }

  const [users, setUsers] = useState([])
  const [institutions, setInstitutions] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterInstitution, setFilterInstitution] = useState('')
  const [modal, setModal] = useState({ open: false, editing: null })
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [pwdUser, setPwdUser] = useState(null)
  const [newPassword, setNewPassword] = useState('')

  const load = async () => {
    try {
      const params = isSuper && filterInstitution ? { institutionId: filterInstitution } : {}
      const { data } = await api.get('/users', { params })
      setUsers(data)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load users'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [filterInstitution])

  useEffect(() => {
    if (!isSuper) return
    api.get('/institutions').then((res) => setInstitutions(res.data)).catch(() => {})
  }, [isSuper])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return q ? users.filter((u) => [u.fullName, u.username, u.email].some((v) => v?.toLowerCase().includes(q))) : users
  }, [users, search])

  const openCreate = () => { setForm(emptyForm); setModal({ open: true, editing: null }) }
  const openEdit = (u) => {
    setForm({ ...emptyForm, fullName: u.fullName, email: u.email || '', role: u.role, username: u.username })
    setModal({ open: true, editing: u })
  }
  const close = () => setModal({ open: false, editing: null })
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (modal.editing) {
        await api.put(`/users/${modal.editing.id}`, {
          fullName: form.fullName, email: form.email, role: form.role,
        })
        toast.success('User updated')
      } else {
        if (isSuper && !form.institutionId) {
          toast.error('Please select an institution')
          setSaving(false)
          return
        }
        await api.post('/users', {
          ...form,
          institutionId: isSuper ? Number(form.institutionId) : null,
        })
        toast.success('User created')
      }
      close()
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (u) => {
    if (!window.confirm(`${u.active ? 'Deactivate' : 'Activate'} ${u.fullName}?`)) return
    try {
      await api.patch(`/users/${u.id}/active`, null, { params: { value: !u.active } })
      toast.success(u.active ? 'User deactivated' : 'User activated')
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.patch(`/users/${pwdUser.id}/password`, { newPassword })
      toast.success('Password reset')
      setPwdUser(null)
      setNewPassword('')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-800">Users</h1>
        <button onClick={openCreate} className={btnPrimary}>
          <Plus size={16} /> {isSuper ? 'New institution admin' : 'New staff member'}
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative w-full max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, username, email..." className={`${inputClass} pl-9`} />
        </div>
        {isSuper && (
          <select value={filterInstitution} onChange={(e) => setFilterInstitution(e.target.value)}
            className={`${inputClass} max-w-xs`}>
            <option value="">All institutions</option>
            {institutions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-4 py-3">Full name</th>
              <th className="px-4 py-3">Username</th>
              <th className="px-4 py-3">Role</th>
              {isSuper && <th className="px-4 py-3">Institution</th>}
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && <tr><td colSpan="6" className="px-4 py-6 text-center text-slate-500">Loading...</td></tr>}
            {!loading && filtered.length === 0 && (
              <tr><td colSpan="6" className="px-4 py-6 text-center text-slate-500">No users found</td></tr>
            )}
            {filtered.map((u) => {
              const manageable = isSuper ? u.role === 'INSTITUTION_ADMIN' : STAFF_ROLES.includes(u.role)
              return (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">{u.fullName}</td>
                  <td className="px-4 py-3">{u.username}</td>
                  <td className="px-4 py-3">{ROLE_LABELS[u.role] || u.role}</td>
                  {isSuper && <td className="px-4 py-3">{u.institutionName || '-'}</td>}
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      u.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {u.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {manageable && (
                      <div className="flex justify-end gap-1">
                        <button onClick={() => openEdit(u)} title="Edit" className="rounded p-2 text-slate-600 hover:bg-slate-100">
                          <Pencil size={16} />
                        </button>
                        <button onClick={() => { setPwdUser(u); setNewPassword('') }} title="Reset password"
                          className="rounded p-2 text-slate-600 hover:bg-slate-100">
                          <KeyRound size={16} />
                        </button>
                        <button onClick={() => toggleActive(u)} title={u.active ? 'Deactivate' : 'Activate'}
                          className="rounded p-2 text-slate-600 hover:bg-slate-100">
                          <Power size={16} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Create / edit */}
      <Modal open={modal.open} onClose={close} title={modal.editing ? 'Edit user' : 'New user'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {isSuper && !modal.editing && (
            <div>
              <label className={labelClass}>Institution *</label>
              <select name="institutionId" value={form.institutionId} onChange={handleChange} className={inputClass}>
                <option value="">Select institution</option>
                {institutions.filter((i) => i.active).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Full name *</label>
              <input name="fullName" value={form.fullName} onChange={handleChange} className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Username *</label>
              <input name="username" value={form.username} onChange={handleChange} className={inputClass}
                disabled={!!modal.editing} required />
            </div>
            <div>
              <label className={labelClass}>Email</label>
              <input name="email" type="email" value={form.email} onChange={handleChange} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Role *</label>
              <select name="role" value={form.role} onChange={handleChange} className={inputClass}>
                {assignableRoles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </div>
          </div>
          {!modal.editing && (
            <div>
              <label className={labelClass}>Temporary password * (min 8 characters)</label>
              <input name="password" type="password" value={form.password} onChange={handleChange}
                className={inputClass} minLength={8} required />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={close} className={btnGhost}>Cancel</button>
            <button type="submit" disabled={saving} className={btnPrimary}>{saving ? 'Saving...' : 'Save'}</button>
          </div>
        </form>
      </Modal>

      {/* Reset password */}
      <Modal open={!!pwdUser} onClose={() => setPwdUser(null)} title={`Reset password: ${pwdUser?.fullName || ''}`}>
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className={labelClass}>New password (min 8 characters)</label>
            <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
              className={inputClass} minLength={8} required />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPwdUser(null)} className={btnGhost}>Cancel</button>
            <button type="submit" disabled={saving} className={btnPrimary}>{saving ? 'Saving...' : 'Reset password'}</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}