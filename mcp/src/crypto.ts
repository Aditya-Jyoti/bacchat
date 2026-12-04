/**
 * The parts of the app's sync crypto (frontend/src/lib/sync/crypto.ts) this server needs: open the
 * keyring with the passphrase (or recovery key) and decrypt named blobs. Keep the two in step.
 *   passphrase --Argon2id(salt)--> passKey --unwraps--> masterKey --decrypts--> blobs
 * XChaCha20-Poly1305 (IETF); blob AAD "bacchat/blob/v1/<name>", keyring AAD "bacchat/keyring/v1/<role>".
 */
import sodiumModule from 'libsodium-wrappers-sumo';

const sodium = sodiumModule as unknown as typeof sodiumModule;

export type Wrapped = { nonce: string; ct: string };
export type Keyring = {
  v: 1;
  kdf: { alg: 'argon2id13'; opsLimit: number; memLimit: number; salt: string };
  wrapPass: Wrapped;
  wrapRecovery: Wrapped;
};
export type Secret = { passphrase: string } | { recoveryKey: string };

const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (s: string): Uint8Array => new Uint8Array(Buffer.from(s, 'base64'));

export async function ready(): Promise<void> {
  await sodium.ready;
}

export function parseKeyring(bytes: Uint8Array): Keyring {
  const k = JSON.parse(dec.decode(bytes)) as Keyring;
  if (!k || k.v !== 1 || !k.kdf || !k.wrapPass || !k.wrapRecovery) throw new Error('The backup key information is not readable.');
  return k;
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Decode(text: string): Uint8Array {
  const out: number[] = [];
  let bits = 0;
  let value = 0;
  for (const ch of text) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error('That recovery key is not valid.');
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

function unwrap(kek: Uint8Array, w: Wrapped, role: string): Uint8Array | null {
  try {
    return sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(null, b64(w.ct), enc.encode(`bacchat/keyring/v1/${role}`), b64(w.nonce), kek);
  } catch {
    return null;
  }
}

/** The 32-byte master key. Throws on a wrong passphrase or recovery key. */
export async function openKeyring(k: Keyring, secret: Secret): Promise<Uint8Array> {
  await ready();
  if ('passphrase' in secret) {
    const passKey = sodium.crypto_pwhash(
      32,
      enc.encode(secret.passphrase.normalize('NFKC')),
      b64(k.kdf.salt),
      k.kdf.opsLimit,
      k.kdf.memLimit,
      sodium.crypto_pwhash_ALG_ARGON2ID13,
    );
    const master = unwrap(passKey, k.wrapPass, 'pass');
    if (!master) throw new Error('That passphrase does not open this backup.');
    return master;
  }
  const clean = secret.recoveryKey.toUpperCase().replace(/[^A-Z2-7]/g, '');
  const key = base32Decode(clean).slice(0, 32);
  const master = unwrap(key, k.wrapRecovery, 'recovery');
  if (!master) throw new Error('That recovery key does not open this backup.');
  return master;
}

export function decryptBlob(master: Uint8Array, name: string, ciphertext: Uint8Array, nonce: Uint8Array): unknown {
  if (ciphertext.length < 2 || ciphertext[0] !== 1) throw new Error(`Blob ${name} has an unknown format.`);
  const plain = sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(null, ciphertext.subarray(1), enc.encode(`bacchat/blob/v1/${name}`), nonce, master);
  return JSON.parse(dec.decode(plain));
}
