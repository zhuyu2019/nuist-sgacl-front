export function getFullUrl(url: string): string {
  if (!url) return ''
  const trimmed = url.trim()
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  ) {
    return trimmed
  }
  const baseUrl = import.meta.env.VITE_API_PROXY_URL || 'http://localhost:8080'
  return `${baseUrl}${trimmed}`
}
