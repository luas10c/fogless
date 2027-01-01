import { Card } from '../primitives/Card'
import type { NormalizedParameter } from '../../types'
import { ParameterItem } from './ParameterItem'

export interface ParameterSectionProps {
  parameters: NormalizedParameter[]
  labels: {
    parameters: string
    pathParams: string
    queryParams: string
    headerParams: string
    cookieParams: string
    required: string
    optional: string
    deprecated: string
  }
}

export function ParameterSection({
  parameters,
  labels
}: ParameterSectionProps) {
  if (parameters.length === 0) return null

  return (
    <section id="parameters" className="mt-10">
      <h2 className="m-0 mb-3 text-[21px] leading-7 font-semibold tracking-tight text-foreground">
        {labels.parameters}
      </h2>
      <Card elevated className="overflow-clip rounded-xl">
        {parameters.map((param) => (
          <ParameterItem
            key={`${param.in}:${param.name}`}
            parameter={param}
            requiredLabel={labels.required}
            optionalLabel={labels.optional}
            deprecatedLabel={labels.deprecated}
          />
        ))}
      </Card>
    </section>
  )
}
