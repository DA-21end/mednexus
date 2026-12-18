export const ORDER_STATUS = {
  ORDERED: { label: 'Ordered', cls: 'bg-blue-100 text-blue-700' },
  SAMPLE_COLLECTED: { label: 'Sample collected', cls: 'bg-amber-100 text-amber-700' },
  COMPLETED: { label: 'Completed', cls: 'bg-green-100 text-green-700' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-slate-200 text-slate-700' },
}

export const FLAG = {
  NORMAL: { label: 'Normal', cls: 'bg-green-100 text-green-700' },
  LOW: { label: 'Low', cls: 'bg-blue-100 text-blue-700' },
  HIGH: { label: 'High', cls: 'bg-red-100 text-red-700' },
  ABNORMAL: { label: 'Abnormal', cls: 'bg-red-100 text-red-700' },
}

/** "13.2 g/dL" */
export const formatResult = (r) => (r ? `${r.value}${r.unit ? ` ${r.unit}` : ''}` : '')