import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { ReactComponent as CheckIcon } from '#/assets/check.svg'
import { ReactComponent as CopyIcon } from '#/assets/copy.svg'
import { Tooltip } from './Tooltip'

export interface CopyButtonProps {
  text: string
  label?: string
  copiedLabel?: string
  variant?: 'icon' | 'button'
  showCopiedText?: boolean
  resetDelayMs?: number
  className?: string
}

export function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied',
  variant = 'icon',
  showCopiedText = variant === 'button',
  resetDelayMs = 1200,
  className = ''
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false)
  const timeoutRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current)
      }
      timeoutRef.current = window.setTimeout(() => {
        setCopied(false)
        timeoutRef.current = null
      }, resetDelayMs)
    } catch {
      setCopied(false)
    }
  }

  const button = (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? copiedLabel : label}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-control border border-border bg-card-elevated text-xs font-medium text-muted transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${variant === 'icon' ? 'size-7' : 'h-7 px-2.5'} ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {copied
          ? (
              <motion.span
                key="check"
                initial={{ scale: 0.75, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.75, opacity: 0 }}
                transition={{ duration: 0.14 }}
                className="inline-flex items-center gap-1 text-method-get"
              >
                <CheckIcon width={14} height={14} aria-hidden="true" focusable="false" />
                {showCopiedText ? <span>{copiedLabel}</span> : null}
              </motion.span>
            )
          : (
              <motion.span
                key="copy"
                initial={{ scale: 0.75, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.75, opacity: 0 }}
                transition={{ duration: 0.14 }}
                className="inline-flex items-center gap-1"
              >
                <CopyIcon width={14} height={14} aria-hidden="true" focusable="false" />
                {variant === 'button' ? <span>{label}</span> : null}
              </motion.span>
            )}
      </AnimatePresence>
    </button>
  )

  if (variant !== 'icon') return button

  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{button}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="top">{copied ? copiedLabel : label}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
