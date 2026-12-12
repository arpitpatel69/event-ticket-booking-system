import { Router, type NextFunction, type Response } from 'express';
import { UnauthorizedError } from '../errors/AppError.js';
import type { BookingService } from '../services/bookingService.js';
import type { AuthenticatedRequest } from '../types/models.js';

export function createBookingRouter(bookingService: BookingService): Router {
  const router = Router();

  router.get('/me', (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const bookings = bookingService.getUserBookings(req.user.userId);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/cancel', (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const booking = bookingService.cancelBooking(String(req.params.id), req.user.userId);
      res.status(200).json({ booking });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
