import { ValidationError } from '../errors/AppError.js';
import type { BookingRepository } from '../repositories/bookingRepository.js';
import type { BookingRecord, BookingWithEvent, EventRecord } from '../types/models.js';

function parsePositiveWholeNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new ValidationError(`${label} must be a whole number of at least 1.`);
  }
  return value;
}

export class BookingService {
  constructor(private readonly bookingRepo: BookingRepository) {}

  bookTickets(userId: string, eventId: string, ticketsInput: unknown): BookingRecord {
    const tickets = parsePositiveWholeNumber(ticketsInput, 'Ticket count');
    return this.bookingRepo.bookTicketsAtomic(userId, eventId, tickets);
  }

  addSeats(eventId: string, seatsInput: unknown): EventRecord {
    const seats = parsePositiveWholeNumber(seatsInput, 'Seats count');
    return this.bookingRepo.addSeatsAtomic(eventId, seats);
  }

  getUserBookings(userId: string): BookingWithEvent[] {
    return this.bookingRepo.findByUserId(userId);
  }

  cancelBooking(bookingId: string, userId: string): BookingRecord {
    return this.bookingRepo.cancelBookingAtomic(bookingId, userId);
  }
}
