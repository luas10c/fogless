import type {
  CodeSample,
  NormalizedApiSpec,
  NormalizedOperation
} from '../types'
import {
  buildRequest,
  type BuiltRequest,
  resolveServerUrl
} from '../components/playground/build-request'
import { buildExample } from './examples'

function quoteShell(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()
}

export function buildSnippetsFromRequest(
  built: BuiltRequest,
  methodLower: string,
  customSamples: CodeSample[] = []
): CodeSample[] {
  const headerEntries = Object.entries(built.headers)

  const curlLines = [`curl -X ${built.method} ${quoteShell(built.url)}`]
  for (const [k, v] of headerEntries) {
    curlLines.push(`  -H ${quoteShell(`${k}: ${v}`)}`)
  }
  if (built.rawBody) {
    curlLines.push(`  -d ${quoteShell(built.rawBody)}`)
  }

  const fetchOpts: Record<string, unknown> = { method: built.method }
  if (headerEntries.length > 0) fetchOpts.headers = built.headers
  const fetchInit = JSON.stringify(fetchOpts, null, 2)
  const jsBody = built.rawBody
    ? fetchInit.replace(
        /\}$/,
        `  body: JSON.stringify(${built.rawBody.replace(/\n/g, '\n  ')})\n}`
      )
    : fetchInit
  const jsSource = [
    `const response = await fetch(${JSON.stringify(built.url)}, ${jsBody})`,
    'const data = await response.json()',
    'console.log(data)'
  ].join('\n')

  const goImports = built.rawBody
    ? '(\n\t"fmt"\n\t"io"\n\t"net/http"\n\t"strings"\n)'
    : '(\n\t"fmt"\n\t"io"\n\t"net/http"\n)'
  const goReq = built.rawBody
    ? `\tbody := strings.NewReader(\`${built.rawBody}\`)\n\treq, _ := http.NewRequest("${built.method}", "${built.url}", body)`
    : `\treq, _ := http.NewRequest("${built.method}", "${built.url}", nil)`
  const goHeaders = headerEntries
    .map(([k, v]) => `\treq.Header.Add(${JSON.stringify(k)}, ${JSON.stringify(v)})`)
    .join('\n')
  const goSource = [
    'package main',
    '',
    `import ${goImports}`,
    '',
    'func main() {',
    goReq,
    ...(goHeaders ? [goHeaders] : []),
    '\tres, _ := http.DefaultClient.Do(req)',
    '\tdefer res.Body.Close()',
    '\tdata, _ := io.ReadAll(res.Body)',
    '\tfmt.Println(string(data))',
    '}'
  ].join('\n')

  const pyLines = ['import requests', '']
  const pyArgs = [JSON.stringify(built.url)]
  if (headerEntries.length > 0) {
    pyLines.push(`headers = ${JSON.stringify(built.headers, null, 2)}`)
    pyArgs.push('headers=headers')
  }
  if (built.rawBody) {
    pyLines.push(`payload = ${built.rawBody}`)
    pyArgs.push('json=payload')
  }
  pyLines.push(
    `response = requests.${methodLower}(${pyArgs.join(', ')})`,
    'print(response.json())'
  )
  const pySource = pyLines.join('\n')

  const javaHeaders = headerEntries
    .map(([k, v]) => `  .header(${JSON.stringify(k)}, ${JSON.stringify(v)})`)
    .join('\n')
  const javaBody = built.rawBody
    ? `HttpRequest.BodyPublishers.ofString(${JSON.stringify(built.rawBody)})`
    : 'HttpRequest.BodyPublishers.noBody()'
  const javaSource = [
    'HttpClient client = HttpClient.newHttpClient();',
    'HttpRequest request = HttpRequest.newBuilder()',
    `  .uri(URI.create(${JSON.stringify(built.url)}))`,
    ...(javaHeaders ? [javaHeaders] : []),
    `  .method(${JSON.stringify(built.method)}, ${javaBody})`,
    '  .build();',
    'HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());',
    'System.out.println(response.body());'
  ].join('\n')

  const csharpHeaders = headerEntries
    .map(([k, v]) => `request.Headers.TryAddWithoutValidation(${JSON.stringify(k)}, ${JSON.stringify(v)});`)
    .join('\n')
  const csharpSource = [
    'using var client = new HttpClient();',
    `var request = new HttpRequestMessage(new HttpMethod(${JSON.stringify(built.method)}), ${JSON.stringify(built.url)});`,
    ...(csharpHeaders ? [csharpHeaders] : []),
    ...(built.rawBody
      ? [`request.Content = new StringContent(${JSON.stringify(built.rawBody)}, System.Text.Encoding.UTF8, ${JSON.stringify(built.contentType ?? 'application/json')});`]
      : []),
    'var response = await client.SendAsync(request);',
    'Console.WriteLine(await response.Content.ReadAsStringAsync());'
  ].join('\n')

  const rustHeaders = headerEntries
    .map(([k, v]) => `        .header(${JSON.stringify(k)}, ${JSON.stringify(v)})`)
    .join('\n')
  const rustSource = [
    '#[tokio::main]',
    'async fn main() -> Result<(), Box<dyn std::error::Error>> {',
    '    let client = reqwest::Client::new();',
    `    let res = client.${methodLower}(${JSON.stringify(built.url)})`,
    ...(rustHeaders ? [rustHeaders] : []),
    ...(built.rawBody
      ? [`        .body(${JSON.stringify(built.rawBody)})`]
      : []),
    '        .send()',
    '        .await?;',
    '    println!("{}", res.text().await?);',
    '    Ok(())',
    '}'
  ].join('\n')

  const rubyHeaders = headerEntries
    .map(([k, v]) => `request[${JSON.stringify(k)}] = ${JSON.stringify(v)}`)
    .join('\n')
  const rubySource = [
    'require \'net/http\'',
    'require \'uri\'',
    '',
    `uri = URI(${JSON.stringify(built.url)})`,
    `request = Net::HTTP::${capitalize(methodLower)}.new(uri)`,
    ...(rubyHeaders ? [rubyHeaders] : []),
    ...(built.rawBody ? [`request.body = ${JSON.stringify(built.rawBody)}`] : []),
    'response = Net::HTTP.start(uri.hostname, uri.port, use_ssl: uri.scheme == "https") { |http| http.request(request) }',
    'puts response.body'
  ].join('\n')

  const axiosOpts: Record<string, unknown> = {
    method: methodLower,
    url: built.url
  }
  if (headerEntries.length > 0) axiosOpts.headers = built.headers
  const axiosInit = JSON.stringify(axiosOpts, null, 2)
  const axiosConfig = built.rawBody
    ? axiosInit.replace(
        /\}$/,
        `  data: ${built.rawBody.replace(/\n/g, '\n  ')}\n}`
      )
    : axiosInit
  const axiosSource = [
    'import axios from \'axios\'',
    '',
    `const response = await axios.request(${axiosConfig})`,
    'console.log(response.data)'
  ].join('\n')

  const phpHeaders = headerEntries
    .map(([k, v]) => `    ${JSON.stringify(`${k}: ${v}`)}`)
    .join(',\n')
  const phpSource = [
    '<?php',
    `$ch = curl_init(${JSON.stringify(built.url)});`,
    'curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);',
    `curl_setopt($ch, CURLOPT_CUSTOMREQUEST, ${JSON.stringify(built.method)});`,
    ...(phpHeaders
      ? [`curl_setopt($ch, CURLOPT_HTTPHEADER, [\n${phpHeaders}\n]);`]
      : []),
    ...(built.rawBody
      ? [`curl_setopt($ch, CURLOPT_POSTFIELDS, ${JSON.stringify(built.rawBody)});`]
      : []),
    '$response = curl_exec($ch);',
    'curl_close($ch);',
    'echo $response;'
  ].join('\n')

  const swiftHeaders = headerEntries
    .map(([k, v]) => `request.setValue(${JSON.stringify(v)}, forHTTPHeaderField: ${JSON.stringify(k)})`)
    .join('\n')
  const swiftSource = [
    'import Foundation',
    '',
    `guard let url = URL(string: ${JSON.stringify(built.url)}) else { fatalError("Invalid URL") }`,
    'var request = URLRequest(url: url)',
    `request.httpMethod = ${JSON.stringify(built.method)}`,
    ...(swiftHeaders ? [swiftHeaders] : []),
    ...(built.rawBody
      ? [`request.httpBody = ${JSON.stringify(built.rawBody)}.data(using: .utf8)`]
      : []),
    'let (data, _) = try await URLSession.shared.data(for: request)',
    'print(String(data: data, encoding: .utf8) ?? "")'
  ].join('\n')

  const kotlinHeaders = headerEntries
    .map(([k, v]) => `    .addHeader(${JSON.stringify(k)}, ${JSON.stringify(v)})`)
    .join('\n')
  const kotlinMediaType = JSON.stringify(built.contentType ?? 'application/json')
  const kotlinBody = built.rawBody
    ? `${JSON.stringify(built.rawBody)}.toRequestBody(${kotlinMediaType}.toMediaType())`
    : 'null'
  const kotlinSource = [
    'import okhttp3.OkHttpClient',
    'import okhttp3.Request',
    ...(built.rawBody
      ? ['import okhttp3.MediaType.Companion.toMediaType', 'import okhttp3.RequestBody.Companion.toRequestBody']
      : []),
    '',
    'val client = OkHttpClient()',
    'val request = Request.Builder()',
    `    .url(${JSON.stringify(built.url)})`,
    ...(kotlinHeaders ? [kotlinHeaders] : []),
    `    .method(${JSON.stringify(built.method)}, ${kotlinBody})`,
    '    .build()',
    'client.newCall(request).execute().use { response ->',
    '    println(response.body?.string())',
    '}'
  ].join('\n')

  const defaults: CodeSample[] = [
    { lang: 'curl', label: 'cURL', source: curlLines.join(' \\\n') },
    { lang: 'javascript', label: 'JavaScript', source: jsSource },
    { lang: 'axios', label: 'Axios', source: axiosSource },
    { lang: 'go', label: 'Go', source: goSource },
    { lang: 'python', label: 'Python', source: pySource },
    { lang: 'java', label: 'Java', source: javaSource },
    { lang: 'kotlin', label: 'Kotlin', source: kotlinSource },
    { lang: 'swift', label: 'Swift', source: swiftSource },
    { lang: 'csharp', label: 'C#', source: csharpSource },
    { lang: 'php', label: 'PHP', source: phpSource },
    { lang: 'rust', label: 'Rust', source: rustSource },
    { lang: 'ruby', label: 'Ruby', source: rubySource }
  ]

  if (customSamples.length === 0) return defaults

  const customLangs = new Set(customSamples.map((s) => s.lang.toLowerCase()))
  return [
    ...customSamples,
    ...defaults.filter((d) => !customLangs.has(d.lang))
  ]
}

