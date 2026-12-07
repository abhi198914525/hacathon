import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export type TeamMode = 'solo' | 'existing' | 'matching';

export interface RegistrationInput {
  fullName: string;
  email: string;
  university: string;
  graduationYear: string;
  discipline: string;
  teamMode: TeamMode;
  teamName: string;
  preferredTrack: string;
  tshirtSize: string;
  dietaryNotes: string;
  agreedToConduct: boolean;
}

export interface StoredRegistration extends RegistrationInput {
  passId: string;
  submittedAt: string;
}

export interface EventStats {
  capacity: number;
  registeredCount: number;
  remainingSeats: number;
  trackCounts: Record<string, number>;
}

export const EVENT_CAPACITY = 450;

export const ALLOWED_GRAD_YEARS = new Set([
  '2026',
  '2027',
  '2028',
  '2029',
  '2030',
  'Graduate',
]);

export const ALLOWED_DISCIPLINES = new Set([
  'Software Engineering',
  'Hardware & Embedded',
  'Machine Learning & Data',
  'Product & Interface Design',
]);

export const ALLOWED_TEAM_MODES = new Set<TeamMode>(['solo', 'existing', 'matching']);

export const ALLOWED_TRACKS = new Set([
  'Autonomous Systems & Robotics',
  'Civic & Campus Infrastructure',
  'Applied Machine Intelligence',
  'Open Hardware & Embedded',
]);

export const ALLOWED_TSHIRT_SIZES = new Set(['XS', 'S', 'M', 'L', 'XL', '2XL']);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'registrations.json');

let writeChain: Promise<void> = Promise.resolve();

function serializeWrite<T>(task: () => Promise<T>): Promise<T> {
  const result = writeChain.then(task, task);
  writeChain = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

async function ensureStoreInitialized(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, '[]\n', 'utf8');
  }
}

async function readRegistrations(): Promise<StoredRegistration[]> {
  await ensureStoreInitialized();
  const raw = await fs.readFile(DATA_FILE, 'utf8');
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredRegistration[]) : [];
  } catch {
    return [];
  }
}

async function writeRegistrationsAtomically(records: StoredRegistration[]): Promise<void> {
  await ensureStoreInitialized();
  const tempFile = path.resolve(
    DATA_DIR,
    `registrations.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`,
  );
  await fs.writeFile(tempFile, JSON.stringify(records, null, 2) + '\n', 'utf8');
  await fs.rename(tempFile, DATA_FILE);
}

export function validateRegistrationPayload(
  rawBody: unknown,
): { ok: true; data: RegistrationInput } | { ok: false; fieldErrors: Record<string, string> } {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return { ok: false, fieldErrors: { form: 'Request payload must be a JSON object.' } };
  }

  const body = rawBody as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const university = typeof body.university === 'string' ? body.university.trim() : '';
  const graduationYear = typeof body.graduationYear === 'string' ? body.graduationYear.trim() : '';
  const discipline = typeof body.discipline === 'string' ? body.discipline.trim() : '';
  const teamMode = typeof body.teamMode === 'string' ? (body.teamMode.trim() as TeamMode) : 'solo';
  const teamName = typeof body.teamName === 'string' ? body.teamName.trim() : '';
  const preferredTrack = typeof body.preferredTrack === 'string' ? body.preferredTrack.trim() : '';
  const tshirtSize = typeof body.tshirtSize === 'string' ? body.tshirtSize.trim() : '';
  const dietaryNotes = typeof body.dietaryNotes === 'string' ? body.dietaryNotes.trim() : '';
  const agreedToConduct = body.agreedToConduct === true;

  if (fullName.length < 2 || fullName.length > 100) {
    fieldErrors.fullName = 'Enter your full name (2 to 100 characters).';
  }
  if (!EMAIL_PATTERN.test(email) || email.length > 160) {
    fieldErrors.email = 'Enter a valid university or personal email address.';
  }
  if (university.length < 2 || university.length > 140) {
    fieldErrors.university = 'Enter your college or university name.';
  }
  if (!ALLOWED_GRAD_YEARS.has(graduationYear)) {
    fieldErrors.graduationYear = 'Select a valid graduation year.';
  }
  if (!ALLOWED_DISCIPLINES.has(discipline)) {
    fieldErrors.discipline = 'Select a valid primary discipline.';
  }
  if (!ALLOWED_TEAM_MODES.has(teamMode)) {
    fieldErrors.teamMode = 'Select a valid team participation option.';
  }
  if (teamMode === 'existing' && (teamName.length < 2 || teamName.length > 80)) {
    fieldErrors.teamName = 'Enter your existing team name or invite code.';
  }
  if (!ALLOWED_TRACKS.has(preferredTrack)) {
    fieldErrors.preferredTrack = 'Select a valid engineering track.';
  }
  if (!ALLOWED_TSHIRT_SIZES.has(tshirtSize)) {
    fieldErrors.tshirtSize = 'Select a valid shirt size.';
  }
  if (dietaryNotes.length > 240) {
    fieldErrors.dietaryNotes = 'Dietary or hardware notes must be 240 characters or fewer.';
  }
  if (!agreedToConduct) {
    fieldErrors.agreedToConduct = 'Confirm the participant code of conduct to register.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    data: {
      fullName,
      email,
      university,
      graduationYear,
      discipline,
      teamMode,
      teamName: teamMode === 'existing' ? teamName : '',
      preferredTrack,
      tshirtSize,
      dietaryNotes,
      agreedToConduct: true,
    },
  };
}

