/** Returns the most useful message from an API error. */
export function getErrorMessage(err, fallback = 'Something went wrong') {
  const data = err?.response?.data
  if (data?.details) {
    const first = Object.values(data.details)[0]
    if (first) return first
  }
  return data?.message || fallback
}