export function buildSnippets(
  op: NormalizedOperation,
  api: NormalizedApiSpec,
  serverUrlOverride?: string
): CodeSample[] {
  const server = op.servers[0] ?? api.servers[0]
  const serverUrl = serverUrlOverride ?? resolveServerUrl(server)
  const pathValues: Record<string, string> = {}
  const queryValues: Record<string, string> = {}
  const headerValues: Record<string, string> = {}

  for (const param of op.parameters) {
    const example = param.example ?? buildExample(param.schema)
    if (example === null || example === undefined) continue
    if (param.in === 'path') pathValues[param.name] = String(example)
    else if (param.in === 'query' && param.required) {
      queryValues[param.name] = String(example)
    } else if (param.in === 'header') {
      headerValues[param.name] = String(example)
    }
  }

  const firstMedia = op.requestBody?.content[0]
  const exampleBody = firstMedia
    ? firstMedia.example ?? buildExample(firstMedia.schema)
    : undefined
  const hasBody
    = exampleBody !== undefined
      && (op.method === 'post'
        || op.method === 'put'
        || op.method === 'patch'
        || op.method === 'query')
  const bodyText = hasBody ? JSON.stringify(exampleBody, null, 2) : undefined
  const auth = op.security.length > 0
    ? { bearerToken: 'YOUR_TOKEN' }
    : undefined

  const built = buildRequest({
    method: op.method,
    path: op.path,
    serverUrl,
    parameters: op.parameters,
    pathValues,
    queryValues,
    headerValues,
    contentType: firstMedia?.contentType,
    bodyText,
    auth
  })

  return buildSnippetsFromRequest(built, op.method, op.codeSamples)
}
