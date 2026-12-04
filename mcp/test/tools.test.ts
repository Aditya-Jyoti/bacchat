import sodiumModule from 'libsodium-wrappers-sumo';
import { describe, expect, it } from 'vitest';

import { createSource } from '../src/source.js';
import { accountLines, holdingPaise } from '../src/ledger.js';
import { findEntries, spending, cashFlow, overview } from '../src/tools.js';
import type { Snapshot } from '../src/model.js';

const sodium = sodiumModule as unknown as typeof sodiumModule;
const NOW = Date.parse('2026-12-04T18:00:00+05:30');
const at = (iso: string) => Date.parse(`${iso}+05:30`);

function snap(): Snapshot {
  const e = (id: string, amount: number, when: string, extra: Record<string, unknown> = {}) => ({
    id, amountPaise: amount, direction: 'out' as const, at: at(when), merchant: 'Shop', categoryId: 'food', accountId: 'sav', method: 'upi', sources: [{ kind: 'sms' }], status: 'confirmed' as const, ...extra,
  });
  return {
    accounts: [
      { id: 'sav', name: 'Slice Savings', kind: 'bank', balancePaise: 0, openingBalancePaise: 1_000_00 },
      { id: 'cc', name: 'Slice Credit', kind: 'card', balancePaise: 0 },
      { id: 'mf', name: 'UTI Nifty 50', kind: 'mf', balancePaise: 5_000_00 },
    ],
    debts: [{ id: 'd', accountId: 'cc', dueDay: 9, outstandingPaise: 0, openingOutstandingPaise: 100_00, limitPaise: 1_00_000_00 }],
    holdings: [{ id: 'h', kind: 'mf', accountId: 'mf', schemeCode: '120716', name: 'UTI Nifty 50', unitsMicro: 30_123456, lastNavMicro: 170_456789 }],
    upiIds: [],
    entries: [
      e('a', 300_00, '2026-12-03T10:00:00', { note: 'Theobroma for Suyesha', accountId: 'cc', method: 'card' }),
      e('b', 20_00, '2026-12-02T08:00:00', { categoryId: 'drinks', merchant: 'Mother Dairy' }),
      e('c', 200_00, '2026-12-01T09:00:00', { transferToAccountId: 'cc', categoryId: null, merchant: 'Card bill' }),
      e('d', 5_000_00, '2026-11-20T09:00:00', { direction: 'in', merchant: 'Mom', categoryId: null }),
    ],
    categories: [{ id: 'food', name: 'Food' }, { id: 'drinks', name: 'Drinks' }],
    goals: [], allocations: [], budgets: [], backedUpAt: null,
  };
}

describe('ledger', () => {
  it('derives balances, card dues after a bill move, and fund value from holdings', () => {
    const l = Object.fromEntries(accountLines(snap()).map((x) => [x.id, x]));
    expect(l.sav.balancePaise).toBe(1_000_00 - 20_00 - 200_00 + 5_000_00);
    expect(l.cc.owedPaise).toBe(100_00 + 300_00 - 200_00);
    expect(l.mf.valuedFromHoldings).toBe(true);
    expect(l.mf.balancePaise).toBe(holdingPaise(30_123456, 170_456789));
    expect(holdingPaise(30_123456, 170_456789)).toBe(5134_75); // 30.123456 x 170.456789 = 5134.7476
  });
});

