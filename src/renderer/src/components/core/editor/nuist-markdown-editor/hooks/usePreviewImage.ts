import { ref, type Ref } from 'vue'
import { getFullUrl } from '../utils/markdown-url'

export function usePreviewImage(
  isReadMode: Ref<boolean>,
  content: Ref<string>,
  emit: (event: string, ...args: any[]) => void
) {
  const showImageViewer = ref(false)
  const previewImageSrc = ref('')
  const clickTimer = ref<ReturnType<typeof setTimeout> | null>(null)
  const clickCount = ref(0)

  const escapeRegex = (str: string) => {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }

  const parseStyle = (
    style: string
  ): {
    width?: number
    widthUnit?: 'px' | '%'
    align?: 'left' | 'center' | 'right'
    border?: boolean
  } => {
    const result: {
      width?: number
      widthUnit?: 'px' | '%'
      align?: 'left' | 'center' | 'right'
      border?: boolean
    } = {}

    const widthMatch = style.match(/width:\s*(\d+)(px|%)/i)
    if (widthMatch) {
      result.width = parseInt(widthMatch[1])
      result.widthUnit = widthMatch[2] as 'px' | '%'
    }

    result.border = /border\s*:/.test(style)

    if (style.includes('margin: 0 auto') || style.includes('margin:0 auto')) {
      result.align = 'center'
    } else if (style.includes('margin-left: auto') || style.includes('margin-left:auto')) {
      result.align = 'right'
    } else {
      result.align = 'left'
    }

    return result
  }

  const findRawText = (url: string, alt: string): string => {
    const c = content.value

    const tryMatch = (u: string, a: string): string => {
      try {
        const mdPattern = new RegExp(`!\\[${escapeRegex(a)}\\]\\(${escapeRegex(u)}\\)`)
        const mdMatch = c.match(mdPattern)
        if (mdMatch) return mdMatch[0]
        const htmlPattern = new RegExp(`<img[^>]+src=["']${escapeRegex(u)}["'][^>]*>`, 'i')
        const htmlMatch = c.match(htmlPattern)
        if (htmlMatch) return htmlMatch[0]
      } catch {
        /* empty */
      }
      return ''
    }

    let result = tryMatch(url, alt)
    if (result) return result

    const baseUrl = import.meta.env.VITE_API_PROXY_URL || 'http://localhost:8080'
    if (url.startsWith(baseUrl)) {
      result = tryMatch(url.slice(baseUrl.length), alt)
      if (result) return result
    }

    try {
      const us = new URL(url, baseUrl)
      if (us.href !== url) {
        result = tryMatch(us.href, alt)
        if (result) return result
      }
    } catch {
      /* empty */
    }

    try {
      const decoded = decodeURIComponent(url)
      if (decoded !== url) {
        result = tryMatch(decoded, alt)
        if (result) return result
      }
    } catch {
      /* empty */
    }

    try {
      const mdAll = c.match(/!\[.*?\]\(([^)]+)\)/g)
      if (mdAll) {
        for (const m of mdAll) {
          const mUrl = m.match(/!\[.*?\]\(([^)]+)\)/)?.[1]
          if (mUrl && (mUrl === url || mUrl === url.slice(baseUrl.length))) {
            return m
          }
        }
      }
      const htmlAll = c.match(/<img[^>]*src=["']([^"']+)["'][^>]*>/gi)
      if (htmlAll) {
        for (const m of htmlAll) {
          const mUrl = m.match(/src=["']([^"']+)["']/i)?.[1]
          if (mUrl && (mUrl === url || mUrl === url.slice(baseUrl.length))) {
            return m
          }
        }
      }
    } catch {
      /* empty */
    }

    return ''
  }

  const handleCopyClick = (btn: HTMLElement) => {
    const encodedCode = btn.getAttribute('data-code') || ''
    const code = decodeURIComponent(encodedCode)
    if (!code) return

    navigator.clipboard
      .writeText(code)
      .then(() => {
        const originalText = btn.textContent
        btn.textContent = '已复制'
        btn.classList.add('copied')
        setTimeout(() => {
          btn.textContent = originalText
          btn.classList.remove('copied')
        }, 1500)
      })
      .catch(() => {
        /* empty */
      })
  }

  const handleImagePreview = (img: HTMLImageElement) => {
    const src = img.getAttribute('src') || ''
    previewImageSrc.value = src.startsWith('data:') ? src : getFullUrl(src)
    showImageViewer.value = true
  }

  const handleImageEdit = (img: HTMLImageElement, e: MouseEvent) => {
    e.preventDefault()

    if (isReadMode.value) return

    const src = img.getAttribute('src') || ''
    const alt = img.getAttribute('alt') || ''
    const style = img.getAttribute('style') || ''

    if (src.startsWith('data:')) return

    const parsedStyle = parseStyle(style)
    const rawText = findRawText(src, alt)

    emit('edit-image', {
      url: src,
      alt,
      width: parsedStyle.width,
      widthUnit: parsedStyle.widthUnit || 'px',
      align: parsedStyle.align || 'left',
      border: parsedStyle.border,
      rawText
    })
  }

  const handleClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement

    if (target.tagName === 'IMG') {
      clickCount.value++
      if (clickCount.value === 1) {
        clickTimer.value = setTimeout(() => {
          if (clickCount.value === 1) {
            handleImagePreview(target as HTMLImageElement)
          }
          clickCount.value = 0
        }, 250)
      } else if (clickCount.value === 2) {
        if (clickTimer.value) {
          clearTimeout(clickTimer.value)
          clickTimer.value = null
        }
        clickCount.value = 0
        handleImageEdit(target as HTMLImageElement, e)
      }
      return
    }

    if (target.classList.contains('copy-btn')) {
      handleCopyClick(target as HTMLElement)
      return
    }
  }

  const handleMouseOver = (e: MouseEvent) => {
    const target = e.target as HTMLElement
    if (target.tagName !== 'IMG') return

    const img = target as HTMLImageElement

    let wrapper = img.parentElement
    if (!wrapper?.classList.contains('img-wrapper')) {
      wrapper = document.createElement('div')
      wrapper.className = 'img-wrapper'
      img.parentNode?.insertBefore(wrapper, img)
      wrapper.appendChild(img)
    }

    if (!isReadMode.value) {
      let deleteBtn = wrapper.querySelector('.img-delete-btn') as HTMLElement
      if (!deleteBtn) {
        deleteBtn = document.createElement('div')
        deleteBtn.className = 'img-delete-btn'
        deleteBtn.innerHTML =
          '<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M17 6h5v2h-2v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8H2V6h5V3a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v3zm1 2H6v12h12V8zm-9 3h2v6H9v-6zm4 0h2v6h-2v-6zM9 4v2h6V4H9z"/></svg>'
        deleteBtn.title = '删除'
        deleteBtn.addEventListener('click', (ev) => {
          ev.stopPropagation()
          const src = img.getAttribute('src') || ''
          const alt = img.getAttribute('alt') || ''
          const rawText = findRawText(src, alt)
          if (rawText) {
            emit('delete-image', rawText)
          }
        })
        wrapper.appendChild(deleteBtn)
      }
    }
  }

  const handleMouseOut = (e: MouseEvent) => {
    const target = e.target as HTMLElement
    if (target.tagName !== 'IMG') return

    const wrapper = target.parentElement
    if (!wrapper?.classList.contains('img-wrapper')) return

    const related = e.relatedTarget as Node | null
    if (related && wrapper.contains(related)) return

    wrapper.replaceWith(target)
  }

  return { showImageViewer, previewImageSrc, handleClick, handleMouseOver, handleMouseOut }
}
