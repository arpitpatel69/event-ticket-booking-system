import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError
} from '../errors/AppError.js';
import type {
  BookingRecord,
  BookingStatus,
  BookingWithEvent,
  EventRecord
} from '../types/models.js';

interface EventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available: number;
  description: string;
  created_at: string;
  updated_at: string;
}

interface BookingJoinRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: BookingStatus;
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: string;
  event_date_time: string;
  event_ticket_price: number;
}

function mapEventRow(row: EventRow): EventRecord {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: row.date_time,
    ticketPrice: row.ticket_price,
    seatsAvailable: row.seats_available,
    description: row.description,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export class BookingRepository {
  constructor(private readonly db: DatabaseSync) {}

  private runInTransaction<T>(work: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure if transaction already aborted
      }
      throw error;
    }
  }

  bookTicketsAtomic(userId: string, eventId: string, tickets: number): BookingRecord {
    return this.runInTransaction(() => {
      const event = this.db
        .prepare('SELECT * FROM events WHERE id = ?')
        .get(eventId) as EventRow | undefined;

      if (!event) {
        throw new NotFoundError('Event not found.');
      }

      const now = new Date();
      if (new Date(event.date_time).getTime() <= now.getTime()) {
        throw new ValidationError('Cannot book tickets for a past or already started event.');
      }

      if (tickets > event.seats_available) {
        throw new ConflictError(
          `Only ${event.seats_available} seat(s) available for this event.`
        );
      }

      const updatedAt = now.toISOString();
      this.db
        .prepare('UPDATE events SET seats_available = seats_available - ?, updated_at = ? WHERE id = ?')
        .run(tickets, updatedAt, eventId);

      const totalPrice = Math.round(event.ticket_price * tickets * 100) / 100;
      const booking: BookingRecord = {
        id: crypto.randomUUID(),
        userId,
        eventId,
        tickets,
        totalPrice,
        bookedAt: updatedAt,
        status: 'confirmed'
      };

      this.db
        .prepare(
          `INSERT INTO bookings (id, user_id, event_id, tickets, total_price, booked_at, status)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          booking.id,
          booking.userId,
          booking.eventId,
          booking.tickets,
          booking.totalPrice,
          booking.bookedAt,
          booking.status
        );

      return booking;
    });
  }

  addSeatsAtomic(eventId: string, seatsToAdd: number): EventRecord {
    return this.runInTransaction(() => {
      const existing = this.db
        .prepare('SELECT * FROM events WHERE id = ?')
        .get(eventId) as EventRow | undefined;

      if (!existing) {
        throw new NotFoundError('Event not found.');
      }

      const updatedAt = new Date().toISOString();
      this.db
        .prepare('UPDATE events SET seats_available = seats_available + ?, updated_at = ? WHERE id = ?')
        .run(seatsToAdd, updatedAt, eventId);

      const updated = this.db
        .prepare('SELECT * FROM events WHERE id = ?')
        .get(eventId) as unknown as EventRow;

      return mapEventRow(updated);
    });
  }

  cancelBookingAtomic(bookingId: string, requestingUserId: string): BookingRecord {
    return this.runInTransaction(() => {
      const booking = this.db
        .prepare('SELECT * FROM bookings WHERE id = ?')
        .get(bookingId) as
        | {
            id: string;
            user_id: string;
            event_id: string;
            tickets: number;
            total_price: number;
            booked_at: string;
            status: BookingStatus;
          }
        | undefined;

      if (!booking) {
        throw new NotFoundError('Booking not found.');
      }

      if (booking.user_id !== requestingUserId) {
        throw new ForbiddenError('Only the user who made this booking can cancel it.');
      }

      if (booking.status === 'cancelled') {
        throw new ConflictError('This booking has already been cancelled.');
      }

      const event = this.db
        .prepare('SELECT * FROM events WHERE id = ?')
        .get(booking.event_id) as EventRow | undefined;

      if (!event) {
        throw new NotFoundError('Associated event not found.');
      }

      const now = new Date();
      if (new Date(event.date_time).getTime() <= now.getTime()) {
        throw new ValidationError('Cannot cancel a booking after the event has started.');
      }

      const updatedAt = now.toISOString();
      this.db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(bookingId);
      this.db
        .prepare('UPDATE events SET seats_available = seats_available + ?, updated_at = ? WHERE id = ?')
        .run(booking.tickets, updatedAt, booking.event_id);

      return {
        id: booking.id,
        userId: booking.user_id,
        eventId: booking.event_id,
        tickets: booking.tickets,
        totalPrice: booking.total_price,
        bookedAt: booking.booked_at,
        status: 'cancelled'
      };
    });
  }

  findByUserId(userId: string): BookingWithEvent[] {
    const stmt = this.db.prepare(`
      SELECT
        b.id,
        b.user_id,
        b.event_id,
        b.tickets,
        b.total_price,
        b.booked_at,
        b.status,
        e.event_code,
        e.name AS event_name,
        e.venue AS event_venue,
        e.category AS event_category,
        e.date_time AS event_date_time,
        e.ticket_price AS event_ticket_price
      FROM bookings b
      INNER JOIN events e ON e.id = b.event_id
      WHERE b.user_id = ?
      ORDER BY b.booked_at DESC
    `);

    const rows = stmt.all(userId) as unknown as BookingJoinRow[];
    return rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      eventId: row.event_id,
      tickets: row.tickets,
      totalPrice: row.total_price,
      bookedAt: row.booked_at,
      status: row.status,
      event: {
        id: row.event_id,
        eventCode: row.event_code,
        name: row.event_name,
        venue: row.event_venue,
        category: row.event_category,
        dateTime: row.event_date_time,
        ticketPrice: row.event_ticket_price
      }
    }));
  }
}
