import { Router, type NextFunction, type Response } from 'express';
import { requireAdmin } from '../middleware/authMiddleware.js';
import type { EventService, SearchEventQuery } from '../services/eventService.js';
import type { AuthenticatedRequest } from '../types/models.js';

export function createEventRouter(eventService: EventService): Router {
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

  return router;
}
