import { useFormatForAria, useFormatForDisplay } from '@tanstack/react-hotkeys'
import { ReactComponent as CircleNotchIcon } from '#/assets/circle-notch.svg'
import { ReactComponent as PaperPlaneRightIcon } from '#/assets/paper-plane-right.svg'

export interface SendButtonProps {
  loading: boolean
  onSend: () => void
  onCancel: () => void
  sendLabel?: string
  cancelLabel?: string
}

export function SendButton({
  loading,
  onSend,
  onCancel,
  sendLabel = 'Send',
  cancelLabel = 'Cancel'
}: SendButtonProps) {
  const formatForDisplay = useFormatForDisplay()
  const formatForAria = useFormatForAria()
  const shortcutLabel = formatForDisplay('Mod+Enter')

  if (loading) {
    return (
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex h-10 w-[130px] shrink-0 cursor-pointer items-center justify-center gap-[6px] rounded-[8px] border border-(--req-required) bg-[rgba(255,96,99,0.16)] font-sans text-[13px] font-medium text-(--req-required) transition-opacity outline-none hover:opacity-90 focus-visible:outline-1 focus-visible:outline-(--req-required)"
      >
        <CircleNotchIcon
          width={14}
          height={14}
          aria-hidden="true"
          focusable="false"
          className="shrink-0 animate-spin"
        />
        <span>{cancelLabel}</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={onSend}
      aria-keyshortcuts={formatForAria('Mod+Enter')}
      className="inline-flex h-10 w-[130px] shrink-0 cursor-pointer items-center justify-center gap-[6px] rounded-[8px] bg-primary font-sans text-[13px] font-medium text-primary-foreground transition-opacity outline-none hover:opacity-90 focus-visible:outline-1 focus-visible:outline-primary"
    >
      <PaperPlaneRightIcon
        width={14}
        height={14}
        aria-hidden="true"
        focusable="false"
        className="shrink-0"
      />
      <span>{sendLabel}</span>
      <span className="font-sans text-[12px] font-normal text-(--req-send-kbd)">
        {shortcutLabel}
      </span>
    </button>
  )
}
