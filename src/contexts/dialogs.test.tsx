import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { DialogsProvider, useDialogs } from './dialogs'

function wrapper({ children }: { children: ReactNode }) {
  return <DialogsProvider>{children}</DialogsProvider>
}

describe('DialogsProvider', () => {
  it('opens, closes, and supports stacked dialogs while tracking loaded state', () => {
    const { result } = renderHook(() => useDialogs(), { wrapper })

    expect(result.current.hasAnyOpen).toBe(false)
    expect(result.current.isOpen('playground')).toBe(false)
    expect(result.current.hasLoaded('themeBuilder')).toBe(false)

    act(() => {
      result.current.open('playground')
      result.current.open('chains')
    })

    expect(result.current.hasAnyOpen).toBe(true)
    expect(result.current.isOpen('playground')).toBe(true)
    expect(result.current.isOpen('chains')).toBe(true)
    expect(result.current.hasLoaded('chains')).toBe(true)

    act(() => {
      result.current.close('chains')
    })

    expect(result.current.isOpen('chains')).toBe(false)
    expect(result.current.hasLoaded('chains')).toBe(true)
    expect(result.current.isOpen('playground')).toBe(true)
  })

  it('toggles a dialog open and closed', () => {
    const { result } = renderHook(() => useDialogs(), { wrapper })

    act(() => {
      result.current.toggle('shortcuts')
    })
    expect(result.current.isOpen('shortcuts')).toBe(true)

    act(() => {
      result.current.toggle('shortcuts')
    })
    expect(result.current.isOpen('shortcuts')).toBe(false)
  })
})
