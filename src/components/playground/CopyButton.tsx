import { useEffect, useRef, useState } from 'react'
import { ReactComponent as CheckIcon } from '#/assets/check.svg'
import { ReactComponent as ClipboardIcon } from '#/assets/clipboard.svg'
import { Tooltip } from '../primitives/Tooltip'

export interface ReqCopyButtonProps {
  text: string
  label?: string
  copiedLabel?: string
  className?: string
}

export function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied',
  className = ''
}: ReqCopyButtonProps) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false)
        timerRef.current = null
      }, 1200)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? copiedLabel : label}
          className={`inline-flex size-[24px] cursor-pointer items-center justify-center rounded-[6px] text-(--req-fg-muted) transition-colors hover:bg-(--req-item-active) hover:text-(--req-fg) focus-visible:outline-1 focus-visible:outline-(--req-accent) ${className}`}
        >
          {copied
            ? (
                <CheckIcon
                  width={14}
                  height={14}
                  aria-hidden="true"
                  focusable="false"
                  className="text-(--req-accent)"
                />
              )
            : (
                <ClipboardIcon
                  width={14}
                  height={14}
                  aria-hidden="true"
                  focusable="false"
                />
              )}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="top">{copied ? copiedLabel : label}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
