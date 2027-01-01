import { describe, expect, it } from 'vitest'
import { normalizeSpec } from '../spec/normalize'
import { buildEventsGraph, buildFlowGraph, buildModelGraph } from './api-graph'

describe('api-graph', () => {
  it('builds model dependency graph with $ref and discriminator edges', () => {
    const spec = normalizeSpec({
      openapi: '3.2.0',
      info: { title: 'Models API', version: '1.0.0' },
      paths: {},
      components: {
        schemas: {
          Order: {
            type: 'object',
            properties: {
              item: { $ref: '#/components/schemas/Item' }
            }
          },
          Item: {
            type: 'object',
            properties: { id: { type: 'string' } }
          },
          Event: {
            oneOf: [{ $ref: '#/components/schemas/Order' }],
            discriminator: {
              propertyName: 'type',
              mapping: { order: '#/components/schemas/Order' },
              defaultMapping: '#/components/schemas/Item'
            }
          }
        }
      }
    })

    const graph = buildModelGraph(spec)
    expect(graph.nodes).toHaveLength(3)
    expect(graph.edges.some((e) => e.source === 'model:Order' && e.target === 'model:Item')).toBe(true)
    expect(graph.edges.some((e) => e.kind === 'discriminator' && e.target === 'model:Item')).toBe(true)
  })

  it('builds flow graph from responses.links and extraction rules', () => {
    const spec = normalizeSpec({
      openapi: '3.1.0',
      info: { title: 'Flow API', version: '1.0.0' },
      paths: {
        '/login': {
          post: {
            operationId: 'login',
            responses: {
              200: {
                description: 'OK',
                links: {
                  GetMe: { operationId: 'getMe' }
                }
              }
            }
          }
        },
        '/me': {
          get: {
            operationId: 'getMe',
            responses: { 200: { description: 'OK' } }
          }
        }
      }
    })

    const graph = buildFlowGraph(spec, [
      {
        id: 'r1',
        operationId: 'login',
        variableName: 'access_token',
        source: 'body',
        path: '$.token'
      }
    ])

    expect(graph.edges.some((e) => e.kind === 'link')).toBe(true)
    expect(graph.edges.some((e) => e.kind === 'chain' && e.label === 'access_token')).toBe(true)
  })

  it('builds events topology graph with webhooks and callbacks', () => {
    const spec = normalizeSpec({
      openapi: '3.1.0',
      info: { title: 'Events API', version: '1.0.0' },
      webhooks: {
        orderCreated: {
          post: {
            operationId: 'onOrderCreated',
            responses: { 200: { description: 'OK' } }
          }
        }
      },
      paths: {
        '/subscribe': {
          post: {
            operationId: 'subscribe',
            callbacks: {
              onEvent: {
                '{$request.body#/url}': {
                  post: { responses: { 200: { description: 'OK' } } }
                }
              }
            },
            responses: { 200: { description: 'OK' } }
          }
        }
      }
    })

    const graph = buildEventsGraph(spec)
    expect(graph.nodes.some((n) => n.data.kind === 'webhook')).toBe(true)
    expect(graph.nodes.some((n) => n.data.kind === 'callback')).toBe(true)
  })
})
