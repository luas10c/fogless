import { describe, expect, it } from 'vitest'
import { normalizeSpec } from './normalize'

describe('normalizeSpec', () => {
  it('supports OpenAPI 3.0.0 nullable and boolean exclusiveMinimum/exclusiveMaximum', () => {
    const spec = normalizeSpec({
      openapi: '3.0.0',
      info: { title: 'Legacy API', version: '1.0.0' },
      paths: {
        '/items': {
          get: {
            operationId: 'listItems',
            responses: {
              '200': {
                description: 'OK',
                content: {
                  'application/json': {
                    schema: { $ref: '#/components/schemas/Item' }
                  }
                }
              }
            }
          }
        }
      },
      components: {
        schemas: {
          Item: {
            type: 'object',
            properties: {
              note: { type: 'string', nullable: true },
              score: { type: 'number', minimum: 0, exclusiveMinimum: true, maximum: 10, exclusiveMaximum: true }
            }
          }
        }
      }
    })

    const schema = spec.operations[0]?.responses[0]?.content[0]?.schema
    expect(schema?.properties?.note?.nullable).toBe(true)
    expect(schema?.properties?.score?.exclusiveMinimum).toBe(0)
    expect(schema?.properties?.score?.minimum).toBeUndefined()
    expect(schema?.properties?.score?.exclusiveMaximum).toBe(10)
    expect(schema?.properties?.score?.maximum).toBeUndefined()
    expect(spec.models).toHaveLength(1)
    expect(spec.models?.[0]?.name).toBe('Item')
    expect(spec.models?.[0]?.slug).toBe('model-item')
  })

  it('resolves missing or relative server URLs against rawUrl origin', () => {
    const spec = normalizeSpec(
      {
        openapi: '3.1.0',
        info: { title: 'Relative API', version: '1.0.0' },
        servers: [{ url: '/api/v1' }],
        paths: {}
      },
      { rawUrl: 'https://api.example.com/openapi.json' }
    )

    expect(spec.servers[0]?.url).toBe('https://api.example.com/api/v1')
  })

  it('preserves OpenAPI 3.1 sibling keywords alongside $ref', () => {
    const spec = normalizeSpec({
      openapi: '3.1.0',
      info: { title: 'Sibling API', version: '1.0.0' },
      paths: {
        '/planet': {
          get: {
            responses: {
              '200': {
                content: {
                  'application/json': {
                    schema: {
                      $ref: '#/components/schemas/Planet',
                      description: 'Overridden description'
                    }
                  }
                }
              }
            }
          }
        }
      },
      components: {
        schemas: {
          Planet: {
            type: 'object',
            description: 'Base description',
            properties: {
              name: { type: 'string' }
            }
          }
        }
      }
    })

    const schema = spec.operations[0]?.responses[0]?.content[0]?.schema
    expect(schema?.description).toBe('Overridden description')
    expect(schema?.refName).toBe('Planet')
    expect(schema?.properties?.name?.type).toBe('string')
  })

  it('preserves OpenAPI 3.2 security scheme fields and per-operation OAuth2 scopes', () => {
    const spec = normalizeSpec({
      openapi: '3.2.0',
      info: { title: 'OAuth 3.2 API', version: '1.0.0' },
      components: {
        securitySchemes: {
          deviceOAuth: {
            type: 'oauth2',
            deprecated: true,
            oauth2MetadataUrl: 'https://auth.example.com/.well-known/oauth-authorization-server',
            flows: {
              deviceAuthorization: {
                deviceAuthorizationUrl: 'https://auth.example.com/device',
                tokenUrl: 'https://auth.example.com/token',
                scopes: {
                  'read:items': 'Read items',
                  'write:items': 'Write items'
                }
              }
            }
          }
        }
      },
      paths: {
        '/items': {
          get: {
            security: [{ deviceOAuth: ['read:items'] }],
            responses: { '200': { description: 'OK' } }
          }
        }
      }
    })

    const scheme = spec.securitySchemes[0]
    expect(scheme?.deprecated).toBe(true)
    expect(scheme?.oauth2MetadataUrl).toBe('https://auth.example.com/.well-known/oauth-authorization-server')
    expect(scheme?.flows?.deviceAuthorization?.deviceAuthorizationUrl).toBe('https://auth.example.com/device')
    expect(scheme?.flows?.deviceAuthorization?.tokenUrl).toBe('https://auth.example.com/token')
    expect(spec.operations[0]?.securityScopes).toEqual([{ deviceOAuth: ['read:items'] }])
  })

  it('normalizes info metadata, externalDocs, x-tagGroups, and OpenAPI 3.2 tag fields', () => {
    const spec = normalizeSpec({
      'openapi': '3.2.0',
      'info': {
        title: 'Docs API',
        summary: 'Concise summary',
        version: '2.0.0',
        termsOfService: 'https://example.com/terms',
        contact: { name: 'Support', email: 'support@example.com', url: 'https://example.com/support' },
        license: { name: 'MIT', identifier: 'MIT', url: 'https://opensource.org/licenses/MIT' }
      },
      'externalDocs': { url: 'https://docs.example.com', description: 'Developer Guide' },
      'x-tagGroups': [{ name: 'Core', tags: ['items'] }],
      'tags': [
        {
          'name': 'items',
          'x-displayName': 'Items API',
          'summary': 'Manage items',
          'parent': 'resources',
          'kind': 'nav',
          'description': 'Item endpoints',
          'externalDocs': { url: 'https://docs.example.com/items' }
        }
      ],
      'paths': {
        '/items': {
          get: {
            tags: ['items'],
            externalDocs: { url: 'https://docs.example.com/list-items', description: 'Pagination guide' },
            responses: { '200': { description: 'OK' } }
          }
        }
      }
    })

    expect(spec.summary).toBe('Concise summary')
    expect(spec.termsOfService).toBe('https://example.com/terms')
    expect(spec.contact?.email).toBe('support@example.com')
    expect(spec.license?.identifier).toBe('MIT')
    expect(spec.externalDocs?.url).toBe('https://docs.example.com')
    expect(spec.tagGroups).toEqual([{ name: 'Core', tags: ['items'] }])
    expect(spec.groups[0]?.displayName).toBe('Items API')
    expect(spec.groups[0]?.summary).toBe('Manage items')
    expect(spec.groups[0]?.parent).toBe('resources')
    expect(spec.groups[0]?.kind).toBe('nav')
    expect(spec.groups[0]?.externalDocs?.url).toBe('https://docs.example.com/items')
    expect(spec.operations[0]?.externalDocs?.description).toBe('Pagination guide')
  })

  it('supports OpenAPI 3.2 additionalOperations, querystring, itemSchema, dataValue/serializedValue, and defaultMapping', () => {
    const spec = normalizeSpec({
      openapi: '3.2.0',
      info: { title: 'OAS 3.2 Core API', version: '1.0.0' },
      paths: {
        '/events': {
          additionalOperations: {
            PURGE: {
              operationId: 'purgeEvents',
              parameters: [
                {
                  name: 'filter',
                  in: 'querystring',
                  content: {
                    'application/x-www-form-urlencoded': {
                      schema: { type: 'object', properties: { topic: { type: 'string' } } }
                    }
                  }
                }
              ],
              responses: {
                '200': {
                  description: 'Stream',
                  content: {
                    'text/event-stream': {
                      itemSchema: {
                        type: 'object',
                        discriminator: {
                          propertyName: 'kind',
                          defaultMapping: '#/components/schemas/FallbackEvent'
                        },
                        properties: { kind: { type: 'string' } }
                      },
                      examples: {
                        sample: {
                          dataValue: { kind: 'ping' },
                          serializedValue: 'data: {"kind":"ping"}\n\n'
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    })

    const op = spec.operations[0]
    expect(op?.method).toBe('purge')
    expect(op?.additionalOperation).toBe(true)
    expect(op?.parameters[0]?.in).toBe('querystring')
    const media = op?.responses[0]?.content[0]
    expect(media?.itemSchema?.discriminator?.defaultMapping).toBe('#/components/schemas/FallbackEvent')
    expect(media?.examples?.sample).toEqual({ kind: 'ping' })
    expect(media?.serializedExamples?.sample).toBe('data: {"kind":"ping"}\n\n')
  })

  it('normalizes media encoding, response links, and full callbacks', () => {
    const spec = normalizeSpec({
      openapi: '3.1.0',
      info: { title: 'Deep Op API', version: '1.0.0' },
      paths: {
        '/uploads': {
          post: {
            requestBody: {
              required: true,
              content: {
                'multipart/form-data': {
                  schema: {
                    type: 'object',
                    properties: { file: { type: 'string', format: 'binary' } }
                  },
                  encoding: {
                    file: {
                      contentType: 'image/png',
                      style: 'form',
                      explode: false
                    }
                  }
                }
              }
            },
            responses: {
              201: {
                description: 'Created',
                links: {
                  GetUpload: {
                    operationId: 'getUpload',
                    parameters: { id: '$response.body#/id' },
                    description: 'Fetch the uploaded file'
                  }
                }
              }
            },
            callbacks: {
              onComplete: {
                '{$request.body#/callbackUrl}': {
                  post: {
                    summary: 'Upload finished',
                    parameters: [{ name: 'X-Sig', in: 'header', schema: { type: 'string' } }],
                    requestBody: {
                      required: true,
                      content: {
                        'application/json': {
                          schema: { type: 'object', properties: { status: { type: 'string' } } }
                        }
                      }
                    },
                    responses: {
                      200: { description: 'Ack' }
                    }
                  }
                }
              }
            }
          }
        }
      }
    })

    const op = spec.operations[0]
    expect(op?.requestBody?.content[0]?.encoding?.file?.contentType).toBe('image/png')
    expect(op?.requestBody?.content[0]?.encoding?.file?.explode).toBe(false)
    expect(op?.responses[0]?.links?.[0]?.operationId).toBe('getUpload')
    expect(op?.responses[0]?.links?.[0]?.parameters).toEqual({ id: '$response.body#/id' })
    const cb = op?.callbacks?.[0]
    expect(cb?.parameters?.[0]?.name).toBe('X-Sig')
    expect(cb?.requestBody?.required).toBe(true)
    expect(cb?.responses?.[0]?.status).toBe('200')
  })

  it('supports $self, allowEmptyValue, xml.nodeType, and JSON Schema 2020-12 keywords', () => {
    const spec = normalizeSpec({
      openapi: '3.2.0',
      $self: 'https://self.example.com/openapi.json',
      info: { title: 'Schema 2020-12 API', version: '1.0.0' },
      servers: [{ url: '/v2' }],
      paths: {
        '/search': {
          get: {
            parameters: [
              {
                name: 'flag',
                in: 'query',
                allowEmptyValue: true,
                schema: { type: 'string' }
              }
            ],
            responses: {
              200: {
                content: {
                  'application/xml': {
                    schema: {
                      type: 'object',
                      xml: { name: 'Result', nodeType: 'element', namespace: 'https://example.com/ns' },
                      dependentRequired: { a: ['b'] },
                      dependentSchemas: { a: { properties: { b: { type: 'string' } } } },
                      patternProperties: { '^x-': { type: 'string' } },
                      propertyNames: { pattern: '^[a-z]+$' },
                      unevaluatedProperties: false,
                      properties: {
                        tags: {
                          type: 'array',
                          contains: { type: 'string' },
                          minContains: 1,
                          maxContains: 3,
                          unevaluatedItems: false
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    })

    expect(spec.self).toBe('https://self.example.com/openapi.json')
    expect(spec.servers[0]?.url).toBe('https://self.example.com/v2')
    expect(spec.operations[0]?.parameters[0]?.allowEmptyValue).toBe(true)
    const schema = spec.operations[0]?.responses[0]?.content[0]?.schema
    expect(schema?.xml?.nodeType).toBe('element')
    expect(schema?.dependentRequired).toEqual({ a: ['b'] })
    expect(schema?.dependentSchemas?.a?.properties?.b?.type).toBe('string')
    expect(schema?.patternProperties?.['^x-']?.type).toBe('string')
    expect(schema?.propertyNames?.pattern).toBe('^[a-z]+$')
    expect(schema?.unevaluatedProperties).toBe(false)
    expect(schema?.properties?.tags?.contains?.type).toBe('string')
    expect(schema?.properties?.tags?.minContains).toBe(1)
    expect(schema?.properties?.tags?.maxContains).toBe(3)
    expect(schema?.properties?.tags?.unevaluatedItems).toBe(false)
  })
})
