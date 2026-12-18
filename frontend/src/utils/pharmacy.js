export const RX_STATUS = {
  PENDING: { label: 'Pending', cls: 'bg-blue-100 text-blue-700' },
  PARTIALLY_DISPENSED: { label: 'Partially dispensed', cls: 'bg-amber-100 text-amber-700' },
  DISPENSED: { label: 'Dispensed', cls: 'bg-green-100 text-green-700' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-slate-200 text-slate-700' },
}

export const FORMS = [
  { value: 'TABLET', label: 'Tablet', unit: 'tablet' },
  { value: 'CAPSULE', label: 'Capsule', unit: 'capsule' },
  { value: 'SYRUP', label: 'Syrup', unit: 'bottle' },
  { value: 'SUSPENSION', label: 'Suspension', unit: 'bottle' },
  { value: 'INJECTION', label: 'Injection', unit: 'vial' },
  { value: 'CREAM', label: 'Cream', unit: 'tube' },
  { value: 'OINTMENT', label: 'Ointment', unit: 'tube' },
  { value: 'DROPS', label: 'Drops', unit: 'bottle' },
  { value: 'INHALER', label: 'Inhaler', unit: 'inhaler' },
  { value: 'OTHER', label: 'Other', unit: 'unit' },
]

export const unitForForm = (form) => FORMS.find((f) => f.value === form)?.unit || 'unit'