function computeStats(records: StoredRegistration[]): EventStats {
  const trackCounts: Record<string, number> = {};
  for (const track of ALLOWED_TRACKS) {
    trackCounts[track] = 0;
  }
  for (const record of records) {
    if (record.preferredTrack in trackCounts) {
      trackCounts[record.preferredTrack] += 1;
    }
  }
  const registeredCount = records.length;
  return {
    capacity: EVENT_CAPACITY,
    registeredCount,
    remainingSeats: Math.max(0, EVENT_CAPACITY - registeredCount),
    trackCounts,
  };
}

export async function getEventStats(): Promise<EventStats> {
  const records = await readRegistrations();
  return computeStats(records);
}

export async function getAllRegistrations(): Promise<{
  registrations: StoredRegistration[];
  stats: EventStats;
}> {
  const records = await readRegistrations();
  const sorted = [...records].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  return {
    registrations: sorted,
    stats: computeStats(records),
  };
}

export async function createRegistration(
  input: RegistrationInput,
): Promise<
  | { status: 'created'; registration: StoredRegistration; stats: EventStats }
  | { status: 'duplicate' }
  | { status: 'full' }
> {
  return serializeWrite(async () => {
    const records = await readRegistrations();
    if (records.length >= EVENT_CAPACITY) {
      return { status: 'full' };
    }
    const existing = records.find((item) => item.email === input.email);
    if (existing) {
      return { status: 'duplicate' };
    }

    let passId = '';
    const existingIds = new Set(records.map((r) => r.passId));
    do {
      const code = crypto.randomBytes(3).toString('hex').toUpperCase();
      passId = `NGH-26-${code}`;
    } while (existingIds.has(passId));

    const registration: StoredRegistration = {
      ...input,
      passId,
      submittedAt: new Date().toISOString(),
    };

    const nextRecords = [...records, registration];
    await writeRegistrationsAtomically(nextRecords);
    return {
      status: 'created',
      registration,
      stats: computeStats(nextRecords),
    };
  });
}

export async function lookupRegistration(
  passId: string,
  email: string,
): Promise<StoredRegistration | null> {
  const normalizedPass = passId.trim().toUpperCase();
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedPass || !normalizedEmail) {
    return null;
  }

  const records = await readRegistrations();
  const match = records.find(
    (item) => item.passId === normalizedPass && item.email === normalizedEmail,
  );
  return match ?? null;
}

export async function withdrawRegistration(
  passId: string,
  email: string,
): Promise<{ removed: boolean; stats: EventStats }> {
  const normalizedPass = passId.trim().toUpperCase();
  const normalizedEmail = email.trim().toLowerCase();

  return serializeWrite(async () => {
    const records = await readRegistrations();
    const nextRecords = records.filter(
      (item) => !(item.passId === normalizedPass && item.email === normalizedEmail),
    );
    const removed = nextRecords.length !== records.length;
    if (removed) {
      await writeRegistrationsAtomically(nextRecords);
    }
    return {
      removed,
      stats: computeStats(nextRecords),
    };
  });
}