describe('tools', () => {
  it('finds entries by note text and keeps moves out of spend totals', () => {
    const r = findEntries(snap(), { text: 'suyesha' }, NOW);
    expect(r.matched).toBe(1);
    expect(r.entries[0]).toMatchObject({ payee: 'Shop', note: 'Theobroma for Suyesha', account: 'Slice Credit', amount: 300 });
    const s = spending(snap(), { from: '2026-12-01', to: '2026-12-04' }, NOW);
    expect(s.totalSpent).toBe(320);
    expect(s.groups.map((g) => g.category)).toEqual(['Food', 'Drinks']);
    const moved = findEntries(snap(), { kind: 'moved' }, NOW);
    expect(moved.entries[0].payee).toBe('To Slice Credit');
  });

  it('reports cash flow per month and the overview', () => {
    const c = cashFlow(snap(), 2, NOW);
    expect(c.months).toEqual([
      { month: '2026-11', in: 5000, out: 0, net: 5000 },
      { month: '2026-12', in: 0, out: 320, net: -320 },
    ]);
    const o = overview(snap(), NOW);
    expect(o.spentThisMonth).toEqual({ month: '2026-12', amount: 320 });
    expect(o.youOwe).toBe(200);
  });

  it('rejects bad dates', () => {
    expect(() => findEntries(snap(), { from: '4 Dec' }, NOW)).toThrow(/2026-11-28/);
  });
});

describe('source', () => {
  it('opens the keyring with the passphrase, decrypts blobs and skips tombstones', async () => {
    await sodium.ready;
    const enc = new TextEncoder();
    const b64 = (u: Uint8Array) => Buffer.from(u).toString('base64');
    const master = sodium.randombytes_buf(32);
    const salt = sodium.randombytes_buf(16);
    const kdf = { opsLimit: 1, memLimit: 8 * 1024 };
    const passKey = sodium.crypto_pwhash(32, enc.encode('pass phrase'), salt, kdf.opsLimit, kdf.memLimit, sodium.crypto_pwhash_ALG_ARGON2ID13);
    const n1 = sodium.randombytes_buf(24);
    const keyring = { v: 1, kdf: { alg: 'argon2id13', ...kdf, salt: b64(salt) }, wrapPass: { nonce: b64(n1), ct: b64(sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(master, enc.encode('bacchat/keyring/v1/pass'), null, n1, passKey)) }, wrapRecovery: { nonce: b64(n1), ct: b64(n1) } };
    const blob = (name: string, records: unknown[]) => {
      const nonce = sodium.randombytes_buf(24);
      const sealed = sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(enc.encode(JSON.stringify({ schema: 1, name, records })), enc.encode(`bacchat/blob/v1/${name}`), null, nonce, master);
      return { version: 1, ciphertext: b64(Uint8Array.of(1, ...sealed)), nonce: b64(nonce), updatedAt: '2026-12-04T10:00:00.000Z' };
    };
    const blobs: Record<string, unknown> = {
      keyring: { version: 1, ciphertext: b64(enc.encode(JSON.stringify(keyring))), nonce: '', updatedAt: '' },
      entries: blob('entries', [{ id: 'x', amountPaise: 1, deletedAt: null }, { id: 'y', amountPaise: 2, deletedAt: '2026-12-01T00:00:00Z' }]),
      accounts: blob('accounts', [{ id: 'accounts:sav', _t: 'accounts', name: 'S' }, { id: 'debts:d1', _t: 'debts', accountId: 'cc' }]),
    };
    let gets = 0;
    const fakeFetch = (async (u: URL) => {
      gets++;
      const path = new URL(u).pathname;
      if (path === '/v1/blobs') return Response.json({ blobs: [{ name: 'entries', version: 1 }, { name: 'accounts', version: 1 }] });
      const name = path.split('/').pop()!;
      return blobs[name] ? Response.json(blobs[name]) : new Response('', { status: 404 });
    }) as unknown as typeof fetch;
    let t = 0;
    const src = createSource({ url: 'http://x', token: 't', secret: { passphrase: 'pass phrase' }, fetch: fakeFetch, now: () => t, ttlMs: 1000 });
    const s = await src.snapshot();
    expect(s.entries.map((e) => e.id)).toEqual(['x']);
    expect(s.accounts).toEqual([{ id: 'sav', name: 'S' }]);
    expect(s.debts[0].id).toBe('d1');
    const before = gets;
    t = 2000;
    await src.snapshot();
    expect(gets - before).toBe(1); // only the list: versions unchanged
    const bad = createSource({ url: 'http://x', token: 't', secret: { passphrase: 'wrong' }, fetch: fakeFetch });
    await expect(bad.snapshot()).rejects.toThrow(/passphrase/);
  });
});
