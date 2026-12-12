import express, { type Express } from 'express';
import cors from 'cors';
import { initializeDatabase } from './db/database.js';
import { UserRepository } from './repositories/userRepository.js';
import { AuthService } from './services/authService.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { requireAuth } from './middleware/authMiddleware.js';
import { errorHandler } from './middleware/errorHandler.js';

export interface AppInstance {
  app: Express;
  close: () => void;
}

export function createApp(dbPath = process.env.DB_PATH || './data/event_booking.db'): AppInstance {
  const db = initializeDatabase(dbPath);
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  const userRepo = new UserRepository(db);
  const authService = new AuthService(userRepo);

  app.use('/api/auth', createAuthRouter(authService));
  app.use('/api/events', requireAuth);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  app.use(errorHandler);

  return {
    app,
    close: () => {
      db.close();
    }
  };
}
