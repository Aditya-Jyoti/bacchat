import type { Secret } from './crypto.js';

/** `backup` is null until the server is paired and given the passphrase: it then answers every tool with how to finish setup. */
export type Config = { port: number; host: string; mcpToken: string; ttlMs: number; backup: { syncUrl: string; deviceToken: string; secret: Secret } | null; missing: string[] };

/** Every secret comes from the environment (Arcane variables); none is ever logged. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const need = (k: string): string => {
    const v = env[k]?.trim();
    if (!v) throw new Error(`${k} is not set.`);
    return v;
  };
  const passphrase = env.BACCHAT_PASSPHRASE;
  const recoveryKey = env.BACCHAT_RECOVERY_KEY?.trim();
  const syncUrl = env.BACCHAT_SYNC_URL?.trim();
  const deviceToken = env.BACCHAT_DEVICE_TOKEN?.trim();
  const missing = [
    ...(syncUrl ? [] : ['BACCHAT_SYNC_URL']),
    ...(deviceToken ? [] : ['BACCHAT_DEVICE_TOKEN']),
    ...(passphrase || recoveryKey ? [] : ['BACCHAT_PASSPHRASE']),
  ];
  const mcpToken = need('MCP_TOKEN');
  if (mcpToken.length < 32) throw new Error('MCP_TOKEN must be at least 32 characters (openssl rand -hex 32).');
  return {
    port: Number(env.PORT ?? 8766),
    host: env.HOST ?? '0.0.0.0',
    mcpToken,
    backup: missing.length ? null : { syncUrl: syncUrl!, deviceToken: deviceToken!, secret: passphrase ? { passphrase } : { recoveryKey: recoveryKey! } },
    missing,
    ttlMs: Number(env.CACHE_SECONDS ?? 60) * 1000,
  };
}
