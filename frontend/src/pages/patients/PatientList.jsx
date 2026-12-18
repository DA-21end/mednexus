import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ChevronLeft, ChevronRight, Eye, Pencil, Plus, Power, Search } from 'lucide-react'
import api from '../../api/axiosClient'
import { useAuth } from '../../context/AuthContext'
import { getErrorMessage } from '../../utils/errors'
import { PATIENT_CREATE_ROLES, PATIENT_EDIT_ROLES } from '../../utils/roles'
import { inputClass, btnPrimary, btnGhost } from '../../utils/styles'

const PAGE_SIZE = 10

export default function PatientList() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const canCreate = PATIENT_CREATE_ROLES.includes(user.role)
  const canEdit = PATIENT_EDIT_ROLES.includes(user.role)
  const isAdmin = user.role === 'INSTITUTION_ADMIN'

  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [includeInactive, setIncludeInactive] = useState(false)
  const [page, setPage] = useState(0)
  const [data, setData] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)

  // Wait 300 ms after typing before searching
  useEffect(() => {
    const t = setTimeout(() => { setDebounced(query); setPage(0) }, 300)
    return () => clearTimeout(t)
  }, [query])

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/patients', {
        params: { search: debounced || undefined, includeInactive, page, size: PAGE_SIZE },
      })
      setData(data)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load patients'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [debounced, includeInactive, page])

  const toggleActive = async (p) => {
    if (!window.confirm(`${p.active ? 'Deactivate' : 'Activate'} ${p.fullName}?`)) return
    try {
      await api.patch(`/patients/${p.id}/active`, null, { params: { value: !p.active } })
      toast.success(p.active ? 'Patient deactivated' : 'Patient activated')
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-800">Patients</h1>
        {canCreate && (
          <Link to="/patients/new" className={btnPrimary}><Plus size={16} /> Register patient</Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="relative w-full max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, MRN or phone..."
            className={`${inputClass} pl-9`}
          />
        </div>
        {isAdmin && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={includeInactive}
              onChange={(e) => { setIncludeInactive(e.target.checked); setPage(0) }} />
            Show inactive
          </label>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-4 py-3">MRN</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Gender</th>
              <th className="px-4 py-3">Age</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && <tr><td colSpan="7" className="px-4 py-6 text-center text-slate-500">Loading...</td></tr>}
            {!loading && data.content.length === 0 && (
              <tr><td colSpan="7" className="px-4 py-6 text-center text-slate-500">No patients found</td></tr>
            )}
            {!loading && data.content.map((p) => (
              <tr key={p.id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(`/patients/${p.id}`)}>
                <td className="px-4 py-3 font-mono text-xs text-slate-700">{p.mrn}</td>
                <td className="px-4 py-3 font-medium text-slate-800">{p.fullName}</td>
                <td className="px-4 py-3">{p.gender === 'MALE' ? 'Male' : 'Female'}</td>
                <td className="px-4 py-3">{p.age}</td>
                <td className="px-4 py-3">{p.phone}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    p.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {p.active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-end gap-1">
                    <Link to={`/patients/${p.id}`} title="View" className="rounded p-2 text-slate-600 hover:bg-slate-100">
                      <Eye size={16} />
                    </Link>
                    {canEdit && (
                      <Link to={`/patients/${p.id}/edit`} title="Edit" className="rounded p-2 text-slate-600 hover:bg-slate-100">
                        <Pencil size={16} />
                      </Link>
                    )}
                    {isAdmin && (
                      <button onClick={() => toggleActive(p)} title={p.active ? 'Deactivate' : 'Activate'}
                        className="rounded p-2 text-slate-600 hover:bg-slate-100">
                        <Power size={16} />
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
        <span>{data.totalElements} patient{data.totalElements === 1 ? '' : 's'}</span>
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
    </div>
  )
}