import { useMemo } from 'react'
import { ReactComponent as CaretDownIcon } from '#/assets/caret-down.svg'
import { highlightCode } from '../../spec/highlight'
import type { CodeSample } from '../../types'
import { Scrollable } from '../primitives/Scrollable'
import { CopyButton } from './CopyButton'
import { Dropdown } from './Dropdown'

export interface CodePanelProps {
  samples: CodeSample[]
  activeLang: string
  onLangChange: (lang: string) => void
  langMenuOpen: boolean
  onLangMenuOpenChange: (open: boolean) => void
}

export function CodePanel({
  samples,
  activeLang,
  onLangChange,
  langMenuOpen,
  onLangMenuOpenChange
}: CodePanelProps) {
  const activeSample = samples.find((s) => s.lang === activeLang) ?? samples[0]

  const highlighted = useMemo(() => {
    if (!activeSample) return ''
    return highlightCode(activeSample.source, activeSample.lang).html
  }, [activeSample])

  const options = samples.map((s) => ({
    value: s.lang,
    label: s.label
  }))

  return (
    <section
      aria-label="Request code snippet"
      className="flex h-[198px] shrink-0 flex-col border-b border-(--req-border)"
    >
      <div className="flex h-10 shrink-0 items-center justify-end gap-2 border-b border-(--req-border) pr-3 pl-4">
        <div className="relative flex items-center">
          <button
            type="button"
            data-req-dropdown-trigger="code-lang"
            aria-haspopup="menu"
            aria-expanded={langMenuOpen}
            onClick={() => onLangMenuOpenChange(!langMenuOpen)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-[6px] px-1 py-[2px] font-mono text-[12px] leading-none text-(--req-fg-secondary) transition-colors outline-none hover:text-(--req-fg) focus-visible:text-(--req-fg)"
          >
            <span>{activeSample?.label ?? 'cURL'}</span>
            <CaretDownIcon
              width={12}
              height={12}
              aria-hidden="true"
              focusable="false"
              className="shrink-0 text-(--req-fg-muted)"
            />
          </button>

          <Dropdown
            open={langMenuOpen}
            onOpenChange={onLangMenuOpenChange}
            options={options}
            value={activeSample?.lang ?? 'curl'}
            onSelect={onLangChange}
            ariaLabel="Code language"
            width={160}
            align="right"
          />
        </div>

        <CopyButton
          text={activeSample?.source ?? ''}
          label="Copy code"
          copiedLabel="Copied"
        />
      </div>

      <Scrollable
        overflowX="scroll"
        overflowY="scroll"
        className="req-code min-h-0 flex-1"
      >
        <div
          className="px-4 py-3 font-mono text-[13px] leading-[18.6px]"
          dangerouslySetInnerHTML={{ __html: highlighted }}
        />
      </Scrollable>
    </section>
  )
}
