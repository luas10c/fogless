import { useFormatForDisplay, type Hotkey } from '@tanstack/react-hotkeys'
import { ReactComponent as XIcon } from '#/assets/x.svg'
import { Dialog } from '../primitives/Dialog'
import { IconButton } from '../primitives/IconButton'
import { Kbd } from '../primitives/Kbd'

export interface ShortcutEntry {
  hotkey: Hotkey | string[]
  description: string
}

export interface ShortcutsDialogProps {
  open: boolean
  onClose: () => void
  title?: string
  closeLabel?: string
}

const SHORTCUT_GROUPS: Array<{ title: string, items: ShortcutEntry[] }> = [
  {
    title: 'Navigation',
    items: [
      { hotkey: 'Mod+K', description: 'Open search' },
      { hotkey: 'Mod+B', description: 'Toggle sidebar' },
      { hotkey: 'J', description: 'Next endpoint' },
      { hotkey: 'K', description: 'Previous endpoint' },
      { hotkey: ['G', 'O'], description: 'Go to API overview' }
    ]
  },
  {
    title: 'Request & Tools',
    items: [
      { hotkey: 'T', description: 'Open request modal' },
      { hotkey: 'Mod+Enter', description: 'Send request (in modal)' },
      { hotkey: 'Mod+,', description: 'Open settings' },
      { hotkey: '?', description: 'Show keyboard shortcuts' }
    ]
  }
]

function ShortcutKeycaps({ hotkey }: { hotkey: Hotkey | string[] }) {
  const formatForDisplay = useFormatForDisplay()

  if (Array.isArray(hotkey)) {
    return (
      <span className="inline-flex items-center gap-1">
        {hotkey.map((step, idx) => (
          <span key={step} className="inline-flex items-center gap-1">
            {idx > 0 ? <span className="text-xs text-muted">then</span> : null}
            <Kbd>{step}</Kbd>
          </span>
        ))}
      </span>
    )
  }

  const label = formatForDisplay(hotkey)
  return <Kbd>{label}</Kbd>
}

export function ShortcutsDialog({
  open,
  onClose,
  title = 'Keyboard shortcuts',
  closeLabel = 'Close'
}: ShortcutsDialogProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content size="md">
          <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
            <Dialog.Title className="m-0 text-sm font-semibold text-foreground">
              {title}
            </Dialog.Title>
            <IconButton label={closeLabel} size="sm" onClick={onClose}>
              <XIcon width={14} height={14} aria-hidden="true" focusable="false" />
            </IconButton>
          </div>

          <div className="flex flex-col gap-5 px-5 py-4">
            {SHORTCUT_GROUPS.map((group) => (
              <div key={group.title} className="flex flex-col gap-1.5">
                <h3 className="m-0 text-xs font-semibold tracking-wide text-muted uppercase">
                  {group.title}
                </h3>
                <div className="flex flex-col divide-y divide-border rounded-card border border-border bg-card">
                  {group.items.map((item) => (
                    <div
                      key={item.description}
                      className="flex items-center justify-between gap-4 px-3.5 py-2.5"
                    >
                      <span className="text-xs text-foreground">
                        {item.description}
                      </span>
                      <ShortcutKeycaps hotkey={item.hotkey} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
