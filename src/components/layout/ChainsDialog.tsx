import { useEnvironments } from '#/contexts/environments'
import type { NormalizedOperation } from '../../types'
import { Badge } from '../primitives/Badge'
import { Dialog } from '../primitives/Dialog'
import { ChainsTab } from './ChainsTab'

export interface ChainsDialogProps {
  open: boolean
  onClose: () => void
  operations: NormalizedOperation[]
}

export function ChainsDialog({
  open,
  onClose,
  operations
}: ChainsDialogProps) {
  const { extractionRules } = useEnvironments()

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content size="wide">
          <Dialog.Header>
            <div className="flex items-center gap-2">
              <Dialog.Title>Request Chains</Dialog.Title>
              {extractionRules.length > 0
                ? <Badge tone="neutral">{extractionRules.length}</Badge>
                : null}
            </div>
            <Dialog.Close />
          </Dialog.Header>

          <ChainsTab operations={operations} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
