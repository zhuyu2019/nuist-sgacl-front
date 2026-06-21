const ABSOLUTE_URL_RE = /^[a-z][a-z\d+\-.]*:/i

const trimTrailingSlash = (value?: string) => {
  return String(value || '')
    .trim()
    .replace(/\/+$/, '')
}

const getHttpOrigin = () => {
  if (typeof window === 'undefined') return ''
  const { protocol, origin } = window.location
  return protocol === 'http:' || protocol === 'https:' ? origin : ''
}

export const getBackendBaseUrl = () => {
  const devOrigin = import.meta.env.DEV ? getHttpOrigin() : ''
  if (devOrigin) return devOrigin

  const proxyUrl = trimTrailingSlash(import.meta.env.VITE_API_PROXY_URL)
  if (proxyUrl && proxyUrl !== '/') return proxyUrl

  const apiUrl = trimTrailingSlash(import.meta.env.VITE_API_URL)
  if (apiUrl && apiUrl !== '/') return apiUrl

  return getHttpOrigin()
}

export const resolveBackendUrl = (url: string) => {
  const source = String(url || '').trim()
  if (!source) return ''
  if (ABSOLUTE_URL_RE.test(source)) return source
  if (source.startsWith('//')) {
    const protocol = typeof window === 'undefined' ? 'https:' : window.location.protocol
    return `${protocol}${source}`
  }

  const baseUrl = getBackendBaseUrl()
  if (source.startsWith('/')) {
    return baseUrl ? `${baseUrl}${source}` : source
  }
  if (/^(?:api|files)\//.test(source)) {
    return baseUrl ? `${baseUrl}/${source}` : `/${source}`
  }

  try {
    return new URL(source, window.location.href).href
  } catch {
    return source
  }
}

export const getPdfjsAssetBaseUrl = () => {
  const baseUrl =
    window.location.protocol === 'file:' && import.meta.env.BASE_URL === '/'
      ? './'
      : import.meta.env.BASE_URL || '/'
  const pdfjsPath = `${baseUrl.replace(/\/?$/, '/')}pdfjs/`
  return new URL(pdfjsPath, window.location.href).href
}
