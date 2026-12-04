/**
 * Bacchat MCP over streamable HTTP, stateless (one server per request). A request is let in with
 * "Authorization: Bearer <MCP_TOKEN>" on /mcp, or at /<MCP_TOKEN>/mcp for clients that take only a URL
 * (claude.ai custom connectors). The public route through Traefik checks the same token first.
 */
import { createServer, type IncomingMessage } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';

import { loadConfig } from './config.js';
import { buildMcp } from './mcp.js';
import { createSource, type Source } from './source.js';

const config = loadConfig();
const source: Source = config.backup
  ? createSource({ url: config.backup.syncUrl, token: config.backup.deviceToken, secret: config.backup.secret, ttlMs: config.ttlMs })
  : {
      snapshot: () => Promise.reject(new Error(`Bacchat MCP is not set up yet: set ${config.missing.join(', ')} (see mcp/README.md).`)),
    };
const expected = Buffer.from(`Bearer ${config.mcpToken}`);

const same = (a: Buffer, b: Buffer): boolean => a.length === b.length && timingSafeEqual(a, b);
const secretPath = Buffer.from(`/${config.mcpToken}/mcp`);

/** "header", "path" or null. */
function access(req: IncomingMessage, path: string): 'header' | 'path' | null {
  if (path === '/mcp' && same(Buffer.from(req.headers.authorization ?? ''), expected)) return 'header';
  if (path !== '/mcp' && same(Buffer.from(path), secretPath)) return 'path';
  return null;
}

async function body(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 1_000_000) throw new Error('too large');
    chunks.push(c as Buffer);
  }
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : undefined;
}

const server = createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0];
  if (path === '/healthz') {
    res.writeHead(200, { 'content-type': 'application/json' }).end('{"status":"ok"}');
    return;
  }
  if (!access(req, path)) {
    // Same answer for a wrong path and a wrong token, so the token cannot be probed.
    res.writeHead(404).end();
    return;
  }
  if (req.method !== 'POST') {
    // Stateless: no server-sent stream to resume and no session to end.
    res.writeHead(405, { allow: 'POST' }).end();
    return;
  }
  try {
    const parsed = await body(req);
    const mcp = buildMcp(source);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => {
      void transport.close();
      void mcp.close();
    });
    await mcp.connect(transport);
    await transport.handleRequest(req, res, parsed);
  } catch (e) {
    console.error('request failed:', e instanceof Error ? e.message : 'unknown');
    if (!res.headersSent) res.writeHead(400, { 'content-type': 'application/json' }).end('{"error":"bad request"}');
  }
});

server.listen(config.port, config.host, () => {
  console.log(`bacchat-mcp listening on ${config.host}:${config.port}`);
  if (!config.backup) {
    console.log(`not set up yet, missing: ${config.missing.join(', ')}`);
    return;
  }
  // Open the backup once at start so a wrong passphrase or token shows up in the logs straight away.
  source.snapshot().then(
    (s) => console.log(`backup opened: ${s.entries.length} entries, backed up ${s.backedUpAt ?? 'never'}`),
    (e) => console.error('could not open the backup:', e instanceof Error ? e.message : 'unknown'),
  );
});
