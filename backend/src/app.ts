import express, { type Express } from 'express';
import cors from 'cors';
import { initializeDatabase } from './db/database.js';
import { UserRepository } from './repositories/userRepository.js';
import { EventRepository } from './repositories/eventRepository.js';
import { BookingRepository } from './repositories/bookingRepository.js';
import { AuthService } from './services/authService.js';
import { EventService } from './services/eventService.js';
import { BookingService } from './services/bookingService.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createEventRouter } from './routes/eventRoutes.js';
import { createBookingRouter } from './routes/bookingRoutes.js';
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
  const eventRepo = new EventRepository(db);
  const bookingRepo = new BookingRepository(db);
  const authService = new AuthService(userRepo);
  const eventService = new EventService(eventRepo);
  const bookingService = new BookingService(bookingRepo);

  app.use('/api/auth', createAuthRouter(authService));
  app.use('/api/events', requireAuth, createEventRouter(eventService, bookingService));
  app.use('/api/bookings', requireAuth, createBookingRouter(bookingService));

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
