function formatYamlScalar(value: unknown): string {
  if (value === null || value === undefined) return 'null'
  if (typeof value === 'boolean' || typeof value === 'number') return String(value)
  if (typeof value === 'string') {
    if (
      value === ''
      || value.includes('\n')
      || /[:#[\]{},&*!?|>'"%@`]/.test(value)
      || /^(true|false|null|yes|no|on|off|\d+(\.\d+)?)$/i.test(value.trim())
      || value.startsWith(' ')
      || value.endsWith(' ')
    ) {
      return JSON.stringify(value)
    }
    return value
  }
  return JSON.stringify(value)
}

export function toYaml(value: unknown, indent = 0): string {
  const pad = '  '.repeat(indent)

  if (Array.isArray(value)) {
    if (value.length === 0) return '[]'
    return value
      .map((item) => {
        if (item !== null && typeof item === 'object') {
          const nested = toYaml(item, indent + 1)
          const lines = nested.split('\n')
          return `${pad}- ${lines[0].trimStart()}\n${lines.slice(1).join('\n')}`.trimEnd()
        }
        return `${pad}- ${formatYamlScalar(item)}`
      })
      .join('\n')
  }

  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
    if (entries.length === 0) return '{}'
    return entries
      .map(([key, val]) => {
        const safeKey = /^[a-zA-Z0-9_-]+$/.test(key) ? key : JSON.stringify(key)
        if (val !== null && typeof val === 'object') {
          const nested = toYaml(val, indent + 1)
          if (nested === '{}' || nested === '[]') {
            return `${pad}${safeKey}: ${nested}`
          }
          return `${pad}${safeKey}:\n${nested}`
        }
        return `${pad}${safeKey}: ${formatYamlScalar(val)}`
      })
      .join('\n')
  }

  return formatYamlScalar(value)
}
