/**
 * Reads the owner's backup from Bacchat Cloud as a paired device (its own token, revocable from the
 * phone) and decrypts it in memory. Nothing decrypted is written to disk. The blob list is checked at
 * most every `ttlMs`; blobs are fetched and decrypted again only when their version changed.
 */
import { decryptBlob, openKeyring, parseKeyring, type Secret } from './crypto.js';
import type { Snapshot } from './model.js';

type Fetch = typeof fetch;
type Remote = { version: number; ciphertext: string; nonce: string; updatedAt: string };
type Payload = { schema: number; name: string; records: Record<string, unknown>[] };

const DATA_SETS = ['entries', 'accounts', 'goals', 'budgets', 'categories'] as const;
const b = (s: string): Uint8Array => new Uint8Array(Buffer.from(s, 'base64'));

export type SourceOptions = { url: string; token: string; secret: Secret; ttlMs?: number; fetch?: Fetch; now?: () => number };

export function createSource(opts: SourceOptions) {
  const f = opts.fetch ?? fetch;
  const now = opts.now ?? Date.now;
  const ttl = opts.ttlMs ?? 60_000;
  let master: Uint8Array | null = null;
  let checkedAt = 0;
  let snapshot: Snapshot | null = null;
  const versions = new Map<string, number>();
  const records = new Map<string, Record<string, unknown>[]>();
  const times = new Map<string, string>();

  async function get(path: string): Promise<unknown> {
    const res = await f(new URL(path, opts.url), { headers: { authorization: `Bearer ${opts.token}` } });
    if (res.status === 404) return null;
    if (res.status === 401) throw new Error('Bacchat Cloud refused the device token. Pair this server again.');
    if (!res.ok) throw new Error(`Bacchat Cloud answered ${res.status}.`);
    return res.json();
  }

  async function key(): Promise<Uint8Array> {
    if (master) return master;
    const kr = (await get('/v1/blobs/keyring')) as Remote | null;
    if (!kr) throw new Error('No backup yet: turn on backup on the phone first.');
    master = await openKeyring(parseKeyring(b(kr.ciphertext)), opts.secret);
    return master;
  }

  async function refresh(): Promise<void> {
    const k = await key();
    const list = (await get('/v1/blobs')) as { blobs: { name: string; version: number }[] };
    const live = new Map(list.blobs.map((x) => [x.name, x.version]));
    let changed = snapshot == null;
    for (const name of DATA_SETS) {
      const v = live.get(name);
      if (v == null) {
        if (records.has(name)) changed = true;
        records.delete(name);
        continue;
      }
      if (versions.get(name) === v) continue;
      const r = (await get(`/v1/blobs/${name}`)) as Remote | null;
      if (!r) continue;
      const payload = decryptBlob(k, name, b(r.ciphertext), b(r.nonce)) as Payload;
      records.set(name, payload.records ?? []);
      versions.set(name, r.version);
      times.set(name, r.updatedAt);
      changed = true;
    }
    if (changed) snapshot = build();
  }

  /** Rows of one table: unprefixed data sets as they are, prefixed ones ("debts:id") split by their _t tag. */
  function table<T>(set: string, tag?: string): T[] {
    const rows = records.get(set) ?? [];
    return rows
      .filter((r) => !r.deletedAt && (tag ? r._t === tag : true))
      .map((r) => {
        const { _t, ...rest } = r;
        const id = String(rest.id);
        return { ...rest, id: tag && id.startsWith(`${tag}:`) ? id.slice(tag.length + 1) : id } as T;
      });
  }

  function build(): Snapshot {
    const stamps = [...times.values()].sort();
    return {
      entries: table('entries'),
      accounts: table('accounts', 'accounts'),
      debts: table('accounts', 'debts'),
      holdings: table('accounts', 'holdings'),
      upiIds: table('accounts', 'upiIds'),
      goals: table('goals', 'goals'),
      allocations: table('goals', 'allocations'),
      budgets: table('budgets'),
      categories: table('categories'),
      backedUpAt: stamps.length ? stamps[stamps.length - 1] : null,
    };
  }

  return {
    async snapshot(): Promise<Snapshot> {
      if (!snapshot || now() - checkedAt >= ttl) {
        await refresh();
        checkedAt = now();
      }
      return snapshot!;
    },
  };
}

export type Source = ReturnType<typeof createSource>;
