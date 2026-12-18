import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import api from '../../api/axiosClient'
import { useAuth } from '../../context/AuthContext'
import Modal from '../../components/Modal'
import { getErrorMessage } from '../../utils/errors'
import { RX_STATUS } from '../../utils/pharmacy'
import { dateOf, timeOf } from '../../utils/dates'
import { inputClass, btnPrimary, btnGhost } from '../../utils/styles'

export default function PrescriptionModal({ rx, onClose, onChanged }) {
  const { user } = useAuth()
  const [stock, setStock] = useState({})
  const [qty, setQty] = useState({})
  const [saving, setSaving] = useState(false)

  const isOpenRx = rx && (rx.status === 'PENDING' || rx.status === 'PARTIALLY_DISPENSED')
  const canDispense = user.role === 'PHARMACIST' && isOpenRx

  useEffect(() => {
    if (!rx || !canDispense) {
      setStock({})
      setQty({})
      return
    }
    api.get('/pharmacy/medications')
      .then(({ data }) => {
        const s = {}
        data.forEach((m) => { s[m.id] = m.available })
        setStock(s)
        const q = {}
        rx.items.forEach((it) => {
          q[it.id] = String(Math.max(0, Math.min(it.remaining, s[it.medicationId] ?? 0)))
        })
        setQty(q)
      })
      .catch(() => {})
  }, [rx])

  if (!rx) return null

  const dispense = async () => {
    setSaving(true)
    try {
      const items = rx.items.map((it) => ({ itemId: it.id, quantity: Number(qty[it.id] || 0) }))
      await api.post(`/prescriptions/${rx.id}/dispense`, { items })
      toast.success('Medicines dispensed')
      onChanged()
      onClose()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={!!rx} onClose={onClose} wide title={`Prescription: ${rx.patientName}`}>
      <div className="space-y-4 text-sm">
        <p className="text-slate-600">
          <span className="font-mono text-xs">{rx.patientMrn}</span> · Dr. {rx.doctorName} ·{' '}
          {dateOf(rx.prescribedAt)} {timeOf(rx.prescribedAt)} ·{' '}
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${RX_STATUS[rx.status].cls}`}>
            {RX_STATUS[rx.status].label}
          </span>
        </p>
        {rx.notes && <p className="rounded-lg bg-slate-50 px-3 py-2 text-slate-700">{rx.notes}</p>}

        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2 pr-3">Medicine</th>
                <th className="py-2 pr-3">Directions</th>
                <th className="py-2 pr-3">Prescribed</th>
                <th className="py-2 pr-3">Given</th>
                {canDispense && <th className="py-2 pr-3">In stock</th>}
                {canDispense && <th className="py-2">Dispense now</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rx.items.map((it) => (
                <tr key={it.id} className="align-top">
                  <td className="py-2 pr-3 font-medium text-slate-800">{it.medicationName}</td>
                  <td className="py-2 pr-3 text-slate-600">
                    {it.dosage}, {it.frequency}, {it.duration}
                    {it.instructions && <span className="block text-xs text-slate-500">{it.instructions}</span>}
                  </td>
                  <td className="py-2 pr-3">{it.quantity}</td>
                  <td className="py-2 pr-3">{it.quantityDispensed}</td>
                  {canDispense && (
                    <td className={`py-2 pr-3 ${(stock[it.medicationId] ?? 0) < it.remaining ? 'text-red-600' : ''}`}>
                      {stock[it.medicationId] ?? 0}
                    </td>
                  )}
                  {canDispense && (
                    <td className="py-2">
                      {it.remaining > 0 ? (
                        <input type="number" min="0" max={it.remaining} value={qty[it.id] ?? ''}
                          onChange={(e) => setQty({ ...qty, [it.id]: e.target.value })}
                          className={`${inputClass} w-24`} />
                      ) : <span className="text-slate-400">Done</span>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {rx.dispensedByName && (
          <p className="text-xs text-slate-500">
            Last dispensed by {rx.dispensedByName} on {dateOf(rx.dispensedAt)} {timeOf(rx.dispensedAt)}
          </p>
        )}
        {rx.status === 'CANCELLED' && rx.cancelReason && (
          <p className="text-xs text-slate-500">Cancelled: {rx.cancelReason}</p>
        )}

        {canDispense && (
          <p className="text-xs text-slate-500">
            Stock is taken from the batch that expires first. Expired batches are never used. Lower a quantity to
            dispense only part of the prescription.
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button className={btnGhost} onClick={onClose}>Close</button>
          {canDispense && (
            <button className={btnPrimary} disabled={saving} onClick={dispense}>
              {saving ? 'Dispensing...' : 'Dispense'}
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}