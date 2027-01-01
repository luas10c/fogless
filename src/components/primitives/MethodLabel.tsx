import type { HttpMethodLower } from '../../types'

export interface MethodLabelProps {
  method: HttpMethodLower
  badge?: boolean
  className?: string
}

const TEXT_CLASSES: Record<string, string> = {
  get: 'text-method-get',
  head: 'text-method-head',
  query: 'text-method-query',
  post: 'text-method-post',
  put: 'text-method-put',
  patch: 'text-method-patch',
  delete: 'text-method-delete',
  options: 'text-method-options',
  trace: 'text-method-options'
}

const BADGE_CLASSES: Record<string, string> = {
  get: 'bg-method-get-soft text-method-get',
  head: 'bg-method-head-soft text-method-head',
  query: 'bg-method-query-soft text-method-query',
  post: 'bg-method-post-soft text-method-post',
  put: 'bg-method-put-soft text-method-put',
  patch: 'bg-method-patch-soft text-method-patch',
  delete: 'bg-method-delete-soft text-method-delete',
  options: 'bg-method-options-soft text-method-options',
  trace: 'bg-method-options-soft text-method-options'
}

export function MethodLabel({
  method,
  badge = false,
  className = ''
}: MethodLabelProps) {
  const normalized = method.toLowerCase()
  const colorClass = badge
    ? (BADGE_CLASSES[normalized] ?? 'bg-secondary text-foreground')
    : (TEXT_CLASSES[normalized] ?? 'text-muted')
  const shapeClass = badge
    ? 'rounded-control px-2 py-0.5 text-xs font-semibold'
    : 'text-xs font-semibold'

  return (
    <span
      className={`inline-flex shrink-0 items-center font-mono tracking-wide uppercase ${shapeClass} ${colorClass} ${className}`}
    >
      {method}
    </span>
  )
}
