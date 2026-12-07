import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  claimInitialPasscode,
  getAuthMode,
  verifyBearerToken,
  verifyOrganizerPasscode,
} from './server/organizerAuth.ts';
import {
  createRegistration,
  getAllRegistrations,
  getEventStats,
  lookupRegistration,
  validateRegistrationPayload,
  withdrawRegistration,
} from './server/registrationStore.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function requireOrganizerAuth(req: Request, res: Response, next: NextFunction) {
  if (!verifyBearerToken(req.headers.authorization)) {
    res.status(401).json({ error: 'Organizer sign-in required.' });
    return;
  }
  next();
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/event', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const stats = await getEventStats();
      res.json({
        name: 'Northgate Hack 2026',
        dates: 'November 13–15, 2026',
        venue: 'Gates Engineering Atrium, Northgate University',
        stats,
      });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/registrations', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validation = validateRegistrationPayload(req.body);
      if (!validation.ok) {
        res.status(400).json({
          error: 'Please check the highlighted registration fields.',
          fieldErrors: validation.fieldErrors,
        });
        return;
      }

      const result = await createRegistration(validation.data);
      if (result.status === 'duplicate') {
        res.status(409).json({
          error: 'An application with this email address is already registered. Use Check Existing Pass to view your pass ID.',
          fieldErrors: {
            email: 'This email address is already registered.',
          },
        });
        return;
      }

      if (result.status === 'full') {
        res.status(409).json({
          error: 'All 450 workbench seats are currently filled.',
        });
        return;
      }

      res.status(201).json({
        registration: result.registration,
        stats: result.stats,
      });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/registrations/lookup', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const passId = typeof req.query.passId === 'string' ? req.query.passId : '';
      const email = typeof req.query.email === 'string' ? req.query.email : '';

      if (!passId.trim() || !email.trim()) {
        res.status(400).json({
          error: 'Both Pass ID and email address are required to look up a registration.',
        });
        return;
      }

      const record = await lookupRegistration(passId, email);
      if (!record) {
        res.status(404).json({
          error: 'No matching registration was found for that Pass ID and email.',
        });
        return;
      }

      res.json({ registration: record });
    } catch (error) {
      next(error);
    }
  });

  app.delete('/api/registrations/lookup', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const passId = typeof req.query.passId === 'string' ? req.query.passId : '';
      const email = typeof req.query.email === 'string' ? req.query.email : '';

      if (!passId.trim() || !email.trim()) {
        res.status(400).json({
          error: 'Both Pass ID and email address are required to withdraw a registration.',
        });
        return;
      }

      const result = await withdrawRegistration(passId, email);
      if (!result.removed) {
        res.status(404).json({
          error: 'No matching registration was found for that Pass ID and email.',
        });
        return;
      }

      res.json({
        withdrawn: true,
        stats: result.stats,
      });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/organizer/status', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = await getAuthMode();
      res.json({ mode });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/organizer/setup', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
      const result = await claimInitialPasscode(passcode);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(201).json({ token: result.token });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/organizer/login', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
      const result = await verifyOrganizerPasscode(passcode);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ token: result.token });
    } catch (error) {
      next(error);
    }
  });

  app.get(
    '/api/organizer/registrations',
    requireOrganizerAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const trackFilter = typeof req.query.track === 'string' ? req.query.track.trim() : '';
        const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
        const { registrations, stats } = await getAllRegistrations();

        const filtered = registrations.filter((item) => {
          if (trackFilter && trackFilter !== 'All' && item.preferredTrack !== trackFilter) {
            return false;
          }
          if (search) {
            const haystack = `${item.passId} ${item.fullName} ${item.email} ${item.university} ${item.teamName}`.toLowerCase();
            if (!haystack.includes(search)) {
              return false;
            }
          }
          return true;
        });

        res.json({
          registrations: filtered,
          stats,
        });
      } catch (error) {
        next(error);
      }
    },
  );

  app.get(
    '/api/organizer/registrations.csv',
    requireOrganizerAuth,
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const { registrations } = await getAllRegistrations();
        const headers = [
          'Pass ID',
          'Full Name',
          'Email',
          'University',
          'Grad Year',
          'Discipline',
          'Team Mode',
          'Team Name',
          'Preferred Track',
          'Shirt Size',
          'Notes',
          'Submitted At',
        ];
        const rows = registrations.map((item) =>
          [
            item.passId,
            item.fullName,
            item.email,
            item.university,
            item.graduationYear,
            item.discipline,
            item.teamMode,
            item.teamName,
            item.preferredTrack,
            item.tshirtSize,
            item.dietaryNotes,
            item.submittedAt,
          ]
            .map(escapeCsvCell)
            .join(','),
        );
        const csv = [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          'attachment; filename="northgate-hack-registrations.csv"',
        );
        res.send(csv);
      } catch (error) {
        next(error);
      }
    },
  );

  // Always return JSON 404 for unknown API routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.resolve(distDir, 'index.html'));
      });
    }
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Server error:', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  app.listen(port, '0.0.0.0', () => {
    console.log(`Northgate Hack server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
