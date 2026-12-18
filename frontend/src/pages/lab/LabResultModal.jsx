import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import api from '../../api/axiosClient'
import Modal from '../../components/Modal'
import { getErrorMessage } from '../../utils/errors'
import { FLAG, formatResult } from '../../utils/lab'
import { dateOf, timeOf } from '../../utils/dates'
import { inputClass, labelClass, btnPrimary, btnGhost } from '../../utils/styles'

export default function LabResultModal({ order, mode, onClose, onSaved }) {
  const [value, setValue] = useState('')
  const [flag, setFlag] = useState('')
  const [comments, setComments] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setValue('')
    setFlag('')
    setComments('')
  }, [order])

  if (!order) return null
  const isText = order.resultType === 'TEXT'
  const r = order.result

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.post(`/lab/orders/${order.id}/result`, { value, flag: flag || null, comments })
      toast.success('Result saved')
      onSaved()
      onClose()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={!!order} onClose={onClose} title={`${order.testName}: ${order.patientName || ''}`}>
      {mode === 'view' && r ? (
        <div className="space-y-4 text-sm">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Result</p>
            <p className="mt-1 flex items-center gap-2 text-lg font-semibold text-slate-800">
              {formatResult(r)}
              {r.flag && (
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${FLAG[r.flag].cls}`}>
                  {FLAG[r.flag].label}
                </span>
              )}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Reference range</p>
            <p className="mt-1 text-slate-800">{r.referenceRange || '-'}{r.referenceRange && r.unit ? ` ${r.unit}` : ''}</p>
          </div>
          {r.comments && (
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">Comments</p>
              <p className="mt-1 whitespace-pre-wrap text-slate-800">{r.comments}</p>
            </div>
          )}
          <p className="text-xs text-slate-500">
            Entered by {r.technicianName} on {dateOf(r.resultedAt)} {timeOf(r.resultedAt)}
          </p>
          <div className="flex justify-end">
            <button className={btnGhost} onClick={onClose}>Close</button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            {order.referenceRange
              ? <>Reference range: <span className="font-medium text-slate-800">
                  {order.referenceRange}{order.unit ? ` ${order.unit}` : ''}</span></>
              : 'No reference range defined.'}
            {order.clinicalNote && <p className="mt-1">Clinical note: {order.clinicalNote}</p>}
          </div>

          <div>
            <label className={labelClass}>
              Result {order.unit ? `(${order.unit})` : ''} *
            </label>
            <input
              type={isText ? 'text' : 'number'}
              step="any"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={200}
              className={inputClass}
              placeholder={isText ? 'e.g. Negative, Positive' : 'Enter a number'}
              required
            />
          </div>

          {isText && (
            <div>
              <label className={labelClass}>Interpretation</label>
              <select value={flag} onChange={(e) => setFlag(e.target.value)} className={inputClass}>
                <option value="">Not specified</option>
                <option value="NORMAL">Normal</option>
                <option value="ABNORMAL">Abnormal</option>
              </select>
            </div>
          )}

          <div>
            <label className={labelClass}>Comments</label>
            <textarea value={comments} onChange={(e) => setComments(e.target.value)}
              rows={3} maxLength={500} className={inputClass} />
          </div>

          <p className="text-xs text-slate-500">Results cannot be changed after saving.</p>

          <div className="flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? 'Saving...' : 'Save result'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}