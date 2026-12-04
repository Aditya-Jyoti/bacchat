/**
 * One-time setup: join the owner's Bacchat Cloud account as a device named "Claude MCP" with a pairing
 * code from the phone (Backup > Add a device). Prints the device token for BACCHAT_DEVICE_TOKEN.
 *   BACCHAT_SYNC_URL=http://bacchat-cloud:8080 node dist/pair.js <pairing code>
 */
const url = process.env.BACCHAT_SYNC_URL;
const code = process.argv[2];
if (!url || !code) {
  console.error('usage: BACCHAT_SYNC_URL=... node dist/pair.js <pairing code>');
  process.exit(2);
}
const res = await fetch(new URL('/v1/register', url), {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ deviceName: 'Claude MCP', pairingCode: code }),
});
const out = (await res.json()) as { token?: string; message?: string };
if (!res.ok || !out.token) {
  console.error(`pairing failed (${res.status}): ${out.message ?? 'unknown error'}`);
  process.exit(1);
}
console.log(`BACCHAT_DEVICE_TOKEN=${out.token}`);
