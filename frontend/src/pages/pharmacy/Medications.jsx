import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Pencil, Plus, Power, Search } from 'lucide-react'
import api from '../../api/axiosClient'
import Modal from '../../components/Modal'
import { getErrorMessage } from '../../utils/errors'
import { FORMS, unitForForm } from '../../utils/pharmacy'
import { inputClass, labelClass, btnPrimary, btnGhost } from '../../utils/styles'

const EMPTY = { name: '', strength: '', form: 'TABLET', dispensingUnit: 'tablet', reorderLevel: '0', unitPrice: '0' }

export default function Medications() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState({ open: false, editing: null })
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    try {
      const { data } = await api.get('/pharmacy/medications', { params: { includeInactive: true } })
      setItems(data)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load medicines'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const filtered = items.filter((m) => m.label.toLowerCase().includes(search.trim().toLowerCase()))

  const openCreate = () => { setForm(EMPTY); setModal({ open: true, editing: null }) }
  const openEdit = (m) => {
    setForm({
      name: m.name, strength: m.strength || '', form: m.form, dispensingUnit: m.dispensingUnit,
      reorderLevel: String(m.reorderLevel), unitPrice: String(m.unitPrice),
    })
    setModal({ open: true, editing: m })
  }
  const close = () => setModal({ open: false, editing: null })

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  const handleForm = (e) => {
    const next = e.target.value
    // Suggest a unit when the previous unit was the default of the old form
    const keepUnit = form.dispensingUnit && form.dispensingUnit !== unitForForm(form.form)
    setForm({ ...form, form: next, dispensingUnit: keepUnit ? form.dispensingUnit : unitForForm(next) })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    const payload = {
      ...form,
      reorderLevel: Number(form.reorderLevel || 0),
      unitPrice: Number(form.unitPrice || 0),
    }
    try {
      if (modal.editing) {
        await api.put(`/pharmacy/medications/${modal.editing.id}`, payload)
        toast.success('Medicine updated')
      } else {
        await api.post('/pharmacy/medications', payload)
        toast.success('Medicine created')
      }
      close()
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (m) => {
    try {
      await api.patch(`/pharmacy/medications/${m.id}/active`, null, { params: { value: !m.active } })
      toast.success(m.active ? 'Medicine deactivated' : 'Medicine activated')
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-800">Medicines</h1>
        <button onClick={openCreate} className={btnPrimary}><Plus size={16} /> New medicine</button>
      </div>

      <div className="relative max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search medicines..." className={`${inputClass} pl-9`} />
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-4 py-3">Medicine</th>
              <th className="px-4 py-3">Unit</th>
              <th className="px-4 py-3">In stock</th>
              <th className="px-4 py-3">Reorder level</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && <tr><td colSpan="7" className="px-4 py-6 text-center text-slate-500">Loading...</td></tr>}
            {!loading && filtered.length === 0 && (
              <tr><td colSpan="7" className="px-4 py-6 text-center text-slate-500">No medicines found</td></tr>
            )}
            {filtered.map((m) => (
              <tr key={m.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-800">{m.label}</td>
                <td className="px-4 py-3">{m.dispensingUnit}</td>
                <td className="px-4 py-3">
                  <span className={m.lowStock ? 'font-semibold text-red-600' : ''}>{m.available}</span>
                  {m.lowStock && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-700">Low</span>}
                </td>
                <td className="px-4 py-3">{m.reorderLevel}</td>
                <td className="px-4 py-3">{Number(m.unitPrice).toFixed(2)}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    m.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {m.active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => openEdit(m)} title="Edit" className="rounded p-2 text-slate-600 hover:bg-slate-100">
                      <Pencil size={16} />
                    </button>
                    <button onClick={() => toggleActive(m)} title={m.active ? 'Deactivate' : 'Activate'}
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

      <Modal open={modal.open} onClose={close} title={modal.editing ? 'Edit medicine' : 'New medicine'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass}>Name (generic) *</label>
              <input name="name" value={form.name} onChange={handleChange} maxLength={120}
                className={inputClass} placeholder="e.g. Amoxicillin" required />
            </div>
            <div>
              <label className={labelClass}>Strength</label>
              <input name="strength" value={form.strength} onChange={handleChange} maxLength={40}
                className={inputClass} placeholder="e.g. 500 mg" />
            </div>
            <div>
              <label className={labelClass}>Form *</label>
              <select name="form" value={form.form} onChange={handleForm} className={inputClass}>
                {FORMS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Dispensing unit *</label>
              <input name="dispensingUnit" value={form.dispensingUnit} onChange={handleChange}
                maxLength={20} className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Reorder level *</label>
              <input name="reorderLevel" type="number" min="0" value={form.reorderLevel}
                onChange={handleChange} className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Price per unit *</label>
              <input name="unitPrice" type="number" step="0.01" min="0" value={form.unitPrice}
                onChange={handleChange} className={inputClass} required />
            </div>
          </div>
          <p className="text-xs text-slate-500">
            A low-stock alert appears when the usable quantity falls to the reorder level (0 disables the alert).
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={close} className={btnGhost}>Cancel</button>
            <button type="submit" disabled={saving} className={btnPrimary}>{saving ? 'Saving...' : 'Save'}</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}