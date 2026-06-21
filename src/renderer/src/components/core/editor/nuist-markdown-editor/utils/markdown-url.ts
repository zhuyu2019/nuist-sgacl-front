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
  const baseUrl =
    import.meta.env.VITE_API_PROXY_URL ||
    import.meta.env.VITE_API_URL ||
    'http://47.117.90.125:8090'
  return `${baseUrl}${trimmed}`
}
