export const isMarkdownTable = (value: string): boolean => {
  const lines = value
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())

  return (
    lines.length >= 2 &&
    lines[0].startsWith('|') &&
    lines[0].endsWith('|') &&
    /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(lines[1])
  )
}

export const normalizeBlockMarkdown = (value: string): string => {
  if (!isMarkdownTable(value)) return value
  return `\n\n${value.trim()}\n\n`
}
