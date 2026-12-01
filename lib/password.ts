import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

// scrypt with a random salt per password, stored as `scrypt$N$r$p$salt$hash`
// so the cost can rise later without breaking older hashes.
const N = 2 ** 15;
const R = 8;
const P = 1;
const KEY_LENGTH = 32;

function derive(password: string, salt: Buffer, options: ScryptOptions) {
  // scrypt needs 128·N·r bytes; the default 32 MB cap is exactly too small for N = 2^15.
  const maxmem = 256 * (options.N ?? N) * (options.r ?? R);
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, { ...options, maxmem }, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, { N, r: R, p: P });
  return ['scrypt', N, R, P, salt.toString('base64url'), key.toString('base64url')].join('$');
}

export async function verifyPassword(password: string, stored: string) {
  const [scheme, n, r, p, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const options = { N: Number(n), r: Number(r), p: Number(p) };
  if (!Object.values(options).every(value => Number.isInteger(value) && value > 0)) return false;
  const expected = Buffer.from(hash, 'base64url');
  const key = await derive(password, Buffer.from(salt, 'base64url'), options).catch(() => null);
  return key !== null && key.length === expected.length && timingSafeEqual(key, expected);
}

// Checked when an email has no account, so a miss takes as long as a wrong password.
let dummy: Promise<string> | undefined;
export async function wastePasswordCheck(password: string) {
  await verifyPassword(password, await (dummy ??= hashPassword('literature')));
  return false;
}
