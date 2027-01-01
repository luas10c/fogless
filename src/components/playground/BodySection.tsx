import { useRef, useState } from 'react'
import { ReactComponent as BracketsCurlyIcon } from '#/assets/brackets-curly.svg'
import { ReactComponent as CaretDownIcon } from '#/assets/caret-down.svg'
import { ReactComponent as UploadSimpleIcon } from '#/assets/upload-simple.svg'
import { ReactComponent as XIcon } from '#/assets/x.svg'
import { buildExample, formatSchemaType } from '../../spec/examples'
import { highlightCode } from '../../spec/highlight'
import type { NormalizedRequestBody, NormalizedSchema } from '../../types'
import { Tab } from '../primitives/Tab'
import { Dropdown } from './Dropdown'
import { FieldRow } from './FieldRow'
import { SectionHeader } from './SectionHeader'
export interface FileFieldEntry {
  key: string
  file: File | null
  files?: File[]
  multiple?: boolean
}

function isBinarySchema(schema: NormalizedSchema | null | undefined): boolean {
  if (!schema) return false
  if (schema.format === 'binary' || schema.contentMediaType) return true
  if (schema.type === 'array' && schema.items) {
    return isBinarySchema(schema.items)
  }
  return false
}

function FileRow({
  name,
  required,
  multiple,
  entry,
  onSelectFiles,
  onClear
}: {
  name: string
  required: boolean
  multiple: boolean
  entry?: FileFieldEntry
  onSelectFiles: (files: File[]) => void
  onClear: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const selectedNames = entry?.files && entry.files.length > 0
    ? entry.files.map((f) => f.name)
    : entry?.file
      ? [entry.file.name]
      : []

  return (
    <div className="flex h-[41px] shrink-0 items-center border-b border-(--req-border)">
      <div className="flex w-60 shrink-0 items-center truncate pr-2 pl-4 font-mono text-[13px] leading-none text-(--req-fg)">
        <span className="truncate">{name}</span>
        {required
          ? (
              <span
                aria-hidden="true"
                className="ml-[2px] translate-y-[-2px] font-mono text-[13px] text-(--req-required)"
              >
                *
              </span>
            )
          : null}
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-2 pr-4">
        <input
          ref={inputRef}
          type="file"
          multiple={multiple}
          className="sr-only"
          onChange={(event) => {
            const list = event.target.files
            if (!list || list.length === 0) return
            onSelectFiles(Array.from(list))
            event.target.value = ''
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex h-[26px] shrink-0 cursor-pointer items-center gap-[6px] rounded-[6px] border border-(--req-border) bg-(--req-dropdown) px-2 font-mono text-[12px] text-(--req-fg) transition-colors hover:border-(--req-accent) hover:text-(--req-accent)"
        >
          <UploadSimpleIcon width={12} height={12} aria-hidden="true" focusable="false" />
          <span>{selectedNames.length > 0 ? 'Change file' : (multiple ? 'Choose files' : 'Choose file')}</span>
        </button>

        {selectedNames.length > 0
          ? (
              <>
                <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-(--req-fg-secondary)">
                  {selectedNames.join(', ')}
                </span>
                <button
                  type="button"
                  aria-label={`Clear ${name}`}
                  onClick={onClear}
                  className="inline-flex size-[22px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-(--req-fg-muted) transition-colors hover:bg-(--req-item-active) hover:text-(--req-fg)"
                >
                  <XIcon width={12} height={12} aria-hidden="true" focusable="false" />
                </button>
              </>
            )
          : (
              <span className="font-mono text-[12px] text-(--req-placeholder)">
                {multiple ? 'No files selected' : 'No file selected'}
              </span>
            )}
      </div>
    </div>
  )
}

export interface BodySchemaProperty {
  name: string
  schema: NormalizedSchema
  required: boolean
  typeLabel: string
  exampleValue: string
}

export function extractBodyProperties(
  schema: NormalizedSchema | null | undefined
): BodySchemaProperty[] {
  if (!schema) return []

  let props: Record<string, NormalizedSchema> = {}
  const requiredSet = new Set<string>(schema.required ?? [])

  if (schema.allOf && schema.allOf.length > 0) {
    for (const part of schema.allOf) {
      if (part.properties) props = { ...props, ...part.properties }
      for (const req of part.required ?? []) requiredSet.add(req)
    }
  } else if (schema.properties) {
    props = schema.properties
  } else {
    return []
  }

  return Object.entries(props).map(([name, propSchema]) => {
    const ex = buildExample(propSchema)
    const exampleValue = ex === null || ex === undefined
      ? ''
      : typeof ex === 'object'
        ? JSON.stringify(ex)
        : String(ex)

    return {
      name,
      schema: propSchema,
      required: requiredSet.has(name),
      typeLabel: formatSchemaType(propSchema),
      exampleValue
    }
  })
}

export interface BodySectionProps {
  title: string
  requestBody: NormalizedRequestBody | null
  contentType: string
  onContentTypeChange: (next: string) => void
  contentTypeMenuOpen: boolean
  onContentTypeMenuOpenChange: (open: boolean) => void
  bodyValues: Record<string, string>
  includedOptional: Set<string>
  onFieldChange: (name: string, value: string, schema: NormalizedSchema) => void
  onIncludeOptional: (name: string, defaultValue: string, schema: NormalizedSchema) => void
  onRemoveOptional?: (name: string) => void
  bodyText: string
  onBodyTextChange: (next: string) => void
  fileFields?: FileFieldEntry[]
  onFileFieldsChange?: (next: FileFieldEntry[]) => void
  editorMode?: 'form' | 'json'
  onEditorModeChange?: (next: 'form' | 'json') => void
}

export function BodySection({
  title,
  requestBody,
  contentType,
  onContentTypeChange,
  contentTypeMenuOpen,
  onContentTypeMenuOpenChange,
  bodyValues,
  includedOptional,
  onFieldChange,
  onIncludeOptional,
  onRemoveOptional,
  bodyText,
  onBodyTextChange,
  fileFields = [],
  onFileFieldsChange,
  editorMode: controlledEditorMode,
  onEditorModeChange
}: BodySectionProps) {
  const types = (() => {
    if (!requestBody) return []
    return Array.from(new Set(requestBody.content.map((m) => m.contentType)))
  })()

  const activeMedia = (() => {
    if (!requestBody) return null
    return (
      requestBody.content.find((m) => m.contentType === contentType)
      ?? requestBody.content[0]
      ?? null
    )
  })()

  const properties = extractBodyProperties(activeMedia?.schema)

  const isMultipart = contentType.includes('multipart/form-data') || contentType.includes('application/form-data')
  const isUrlEncoded = contentType.includes('application/x-www-form-urlencoded')
  const showModeTabs = !isMultipart && !isUrlEncoded && properties.length > 0
  const [internalEditorMode, setInternalEditorMode] = useState<'form' | 'json'>('form')
  const editorMode = controlledEditorMode ?? internalEditorMode
  const setEditorMode = (next: 'form' | 'json') => {
    if (onEditorModeChange) {
      onEditorModeChange(next)
    } else {
      setInternalEditorMode(next)
    }
  }
  const effectiveMode = showModeTabs
    ? editorMode
    : (isMultipart || isUrlEncoded || properties.length > 0 ? 'form' : 'json')

  const highlightedJson = (() => {
    if (effectiveMode !== 'json') return null
    return highlightCode(bodyText || ' ', 'json')
  })()

  if (!requestBody) return null

  const dropdownOptions = types.map((t) => ({ value: t, label: t }))

  const upsertFileField = (fieldName: string, files: File[], multiple: boolean) => {
    if (!onFileFieldsChange) return
    const nextEntry: FileFieldEntry = multiple
      ? { key: fieldName, file: files[0] ?? null, files, multiple: true }
      : { key: fieldName, file: files[0] ?? null, files: undefined, multiple: false }
    const exists = fileFields.some((f) => f.key === fieldName)
    onFileFieldsChange(
      exists
        ? fileFields.map((f) => (f.key === fieldName ? nextEntry : f))
        : [...fileFields, nextEntry]
    )
  }

  const clearFileField = (fieldName: string) => {
    if (!onFileFieldsChange) return
    onFileFieldsChange(fileFields.filter((f) => f.key !== fieldName))
  }

  return (
    <section aria-label={title}>
      <SectionHeader
        icon={(
          <BracketsCurlyIcon
            width={14}
            height={14}
            aria-hidden="true"
            focusable="false"
          />
        )}
        title={title}
        count={properties.length > 0 ? properties.length : undefined}
        right={(
          <div className="flex items-center gap-2">
            {types.length > 1
              ? (
                  <>
                    <button
                      type="button"
                      data-req-dropdown-trigger="content-type"
                      aria-haspopup="menu"
                      aria-expanded={contentTypeMenuOpen}
                      onClick={() => onContentTypeMenuOpenChange(!contentTypeMenuOpen)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-[6px] px-1 py-[2px] font-mono text-[12px] leading-none text-(--req-fg-secondary) transition-colors outline-none hover:text-(--req-fg) focus-visible:text-(--req-fg)"
                    >
                      <span>{contentType}</span>
                      <CaretDownIcon
                        width={12}
                        height={12}
                        aria-hidden="true"
                        focusable="false"
                        className="shrink-0 text-(--req-fg-muted)"
                      />
                    </button>
                    <Dropdown
                      open={contentTypeMenuOpen}
                      onOpenChange={onContentTypeMenuOpenChange}
                      options={dropdownOptions}
                      value={contentType}
                      onSelect={onContentTypeChange}
                      ariaLabel="Content-Type"
                      width={220}
                      align="right"
                    />
                  </>
                )
              : types.length === 1
                ? (
                    <span className="px-1 font-mono text-[12px] leading-none text-(--req-fg-secondary)">
                      {types[0]}
                    </span>
                  )
                : null}

            {showModeTabs
              ? (
                  <Tab.Root
                    value={effectiveMode}
                    onValueChange={(next) => setEditorMode(next as 'form' | 'json')}
                    layoutId="req-body-editor-mode"
                  >
                    <Tab.List aria-label="Body editor mode">
                      <Tab.Trigger value="form">Form</Tab.Trigger>
                      <Tab.Trigger value="json">JSON</Tab.Trigger>
                    </Tab.List>
                  </Tab.Root>
                )
              : null}
          </div>
        )}
      />

      {effectiveMode === 'form' && properties.length > 0
        ? properties.map((prop) => {
            if (isMultipart && isBinarySchema(prop.schema)) {
              const multiple = prop.schema.type === 'array'
              const entry = fileFields.find((f) => f.key === prop.name)
              return (
                <FileRow
                  key={prop.name}
                  name={prop.name}
                  required={prop.required}
                  multiple={multiple}
                  entry={entry}
                  onSelectFiles={(files) => upsertFileField(prop.name, files, multiple)}
                  onClear={() => clearFileField(prop.name)}
                />
              )
            }

            const isIncluded = prop.required || includedOptional.has(prop.name)
            const value = isIncluded
              ? (bodyValues[prop.name] ?? '')
              : ''

            return (
              <FieldRow
                key={prop.name}
                inputId={`req-body-${prop.name}`}
                name={prop.name}
                required={prop.required}
                included={isIncluded}
                typeLabel={prop.typeLabel}
                value={value}
                inputType={prop.schema.format === 'password' ? 'password' : 'text'}
                placeholder={isIncluded ? 'Enter value' : (prop.exampleValue || 'Enter value')}
                onChange={(next) => onFieldChange(prop.name, next, prop.schema)}
                onInclude={() => onIncludeOptional(prop.name, prop.exampleValue, prop.schema)}
                onRemove={!prop.required && onRemoveOptional ? () => onRemoveOptional(prop.name) : undefined}
              />
            )
          })
        : effectiveMode === 'form' && isMultipart
          ? (
              <FileRow
                name="file"
                required={false}
                multiple={false}
                entry={fileFields.find((f) => f.key === 'file')}
                onSelectFiles={(files) => upsertFileField('file', files, false)}
                onClear={() => clearFileField('file')}
              />
            )
          : (
              <div className="p-4">
                <div className="relative min-h-40 w-full overflow-hidden rounded-[8px] border border-(--req-border) bg-(--req-bg) focus-within:border-(--req-accent)">
                  {highlightedJson
                    ? (
                        <pre
                          aria-hidden="true"
                          className="openapi-code pointer-events-none m-0 min-h-40 p-3 font-mono text-[13px] leading-[18.6px] wrap-break-word whitespace-pre-wrap"
                        >
                          <code dangerouslySetInnerHTML={{ __html: highlightedJson.html }} />
                        </pre>
                      )
                    : null}
                  <textarea
                    value={bodyText}
                    onChange={(event) => onBodyTextChange(event.target.value)}
                    spellCheck={false}
                    placeholder="Enter request body"
                    className="absolute inset-0 size-full resize-none border-0 bg-transparent p-3 font-mono text-[13px] leading-[18.6px] text-transparent caret-(--req-fg) outline-none placeholder:text-(--req-placeholder)"
                  />
                </div>
              </div>
            )}
    </section>
  )
}
