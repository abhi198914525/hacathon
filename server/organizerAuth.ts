import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export type AuthMode = 'env' | 'claimed' | 'unclaimed';

interface ClaimedAuthRecord {
  salt: string;
  hash: string;
  claimedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const AUTH_FILE = path.resolve(DATA_DIR, 'organizer_auth.json');

// Ephemeral fallback signing key when SESSION_SECRET is unset (in-memory only)
const SIGNING_KEY = process.env.SESSION_SECRET?.trim()
  ? Buffer.from(process.env.SESSION_SECRET.trim(), 'utf8')
  : crypto.randomBytes(32);

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

let authWriteChain: Promise<void> = Promise.resolve();

function serializeAuthWrite<T>(task: () => Promise<T>): Promise<T> {
  const result = authWriteChain.then(task, task);
  authWriteChain = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

function getEnvPasscode(): string {
  return process.env.ORGANIZER_PASSCODE?.trim() ?? '';
}

async function readClaimedAuth(): Promise<ClaimedAuthRecord | null> {
  try {
    const raw = await fs.readFile(AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ClaimedAuthRecord>;
    if (
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string' &&
      parsed.salt.length > 0 &&
      parsed.hash.length > 0
    ) {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        claimedAt: typeof parsed.claimedAt === 'string' ? parsed.claimedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getAuthMode(): Promise<AuthMode> {
  if (getEnvPasscode().length > 0) {
    return 'env';
  }
  const claimed = await readClaimedAuth();
  return claimed ? 'claimed' : 'unclaimed';
}

function hashPasscode(passcode: string, saltHex: string): Buffer {
  return crypto.scryptSync(passcode, Buffer.from(saltHex, 'hex'), 64);
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export async function claimInitialPasscode(
  passcode: string,
): Promise<{ ok: true; token: string } | { ok: false; status: number; error: string }> {
  const trimmed = passcode.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      status: 400,
      error: 'Enter an organizer passcode.',
    };
  }

  return serializeAuthWrite(async () => {
    if (getEnvPasscode().length > 0) {
      return {
        ok: false,
        status: 409,
        error: 'Organizer passcode is already configured via environment settings.',
      };
    }

    const existing = await readClaimedAuth();
    if (existing) {
      return {
        ok: false,
        status: 409,
        error: 'Organizer passcode has already been claimed. Sign in instead.',
      };
    }

    await fs.mkdir(DATA_DIR, { recursive: true });
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasscode(trimmed, salt).toString('hex');
    const record: ClaimedAuthRecord = {
      salt,
      hash,
      claimedAt: new Date().toISOString(),
    };

    const tempFile = path.resolve(
      DATA_DIR,
      `organizer_auth.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`,
    );
    await fs.writeFile(tempFile, JSON.stringify(record, null, 2) + '\n', 'utf8');
    await fs.rename(tempFile, AUTH_FILE);

    return { ok: true, token: issueBearerToken() };
  });
}

export async function verifyOrganizerPasscode(
  passcode: string,
): Promise<{ ok: true; token: string } | { ok: false; status: number; error: string }> {
  const trimmed = passcode.trim();
  if (!trimmed) {
    return { ok: false, status: 400, error: 'Enter the organizer passcode.' };
  }

  const envPasscode = getEnvPasscode();
  if (envPasscode.length > 0) {
    if (!timingSafeStringMatch(trimmed, envPasscode)) {
      return { ok: false, status: 401, error: 'Incorrect organizer passcode.' };
    }
    return { ok: true, token: issueBearerToken() };
  }

  const claimed = await readClaimedAuth();
  if (!claimed) {
    return {
      ok: false,
      status: 409,
      error: 'No organizer passcode has been set yet. Complete initial setup first.',
    };
  }

  const derived = hashPasscode(trimmed, claimed.salt);
  const stored = Buffer.from(claimed.hash, 'hex');
  if (derived.length !== stored.length || !crypto.timingSafeEqual(derived, stored)) {
    return { ok: false, status: 401, error: 'Incorrect organizer passcode.' };
  }

  return { ok: true, token: issueBearerToken() };
}

export function issueBearerToken(): string {
  const payloadObj = {
    role: 'organizer',
    exp: Date.now() + TOKEN_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_KEY).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyBearerToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) {
    return false;
  }
  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  if (!payloadB64 || !sigB64) {
    return false;
  }

  const expectedSig = crypto.createHmac('sha256', SIGNING_KEY).update(payloadB64).digest();
  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return false;
  }

  if (expectedSig.length !== providedSig.length || !crypto.timingSafeEqual(expectedSig, providedSig)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'organizer' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}
