# Bacchat MCP

A read-only MCP server that lets Claude (claude.ai, the Claude apps, Claude Code) answer questions
about your Bacchat notebook: balances, card dues, goals, spending by category or payee, cash flow,
and single entries with your notes.

It joins your Bacchat Cloud account as one more device, fetches the encrypted backup, and decrypts it
in memory with your sync passphrase. Nothing decrypted is written to disk. It sees what the phone last
backed up (the `overview` tool says when). It cannot change anything.

## Tools

| Tool | What it answers |
|---|---|
| overview | Net worth, own and owe per account, goal money, spend this and last month, last backup time |
| accounts | Each account's balance (cards: dues, limit, bill and due day), goal money in it, fund holdings |
| find_entries | Single entries with date, amount, payee, category, account, source and note; filter by dates, text, category, account, kind, amount |
| spending | Spend totals by category, payee, account, day or month, with share and biggest spend |
| cash_flow | Money in and out per month |
| goals | Saved, target, remaining and where the money sits |

Moves between your own accounts (card bills, transfers, investing) never count as spending or income.

## Settings

| Variable | Needed | Meaning |
|---|---|---|
| MCP_TOKEN | yes | Bearer token Claude must send (`openssl rand -hex 32`, at least 32 characters) |
| BACCHAT_SYNC_URL | yes | Bacchat Cloud address, e.g. `http://cloud:8080` inside the same compose project |
| BACCHAT_DEVICE_TOKEN | yes | This server's device token, from the pairing step below |
| BACCHAT_PASSPHRASE | yes | Your sync passphrase (or BACCHAT_RECOVERY_KEY instead) |
| CACHE_SECONDS | no | How often to look for a newer backup, default 60 |
| PORT | no | Default 8766 |

Until the device token and passphrase are set the server runs and every tool says what is missing.

## Setup

1. On the phone, turn on backup to your Bacchat Cloud (You > Backup).
2. On the phone, Backup > Add a device shows a pairing code (valid for a few minutes).
3. Pair this server with it:
   `docker exec bacchat-mcp node dist/pair.js <code>` (BACCHAT_SYNC_URL must be set), or locally
   `BACCHAT_SYNC_URL=... npm run pair -- <code>`. It prints `BACCHAT_DEVICE_TOKEN=...`.
4. Set BACCHAT_DEVICE_TOKEN and BACCHAT_PASSPHRASE, restart. The log says `backup opened: N entries`.
5. In claude.ai: Settings > Connectors > Add custom connector, URL `https://<host>/<MCP_TOKEN>/mcp`
   (claude.ai takes only a URL). Clients that can send headers can use `https://<host>/mcp` with
   `Authorization: Bearer <MCP_TOKEN>` instead. Anything else gets a 404.

To cut access, remove the "Claude MCP" device on the phone (Backup > Devices) or change MCP_TOKEN.

## Develop

`npm install`, `npm test`, `npm run typecheck`, `npm run dev`. The crypto in `src/crypto.ts` mirrors
`frontend/src/lib/sync/crypto.ts`; keep them in step.
