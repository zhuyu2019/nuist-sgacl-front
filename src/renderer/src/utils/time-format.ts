export function formatTime(time?: string | number | null): string {
  if (time == null || time === '') return '-'
  const d = new Date(time)
  if (isNaN(d.getTime())) return '-'
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
