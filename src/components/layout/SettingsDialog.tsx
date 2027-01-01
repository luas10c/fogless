import { ReactComponent as XIcon } from '#/assets/x.svg'
import { useSettings, type LayoutDensity } from '../../contexts/settings'
import type { Messages } from '../../i18n'
import type { LanguageOption, LocaleCode } from '../../types'
import { Dialog } from '../primitives/Dialog'
import { IconButton } from '../primitives/IconButton'
import { Switch } from '../primitives/Switch'
import { Select } from '../Select'
import { ThemeSwitch } from './ThemeSwitch'

const SNIPPET_LANGUAGE_OPTIONS = [
  { value: 'curl', label: 'cURL' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'go', label: 'Go' },
  { value: 'python', label: 'Python' },
  { value: 'java', label: 'Java' },
  { value: 'csharp', label: 'C#' },
  { value: 'rust', label: 'Rust' },
  { value: 'ruby', label: 'Ruby' }
]

export interface SettingsDialogProps {
  open: boolean
  onClose: () => void
  languages: LanguageOption[]
  locale: LocaleCode
  onLocaleChange: (locale: LocaleCode) => void
  labels: Messages
}

export function SettingsDialog({
  open,
  onClose,
  languages,
  locale,
  onLocaleChange,
  labels
}: SettingsDialogProps) {
  const {
    density,
    setDensity,
    snippetLang,
    setSnippetLang,
    codeWrap,
    setCodeWrap
  } = useSettings()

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
          <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="m-0 text-sm font-semibold text-foreground">
                {labels.settings}
              </Dialog.Title>
              <Dialog.Description className="m-0 mt-0.5 text-xs text-muted">
                {labels.settingsDescription}
              </Dialog.Description>
            </div>
            <IconButton label={labels.close} size="sm" onClick={onClose}>
              <XIcon width={16} height={16} aria-hidden="true" focusable="false" />
            </IconButton>
          </div>

          <div className="flex flex-col divide-y divide-border px-5 py-2">
            <div className="flex items-center justify-between gap-4 py-3.5">
              <span className="text-xs font-medium text-foreground">
                {labels.theme}
              </span>
              <ThemeSwitch
                variant="labeled"
                label={labels.theme}
                labels={{
                  system: labels.themeSystem,
                  light: labels.themeLight,
                  dark: labels.themeDark
                }}
              />
            </div>

            {languages.length > 1
              ? (
                  <div className="flex items-center justify-between gap-4 py-3.5">
                    <span className="text-xs font-medium text-foreground">
                      {labels.language}
                    </span>
                    <Select.Root
                      value={locale}
                      onValueChange={(next) => onLocaleChange(next as LocaleCode)}
                    >
                      <Select.Trigger aria-label={labels.language} className="w-40">
                        <Select.Value />
                      </Select.Trigger>
                      <Select.Content align="end">
                        {languages.map((lang) => (
                          <Select.Item
                            key={lang.code}
                            value={lang.code}
                            label={lang.label}
                          >
                            {lang.label}
                          </Select.Item>
                        ))}
                      </Select.Content>
                    </Select.Root>
                  </div>
                )
              : null}

            <div className="flex items-center justify-between gap-4 py-3.5">
              <span className="text-xs font-medium text-foreground">
                {labels.density}
              </span>
              <Select.Root
                value={density}
                onValueChange={(next) => setDensity(next as LayoutDensity)}
              >
                <Select.Trigger aria-label={labels.density} className="w-40">
                  <Select.Value
                    fallbackLabel={
                      density === 'compact'
                        ? labels.densityCompact
                        : labels.densityComfortable
                    }
                  />
                </Select.Trigger>
                <Select.Content align="end">
                  <Select.Item
                    value="comfortable"
                    label={labels.densityComfortable}
                  >
                    {labels.densityComfortable}
                  </Select.Item>
                  <Select.Item value="compact" label={labels.densityCompact}>
                    {labels.densityCompact}
                  </Select.Item>
                </Select.Content>
              </Select.Root>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <span className="text-xs font-medium text-foreground">
                {labels.defaultSnippetLang}
              </span>
              <Select.Root
                value={snippetLang}
                onValueChange={setSnippetLang}
              >
                <Select.Trigger
                  aria-label={labels.defaultSnippetLang}
                  className="w-40"
                >
                  <Select.Value />
                </Select.Trigger>
                <Select.Content align="end">
                  {SNIPPET_LANGUAGE_OPTIONS.map((opt) => (
                    <Select.Item
                      key={opt.value}
                      value={opt.value}
                      label={opt.label}
                    >
                      {opt.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <div className="min-w-0">
                <div className="text-xs font-medium text-foreground">
                  {labels.codeWrap}
                </div>
                <div className="mt-0.5 text-xs text-muted">
                  {labels.codeWrapDescription}
                </div>
              </div>
              <Switch.Root checked={codeWrap} onCheckedChange={setCodeWrap}>
                <Switch.Control aria-label={labels.codeWrap}>
                  <Switch.Thumb />
                </Switch.Control>
              </Switch.Root>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
