import type { Messages } from '../../i18n'
import type { NormalizedApiSpec, NormalizedOperation } from '../../types'
import { RequestModal } from './RequestModal'

export interface PlaygroundProps {
  open: boolean
  onClose: () => void
  api: NormalizedApiSpec
  operation: NormalizedOperation
  messages: Messages
  proxyUrl?: string
  onOpenEnvironments?: () => void
  onOpenChains?: () => void
  onOpenHistory?: () => void
  onOpenAuthorize?: () => void
}

export function Playground(props: PlaygroundProps) {
  return <RequestModal {...props} />
}
