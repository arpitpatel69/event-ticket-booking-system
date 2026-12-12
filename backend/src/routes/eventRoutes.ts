import { Router, type NextFunction, type Response } from 'express';
import { UnauthorizedError } from '../errors/AppError.js';
import { requireAdmin } from '../middleware/authMiddleware.js';
import type { BookingService } from '../services/bookingService.js';
import type { EventService, SearchEventQuery } from '../services/eventService.js';
import type { AuthenticatedRequest } from '../types/models.js';

export function createEventRouter(
  eventService: EventService,
  bookingService: BookingService
): Router {
  const router = Router();

  router.get('/', (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const includePast = req.query.includePast === 'true' && req.user?.role === 'admin';
      const events = eventService.getUpcomingEvents(includePast);
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  });

  router.get('/search', (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const query = req.query as SearchEventQuery;
      const events = eventService.searchEvents({
        ...query,
        includePast: query.includePast === 'true' && req.user?.role === 'admin' ? 'true' : undefined
      });
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requireAdmin, (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const event = eventService.createEvent(req.body ?? {});
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', requireAdmin, (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const event = eventService.updateEvent(String(req.params.id), req.body ?? {});
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    '/:id',
    requireAdmin,
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        eventService.deleteEvent(String(req.params.id));
        res.status(200).json({ message: 'Event deleted successfully.' });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/:id/book', (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const booking = bookingService.bookTickets(
        req.user.userId,
        String(req.params.id),
        req.body?.tickets
      );
      res.status(201).json({ booking });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/add-seats',
    requireAdmin,
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const event = bookingService.addSeats(String(req.params.id), req.body?.seats);
        res.status(200).json({ event });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
