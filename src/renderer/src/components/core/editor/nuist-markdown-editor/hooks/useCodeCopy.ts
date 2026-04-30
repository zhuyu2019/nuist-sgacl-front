export function useCodeCopy() {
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
        // fallback
      })
  }
  return { handleCopyClick }
}
