import { OverlayScrollbars } from 'overlayscrollbars'
import { type ComponentProps, useEffect, useLayoutEffect, useRef } from 'react'
import { cn } from '#/lib/cn'

const useIsomorphicLayoutEffect
  = typeof window !== 'undefined' ? useLayoutEffect : useEffect

export interface ScrollableProps extends ComponentProps<'div'> {
  overflowX?: 'hidden' | 'scroll' | 'visible'
  overflowY?: 'hidden' | 'scroll' | 'visible'
  fullHeight?: boolean
}

export function Scrollable({
  className = '',
  overflowX = 'hidden',
  overflowY = 'scroll',
  fullHeight = true,
  children,
  onScroll,
  onWheel,
  ...props
}: ScrollableProps) {
  const ref = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)

  useIsomorphicLayoutEffect(() => {
    const element = ref.current
    const viewportElement = viewportRef.current
    if (!element || !viewportElement) return

    let scrollHideTimeout = 0

    const showScrollbarWhileScrolling = () => {
      element.dataset.scrollActive = 'true'
      window.clearTimeout(scrollHideTimeout)
      scrollHideTimeout = window.setTimeout(() => {
        element.dataset.scrollActive = 'false'
      }, 1200)
    }

    const instance = OverlayScrollbars(
      {
        target: element,
        elements: {
          viewport: viewportElement,
          padding: false,
          content: false
        }
      },
      {
        scrollbars: {
          visibility: 'visible',
          autoHide: 'move',
          autoHideDelay: 1200,
          theme: 'os-theme-openapi',
          clickScroll: true,
          pointers: ['mouse', 'touch', 'pen']
        },
        overflow: {
          x: overflowX,
          y: overflowY
        }
      }
    )

    element.dataset.scrollActive = 'false'
    viewportElement.addEventListener('scroll', showScrollbarWhileScrolling, {
      passive: true
    })
    element.addEventListener('wheel', showScrollbarWhileScrolling, {
      passive: true
    })
    element.addEventListener('touchstart', showScrollbarWhileScrolling, {
      passive: true
    })
    element.addEventListener('touchmove', showScrollbarWhileScrolling, {
      passive: true
    })

    return () => {
      window.clearTimeout(scrollHideTimeout)
      viewportElement.removeEventListener('scroll', showScrollbarWhileScrolling)
      element.removeEventListener('wheel', showScrollbarWhileScrolling)
      element.removeEventListener('touchstart', showScrollbarWhileScrolling)
      element.removeEventListener('touchmove', showScrollbarWhileScrolling)
      instance.destroy()
    }
  }, [overflowX, overflowY])

  return (
    <div
      ref={ref}
      data-scrollable
      data-overlayscrollbars-initialize
      className={cn(
        fullHeight && 'h-full',
        'overflow-auto overscroll-none scroll-smooth',
        className
      )}
      onScroll={onScroll}
      onWheel={onWheel}
      {...props}
    >
      <div
        ref={viewportRef}
        data-scrollable-viewport
        className={cn(
          fullHeight ? 'h-full' : 'w-full',
          'overscroll-none scroll-smooth'
        )}
      >
        {children}
      </div>
    </div>
  )
}

export default Scrollable
