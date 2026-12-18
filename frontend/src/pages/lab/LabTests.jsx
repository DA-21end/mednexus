import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Pencil, Plus, Power, Sparkles } from 'lucide-react'
import api from '../../api/axiosClient'
import Modal from '../../components/Modal'
import { getErrorMessage } from '../../utils/errors'
import { inputClass, labelClass, btnPrimary, btnGhost } from '../../utils/styles'

const EMPTY = {
  name: '', code: '', resultType: 'NUMERIC', unit: '', refLow: '', refHigh: '', referenceText: '', price: '0',
}
const num = (v) => (v === '' || v === null ? null : Number(v))

export default function LabTests() {
  const [tests, setTests] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState({ open: false, editing: null })
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    try {
      const { data } = await api.get('/lab/tests', { params: { includeInactive: true } })
      setTests(data)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load tests'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const openCreate = () => { setForm(EMPTY); setModal({ open: true, editing: null }) }
  const openEdit = (t) => {
    setForm({
      name: t.name, code: t.code || '', resultType: t.resultType, unit: t.unit || '',
      refLow: t.refLow ?? '', refHigh: t.refHigh ?? '', referenceText: t.referenceText || '', price: String(t.price),
    })
    setModal({ open: true, editing: t })
  }
  const close = () => setModal({ open: false, editing: null })
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    const payload = {
      name: form.name, code: form.code, resultType: form.resultType, unit: form.unit,
      refLow: num(form.refLow), refHigh: num(form.refHigh), referenceText: form.referenceText,
      price: num(form.price) ?? 0,
    }
    try {
      if (modal.editing) {
        await api.put(`/lab/tests/${modal.editing.id}`, payload)
        toast.success('Test updated')
      } else {
        await api.post('/lab/tests', payload)
        toast.success('Test created')
      }
      close()
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (t) => {
    try {
      await api.patch(`/lab/tests/${t.id}/active`, null, { params: { value: !t.active } })
      toast.success(t.active ? 'Test deactivated' : 'Test activated')
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const seed = async () => {
    try {
      const { data } = await api.post('/lab/tests/seed-defaults')
      toast.success(data.added > 0 ? `${data.added} common tests added` : 'All common tests already exist')
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const isNumeric = form.resultType === 'NUMERIC'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-800">Lab test catalog</h1>
        <div className="flex gap-2">
          <button onClick={seed} className={btnGhost}><Sparkles size={16} /> Add common tests</button>
          <button onClick={openCreate} className={btnPrimary}><Plus size={16} /> New test</button>
        </div>
      </div>

      <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
        The common tests use general adult reference values and a price of 0. Confirm the ranges with your
        laboratory and set your prices before use.
      </p>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-4 py-3">Test</th>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && <tr><td colSpan="7" className="px-4 py-6 text-center text-slate-500">Loading...</td></tr>}
            {!loading && tests.length === 0 && (
              <tr><td colSpan="7" className="px-4 py-6 text-center text-slate-500">
                No tests yet. Click "Add common tests" to start.
              </td></tr>
            )}
            {tests.map((t) => (
              <tr key={t.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-800">{t.name}</td>
                <td className="px-4 py-3">{t.code || '-'}</td>
                <td className="px-4 py-3">{t.resultType === 'NUMERIC' ? 'Numeric' : 'Text'}</td>
                <td className="px-4 py-3">
                  {t.referenceRange ? `${t.referenceRange}${t.unit ? ` ${t.unit}` : ''}` : '-'}
                </td>
                <td className="px-4 py-3">{Number(t.price).toFixed(2)}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    t.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {t.active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => openEdit(t)} title="Edit" className="rounded p-2 text-slate-600 hover:bg-slate-100">
                      <Pencil size={16} />
                    </button>
                    <button onClick={() => toggleActive(t)} title={t.active ? 'Deactivate' : 'Activate'}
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

      <Modal open={modal.open} onClose={close} title={modal.editing ? 'Edit test' : 'New test'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass}>Name *</label>
              <input name="name" value={form.name} onChange={handleChange} maxLength={100}
                className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Code</label>
              <input name="code" value={form.code} onChange={handleChange} maxLength={20} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Result type *</label>
              <select name="resultType" value={form.resultType} onChange={handleChange} className={inputClass}>
                <option value="NUMERIC">Numeric (with range)</option>
                <option value="TEXT">Text (e.g. Positive / Negative)</option>
              </select>
            </div>

            {isNumeric ? (
              <>
                <div>
                  <label className={labelClass}>Unit</label>
                  <input name="unit" value={form.unit} onChange={handleChange} maxLength={20}
                    className={inputClass} placeholder="e.g. mg/dL" />
                </div>
                <div />
                <div>
                  <label className={labelClass}>Reference low</label>
                  <input name="refLow" type="number" step="any" value={form.refLow} onChange={handleChange} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Reference high</label>
                  <input name="refHigh" type="number" step="any" value={form.refHigh} onChange={handleChange} className={inputClass} />
                </div>
              </>
            ) : (
              <div className="sm:col-span-2">
                <label className={labelClass}>Normal result</label>
                <input name="referenceText" value={form.referenceText} onChange={handleChange}
                  maxLength={100} className={inputClass} placeholder="e.g. Negative" />
              </div>
            )}

            <div>
              <label className={labelClass}>Price *</label>
              <input name="price" type="number" step="0.01" min="0" value={form.price}
                onChange={handleChange} className={inputClass} required />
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