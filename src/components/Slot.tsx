import {
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
  type Ref
} from 'react'
import { cn } from '#/lib/cn'

type AnyProps = Record<string, unknown>

function mergeRefs<T>(
  ...refs: Array<Ref<T> | undefined>
): (node: T | null) => void {
  return (node) => {
    for (const ref of refs) {
      if (typeof ref === 'function') {
        ref(node)
      } else if (ref && typeof ref === 'object') {
        ;(ref as { current: T | null }).current = node
      }
    }
  }
}

function mergeProps(slotProps: AnyProps, childProps: AnyProps): AnyProps {
  const merged: AnyProps = { ...childProps }

  for (const [key, slotValue] of Object.entries(slotProps)) {
    const childValue = childProps[key]

    if (
      /^on[A-Z]/.test(key)
      && typeof slotValue === 'function'
      && typeof childValue === 'function'
    ) {
      merged[key] = (...args: unknown[]) => {
        ;(childValue as (...a: unknown[]) => unknown)(...args)
        ;(slotValue as (...a: unknown[]) => unknown)(...args)
      }
    } else if (key === 'style' && slotValue && childValue) {
      merged[key] = {
        ...(slotValue as Record<string, unknown>),
        ...(childValue as Record<string, unknown>)
      }
    } else if (key === 'className') {
      merged[key] = cn(slotValue as string, childValue as string)
    } else if (slotValue !== undefined && key !== 'children') {
      merged[key] = childValue !== undefined ? childValue : slotValue
    }
  }

  return merged
}

export interface SlotProps extends AnyProps {
  children?: ReactNode
  ref?: Ref<unknown>
}

export function Slot({ children, ref, ...slotProps }: SlotProps) {
  if (!isValidElement(children)) {
    return null
  }

  const child = children as ReactElement<AnyProps>
  const childRef = child.props.ref as Ref<unknown> | undefined
  const mergedProps = mergeProps(slotProps, child.props)

  return cloneElement(child, {
    ...mergedProps,
    ref: ref || childRef ? mergeRefs(ref, childRef) : undefined
  })
}

export default Slot
