// FR-14 / UI-04 example requests. Credentials always come from environment variables, never from the page.

export type SnippetLanguage = 'curl' | 'csharp' | 'node' | 'python';

export const SNIPPET_LANGUAGES: ReadonlyArray<{ value: SnippetLanguage; label: string }> = [
  { value: 'curl', label: 'cURL' },
  { value: 'csharp', label: 'C#' },
  { value: 'node', label: 'Node.js' },
  { value: 'python', label: 'Python' },
];

export function buildSnippet(language: SnippetLanguage, endpoint: string, signing: boolean): string {
  if (language === 'curl') return signing ? curlSigned(endpoint) : curlPlain(endpoint);
  if (language === 'csharp') return csharp(endpoint, signing);
  if (language === 'node') return node(endpoint, signing);
  return python(endpoint, signing);
}

function curlPlain(endpoint: string) {
  return [
    `curl -X POST "${endpoint}" \\`,
    '  -H "X-Api-Key: $BOLDIDP_API_KEY" \\',
    '  -H "Idempotency-Key: INV-1001" \\',
    '  -F "file=@invoice.pdf" \\',
    '  -F "externalReference=INV-1001"',
  ].join('\n');
}

function curlSigned(endpoint: string) {
  return [
    '# Signing needs the exact bytes sent, so build the multipart body first.',
    `ENDPOINT="${endpoint}"`,
    'BOUNDARY="boldidp$RANDOM$RANDOM"',
    `{ printf -- '--%s\\r\\nContent-Disposition: form-data; name="file"; filename="invoice.pdf"\\r\\nContent-Type: application/pdf\\r\\n\\r\\n' "$BOUNDARY"`,
    '  cat invoice.pdf',
    `  printf -- '\\r\\n--%s--\\r\\n' "$BOUNDARY"; } > body.bin`,
    '',
    'TS=$(date +%s)',
    `SIG=$( { printf '%s.' "$TS"; cat body.bin; } | openssl dgst -sha256 -hmac "$BOLDIDP_HMAC_SECRET" -hex | sed 's/^.* //')`,
    '',
    'curl -X POST "$ENDPOINT" \\',
    '  -H "X-Api-Key: $BOLDIDP_API_KEY" \\',
    '  -H "Idempotency-Key: INV-1001" \\',
    '  -H "X-Timestamp: $TS" \\',
    '  -H "X-Signature: sha256=$SIG" \\',
    '  -H "Content-Type: multipart/form-data; boundary=$BOUNDARY" \\',
    '  --data-binary @body.bin',
  ].join('\n');
}

function csharp(endpoint: string, signing: boolean) {
  const lines = [
    'using System.Net.Http.Headers;',
    'using System.Security.Cryptography;',
    'using System.Text;',
    '',
    `var endpoint = "${endpoint}";`,
    'using var form = new MultipartFormDataContent();',
    'var file = new ByteArrayContent(File.ReadAllBytes("invoice.pdf"));',
    'file.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");',
    'form.Add(file, "file", "invoice.pdf");',
    'form.Add(new StringContent("INV-1001"), "externalReference");',
    '',
    'var body = await form.ReadAsByteArrayAsync();   // the exact bytes that are sent',
    'var content = new ByteArrayContent(body);',
    'content.Headers.ContentType = form.Headers.ContentType;',
    'var request = new HttpRequestMessage(HttpMethod.Post, endpoint) { Content = content };',
    'request.Headers.Add("X-Api-Key", Environment.GetEnvironmentVariable("BOLDIDP_API_KEY"));',
    'request.Headers.Add("Idempotency-Key", "INV-1001");',
  ];
  if (signing) {
    lines.push(
      '',
      'var ts = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();',
      'using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(Environment.GetEnvironmentVariable("BOLDIDP_HMAC_SECRET")!));',
      'var signed = Encoding.UTF8.GetBytes(ts + ".").Concat(body).ToArray();',
      'request.Headers.Add("X-Timestamp", ts);',
      'request.Headers.Add("X-Signature", "sha256=" + Convert.ToHexString(hmac.ComputeHash(signed)).ToLowerInvariant());',
    );
  }
  lines.push(
    '',
    'using var http = new HttpClient();',
    'var response = await http.SendAsync(request);',
    'Console.WriteLine($"{(int)response.StatusCode} {await response.Content.ReadAsStringAsync()}");',
  );
  return lines.join('\n');
}

function node(endpoint: string, signing: boolean) {
  const lines = [
    '// Node.js 18+',
    'import fs from "node:fs";',
    ...(signing ? ['import crypto from "node:crypto";'] : []),
    '',
    `const endpoint = "${endpoint}";`,
    'const form = new FormData();',
    'form.append("file", new Blob([fs.readFileSync("invoice.pdf")], { type: "application/pdf" }), "invoice.pdf");',
    'form.append("externalReference", "INV-1001");',
    '',
    '// Serialise once so the signed bytes are the bytes sent.',
    'const encoded = new Request(endpoint, { method: "POST", body: form });',
    'const body = Buffer.from(await encoded.arrayBuffer());',
    'const headers = {',
    '  "Content-Type": encoded.headers.get("content-type"),',
    '  "X-Api-Key": process.env.BOLDIDP_API_KEY,',
    '  "Idempotency-Key": "INV-1001",',
    '};',
  ];
  if (signing) {
    lines.push(
      'const ts = Math.floor(Date.now() / 1000).toString();',
      'const sig = crypto.createHmac("sha256", process.env.BOLDIDP_HMAC_SECRET)',
      '  .update(ts + ".").update(body).digest("hex");',
      'headers["X-Timestamp"] = ts;',
      'headers["X-Signature"] = "sha256=" + sig;',
    );
  }
  lines.push('', 'const res = await fetch(endpoint, { method: "POST", headers, body });', 'console.log(res.status, await res.json());');
  return lines.join('\n');
}

function python(endpoint: string, signing: boolean) {
  const lines = [
    signing ? 'import os, time, hmac, hashlib' : 'import os',
    'import requests',
    '',
    `endpoint = "${endpoint}"`,
    'with open("invoice.pdf", "rb") as f:',
    '    req = requests.Request("POST", endpoint,',
    '                           files={"file": ("invoice.pdf", f, "application/pdf")},',
    '                           data={"externalReference": "INV-1001"}).prepare()',
    '',
    'req.headers["X-Api-Key"] = os.environ["BOLDIDP_API_KEY"]',
    'req.headers["Idempotency-Key"] = "INV-1001"',
  ];
  if (signing) {
    lines.push(
      'ts = str(int(time.time()))',
      'sig = hmac.new(os.environ["BOLDIDP_HMAC_SECRET"].encode(), ts.encode() + b"." + req.body, hashlib.sha256).hexdigest()',
      'req.headers["X-Timestamp"] = ts',
      'req.headers["X-Signature"] = "sha256=" + sig',
    );
  }
  lines.push('', 'res = requests.Session().send(req)', 'print(res.status_code, res.json())');
  return lines.join('\n');
}
