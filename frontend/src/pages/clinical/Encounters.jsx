import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import api from '../../api/axiosClient'
import { getErrorMessage } from '../../utils/errors'
import { ENCOUNTER_STATUS } from '../../utils/clinical'
import { dateOf, timeOf } from '../../utils/dates'
import { inputClass, btnGhost } from '../../utils/styles'

const PAGE_SIZE = 15

export default function Encounters() {
  const navigate = useNavigate()
  const [status, setStatus] = useState('OPEN')
  const [page, setPage] = useState(0)
  const [data, setData] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    api.get('/encounters', { params: { status: status || undefined, page, size: PAGE_SIZE } })
      .then((res) => setData(res.data))
      .catch((err) => toast.error(getErrorMessage(err, 'Failed to load consultations')))
      .finally(() => setLoading(false))
  }, [status, page])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-800">Consultations</h1>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(0) }}
          className={`${inputClass} max-w-[12rem]`}>
          <option value="OPEN">In progress</option>
          <option value="COMPLETED">Completed</option>
          <option value="">All</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-4 py-3">Visit</th>
              <th className="px-4 py-3">Patient</th>
              <th className="px-4 py-3">Doctor</th>
              <th className="px-4 py-3">Chief complaint</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && <tr><td colSpan="5" className="px-4 py-6 text-center text-slate-500">Loading...</td></tr>}
            {!loading && data.content.length === 0 && (
              <tr><td colSpan="5" className="px-4 py-6 text-center text-slate-500">No consultations found</td></tr>
            )}
            {!loading && data.content.map((e) => (
              <tr key={e.id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(`/encounters/${e.id}`)}>
                <td className="whitespace-nowrap px-4 py-3">
                  <span className="font-medium text-slate-800">{dateOf(e.visitDate)}</span>
                  <span className="ml-2 text-slate-500">{timeOf(e.visitDate)}</span>
                </td>
                <td className="px-4 py-3">
                  <Link to={`/patients/${e.patientId}`} onClick={(ev) => ev.stopPropagation()}
                    className="font-medium text-blue-700 hover:underline">{e.patientName}</Link>
                  <span className="ml-2 font-mono text-xs text-slate-500">{e.patientMrn}</span>
                </td>
                <td className="px-4 py-3">{e.doctorName}</td>
                <td className="max-w-[16rem] truncate px-4 py-3 text-slate-600" title={e.chiefComplaint || ''}>
                  {e.chiefComplaint || '-'}
                </td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ENCOUNTER_STATUS[e.status].cls}`}>
                    {ENCOUNTER_STATUS[e.status].label}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>{data.totalElements} consultation{data.totalElements === 1 ? '' : 's'}</span>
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