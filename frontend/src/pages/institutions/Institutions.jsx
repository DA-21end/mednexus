import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus, Pencil, Power, Search } from 'lucide-react'
import api from '../../api/axiosClient'
import Modal from '../../components/Modal'
import { getErrorMessage } from '../../utils/errors'
import { inputClass, labelClass, btnPrimary, btnGhost } from '../../utils/styles'

const TYPES = [
  { value: 'HOSPITAL', label: 'Hospital' },
  { value: 'HEALTH_CENTER', label: 'Health Center' },
  { value: 'CLINIC', label: 'Clinic' },
  { value: 'PHARMACY', label: 'Pharmacy' },
]
const typeLabel = (v) => TYPES.find((t) => t.value === v)?.label || v || '-'
const EMPTY = { name: '', type: 'HOSPITAL', region: '', city: '', phone: '', licenseNo: '' }

export default function Institutions() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState({ open: false, editing: null })
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    try {
      const { data } = await api.get('/institutions')
      setItems(data)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load institutions'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return q
      ? items.filter((i) => [i.name, i.city, i.region, i.licenseNo].some((v) => v?.toLowerCase().includes(q)))
      : items
  }, [items, search])

  const openCreate = () => { setForm(EMPTY); setModal({ open: true, editing: null }) }
  const openEdit = (i) => {
    setForm({
      name: i.name, type: i.type || 'HOSPITAL', region: i.region || '', city: i.city || '',
      phone: i.phone || '', licenseNo: i.licenseNo || '',
    })
    setModal({ open: true, editing: i })
  }
  const close = () => setModal({ open: false, editing: null })
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (modal.editing) {
        await api.put(`/institutions/${modal.editing.id}`, form)
        toast.success('Institution updated')
      } else {
        await api.post('/institutions', form)
        toast.success('Institution created')
      }
      close()
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (i) => {
    if (!window.confirm(`${i.active ? 'Deactivate' : 'Activate'} "${i.name}"?`)) return
    try {
      await api.patch(`/institutions/${i.id}/active`, null, { params: { value: !i.active } })
      toast.success(i.active ? 'Institution deactivated' : 'Institution activated')
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-800">Institutions</h1>
        <button onClick={openCreate} className={btnPrimary}><Plus size={16} /> New institution</button>
      </div>

      <div className="relative max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, city, license..."
          className={`${inputClass} pl-9`}
        />
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">License</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && <tr><td colSpan="7" className="px-4 py-6 text-center text-slate-500">Loading...</td></tr>}
            {!loading && filtered.length === 0 && (
              <tr><td colSpan="7" className="px-4 py-6 text-center text-slate-500">No institutions found</td></tr>
            )}
            {filtered.map((i) => (
              <tr key={i.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-800">{i.name}</td>
                <td className="px-4 py-3">{typeLabel(i.type)}</td>
                <td className="px-4 py-3">{[i.city, i.region].filter(Boolean).join(', ') || '-'}</td>
                <td className="px-4 py-3">{i.phone || '-'}</td>
                <td className="px-4 py-3">{i.licenseNo || '-'}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    i.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {i.active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => openEdit(i)} title="Edit" className="rounded p-2 text-slate-600 hover:bg-slate-100">
                      <Pencil size={16} />
                    </button>
                    <button onClick={() => toggleActive(i)} title={i.active ? 'Deactivate' : 'Activate'}
                      className="rounded p-2 text-slate-600 hover:bg-slate-100">
                      <Power size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={modal.open} onClose={close} title={modal.editing ? 'Edit institution' : 'New institution'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={labelClass}>Name *</label>
            <input name="name" value={form.name} onChange={handleChange} className={inputClass} required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Type</label>
              <select name="type" value={form.type} onChange={handleChange} className={inputClass}>
                {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>License number</label>
              <input name="licenseNo" value={form.licenseNo} onChange={handleChange} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Region</label>
              <input name="region" value={form.region} onChange={handleChange} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>City</label>
              <input name="city" value={form.city} onChange={handleChange} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Phone</label>
              <input name="phone" value={form.phone} onChange={handleChange} className={inputClass} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={close} className={btnGhost}>Cancel</button>
            <button type="submit" disabled={saving} className={btnPrimary}>{saving ? 'Saving...' : 'Save'}</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}