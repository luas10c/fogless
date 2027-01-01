import '@xyflow/react/dist/style.css'
import {
  Background,
  Controls,
  type Edge,
  Handle,
  MiniMap,
  type Node,
  type NodeProps,
  Position,
  ReactFlow
} from '@xyflow/react'
import { useEffect, useMemo, useState } from 'react'
import { useEnvironments } from '#/contexts/environments'
import {
  type ApiGraphData,
  type ApiGraphMode,
  type ApiGraphNodeData,
  buildEventsGraph,
  buildFlowGraph,
  buildModelGraph
} from '#/lib/api-graph'
import { cn } from '#/lib/cn'
import type { NormalizedApiSpec } from '#/types'
import { Dialog } from '../primitives/Dialog'
import { Tab } from '../primitives/Tab'

export interface ApiGraphDialogProps {
  open: boolean
  onClose: () => void
  api: NormalizedApiSpec
  initialMode?: ApiGraphMode
  onNavigate?: (slug: string) => void
}

type StyledNode = Node<ApiGraphNodeData, 'apiNode'>

function ApiGraphNodeCard({ data }: NodeProps<StyledNode>) {
  const isInteractive = Boolean(data.slug)
  const badgeTone = data.kind === 'webhook' || data.kind === 'callback'
    ? 'bg-accent-soft text-accent'
    : data.kind === 'variable'
      ? 'bg-method-get-soft text-method-get'
      : data.kind === 'api' || data.kind === 'client'
        ? 'bg-primary text-primary-foreground'
        : 'bg-secondary text-muted'

  return (
    <div
      className={cn(
        'w-full rounded-xl border border-border bg-card px-3 py-2 text-left text-foreground shadow-sm transition-colors',
        isInteractive && 'cursor-pointer hover:border-border-strong'
      )}
    >
      <Handle type="target" position={Position.Left} className="bg-border-strong!" />
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-mono text-xs font-semibold text-foreground">
          {data.label}
        </span>
        {data.badge
          ? (
              <span className={cn('shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase', badgeTone)}>
                {data.badge}
              </span>
            )
          : null}
      </div>
      {data.subtitle
        ? (
            <div className="mt-0.5 truncate font-mono text-[10px] text-muted">
              {data.subtitle}
            </div>
          )
        : null}
      {data.fields && data.fields.length > 0
        ? (
            <div className="mt-1.5 border-t border-border pt-1 font-mono text-[10px] text-muted">
              {data.fields.map((field) => (
                <div key={field} className="truncate">{field}</div>
              ))}
            </div>
          )
        : null}
      <Handle type="source" position={Position.Right} className="bg-border-strong!" />
    </div>
  )
}

const NODE_TYPES = { apiNode: ApiGraphNodeCard }

const EDGE_COLORS: Record<string, string> = {
  discriminator: 'var(--openapi-accent)',
  chain: 'var(--method-get, #10b981)',
  link: 'var(--openapi-accent)',
  event: 'var(--openapi-accent)',
  allOf: 'var(--openapi-muted)',
  oneOf: 'var(--openapi-accent)',
  anyOf: 'var(--openapi-muted)',
  ref: 'var(--openapi-border-strong)'
}

async function computeElkLayout(graph: ApiGraphData): Promise<{ nodes: StyledNode[], edges: Edge[] }> {
  const { default: ELK } = await import('elkjs/lib/elk.bundled.js')
  const elk = new ELK()

  const elkGraph = await elk.layout({
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.spacing.nodeNode': '40',
      'elk.layered.spacing.nodeNodeBetweenLayers': '80'
    },
    children: graph.nodes.map((n) => ({
      id: n.id,
      width: n.width,
      height: n.height
    })),
    edges: graph.edges.map((e) => ({
      id: e.id,
      sources: [e.source],
      targets: [e.target]
    }))
  })

  const posById = new Map<string, { x: number, y: number }>()
  for (const child of elkGraph.children ?? []) {
    posById.set(child.id, { x: child.x ?? 0, y: child.y ?? 0 })
  }

  const nodes: StyledNode[] = graph.nodes.map((n) => ({
    id: n.id,
    type: 'apiNode',
    position: posById.get(n.id) ?? { x: 0, y: 0 },
    style: { width: n.width },
    data: n.data
  }))

  const edges: Edge[] = graph.edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    label: e.label,
    animated: e.animated,
    style: { stroke: EDGE_COLORS[e.kind] ?? 'var(--openapi-border-strong)', strokeWidth: 1.5 },
    labelStyle: { fontSize: 10, fill: 'var(--openapi-fg)' },
    labelBgStyle: { fill: 'var(--openapi-card)', fillOpacity: 0.9 }
  }))

  return { nodes, edges }
}

export function ApiGraphDialog({
  open,
  onClose,
  api,
  initialMode = 'models',
  onNavigate
}: ApiGraphDialogProps) {
  const { extractionRules } = useEnvironments()
  const [mode, setMode] = useState<ApiGraphMode>(initialMode)
  const [layout, setLayout] = useState<{ nodes: StyledNode[], edges: Edge[] }>({ nodes: [], edges: [] })
  const [loading, setLoading] = useState(false)

  const graphData = useMemo(() => {
    if (mode === 'models') return buildModelGraph(api)
    if (mode === 'flows') return buildFlowGraph(api, extractionRules)
    return buildEventsGraph(api)
  }, [api, extractionRules, mode])

  useEffect(() => {
    if (!open) return
    let cancelled = false

    const run = async () => {
      setLoading(true)
      try {
        const result = await computeElkLayout(graphData)
        if (!cancelled) setLayout(result)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [graphData, open])

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content size="wide" className="h-[82vh]">
          <Dialog.Header>
            <div className="flex flex-wrap items-center gap-3">
              <Dialog.Title>API Graph</Dialog.Title>
              <Tab.Root
                value={mode}
                onValueChange={(next) => setMode(next as ApiGraphMode)}
                layoutId="api-graph-mode"
              >
                <Tab.List aria-label="Graph view">
                  <Tab.Trigger value="models">Models</Tab.Trigger>
                  <Tab.Trigger value="flows">Flows & Chains</Tab.Trigger>
                  <Tab.Trigger value="events">Events</Tab.Trigger>
                </Tab.List>
              </Tab.Root>
            </div>
            <Dialog.Close />
          </Dialog.Header>

          <div className="relative flex-1 bg-panel">
            {loading
              ? (
                  <div className="flex h-full items-center justify-center text-sm text-muted">
                    Computing layout…
                  </div>
                )
              : layout.nodes.length === 0
                ? (
                    <div className="flex h-full items-center justify-center text-sm text-muted">
                      No nodes found for this view.
                    </div>
                  )
                : (
                    <ReactFlow
                      nodes={layout.nodes}
                      edges={layout.edges}
                      nodeTypes={NODE_TYPES}
                      fitView
                      onNodeClick={(_event, node) => {
                        const slug = node.data?.slug
                        if (slug && onNavigate) {
                          onNavigate(slug)
                          onClose()
                        }
                      }}
                    >
                      <Background />
                      <MiniMap />
                      <Controls />
                    </ReactFlow>
                  )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
