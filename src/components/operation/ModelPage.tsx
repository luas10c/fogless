import { createNamedType } from '../../spec/typescript'
import type { Messages } from '../../i18n'
import type { NormalizedModel } from '../../types'
import { Markdown } from '../primitives/Markdown'
import { SchemaCard } from './SchemaCard'

export interface ModelPageProps {
  model: NormalizedModel
  labels: Pick<
    Messages,
    'copyType' | 'copied' | 'filterProperties' | 'emptyObject' | 'noSchema'
  >
  onSelectModel?: (modelName: string) => void
}

export function ModelPage({
  model,
  labels,
  onSelectModel
}: ModelPageProps) {
  const tsType = createNamedType(model.name, model.schema)

  return (
    <div className="max-w-doc">
      <div className="mb-4">
        <div className="mb-1 flex items-center gap-2">
          <span className="inline-flex items-center rounded-md border border-border bg-secondary px-2 py-0.5 font-mono text-[11px] font-medium tracking-wide text-muted uppercase">
            Model
          </span>
        </div>
        <h1 className="m-0 font-mono text-[26px] leading-tight font-semibold tracking-tight text-foreground">
          {model.name}
        </h1>
        {model.schema.description
          ? (
              <div className="mt-2 text-sm text-muted">
                <Markdown content={model.schema.description} />
              </div>
            )
          : null}
      </div>

      <SchemaCard
        rootLabel={model.name}
        content={[
          {
            contentType: 'application/json',
            schema: model.schema
          }
        ]}
        activeContentType="application/json"
        onContentTypeChange={() => {}}
        tsType={tsType}
        panelKey={`model-${model.slug}`}
        onSelectModel={onSelectModel}
        labels={labels}
      />
    </div>
  )
}
