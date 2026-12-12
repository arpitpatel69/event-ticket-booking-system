import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createTempDbPath } from './helpers/testDb.js';
import { futureIso, pastIso, registerUserAndGetToken } from './helpers/authHelper.js';

describe('Bookings & Seat Management API', () => {
  let cleanup: () => void;
  let app: ReturnType<typeof createApp>['app'];
  let closeDb: () => void;
  let adminToken: string;
  let aliceToken: string;
  let bobToken: string;
  let aliceId: string;
  let upcomingEventId: string;
  let pastEventId: string;

  beforeEach(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    process.env.ADMIN_INVITE_CODE = 'SECRET_ADMIN_CODE';
    const temp = createTempDbPath();
    cleanup = temp.cleanup;
    const created = createApp(temp.dbPath);
    app = created.app;
    closeDb = created.close;

    adminToken = (await registerUserAndGetToken(app, { name: 'Admin', isAdmin: true })).token;
    const alice = await registerUserAndGetToken(app, { name: 'Alice' });
    aliceToken = alice.token;
    aliceId = alice.userId;
    bobToken = (await registerUserAndGetToken(app, { name: 'Bob' })).token;

    const upcomingRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'LIVE-2026',
        name: 'Symphony Orchestra Night',
        venue: 'Grand Opera House',
        category: 'concert',
        dateTime: futureIso(10),
        ticketPrice: 49.99,
        seatsAvailable: 10
      });
    upcomingEventId = upcomingRes.body.event.id;

    const pastRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'OLD-2025',
        name: 'Past Gala',
        venue: 'Old Theatre',
        category: 'theatre',
        dateTime: pastIso(1),
        ticketPrice: 30,
        seatsAvailable: 20
      });
    pastEventId = pastRes.body.event.id;
  });

  afterEach(() => {
    closeDb();
    cleanup();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, deducts seatsAvailable, and records totalPrice and confirmed status', async () => {
      const res = await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        userId: aliceId,
        eventId: upcomingEventId,
        tickets: 3,
        totalPrice: 149.97,
        status: 'confirmed'
      });
      expect(res.body.booking.id).toBeTypeOf('string');
      expect(res.body.booking.bookedAt).toBeTypeOf('string');

      const eventsRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${aliceToken}`);
      const updatedEvent = eventsRes.body.events.find(
        (e: { id: string }) => e.id === upcomingEventId
      );
      expect(updatedEvent.seatsAvailable).toBe(7);
    });

    it('preserves historical totalPrice even if admin later changes ticketPrice', async () => {
      const bookRes = await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 });
      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking.totalPrice).toBe(99.98);

      await request(app)
        .put(`/api/events/${upcomingEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 100 });

      const myRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(myRes.status).toBe(200);
      expect(myRes.body.bookings[0].totalPrice).toBe(99.98);
    });

    it('rejects invalid ticket counts (0, negative, decimal, non-number) without changing seats', async () => {
      for (const invalidTickets of [0, -2, 1.5, 'two', null, undefined]) {
        const res = await request(app)
          .post(`/api/events/${upcomingEventId}/book`)
          .set('Authorization', `Bearer ${aliceToken}`)
          .send({ tickets: invalidTickets });

        expect(res.status).toBe(400);
        expect(res.body.error).toBeTypeOf('string');
      }

      const eventsRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${aliceToken}`);
      const event = eventsRes.body.events.find((e: { id: string }) => e.id === upcomingEventId);
      expect(event.seatsAvailable).toBe(10);
    });

    it('rejects booking more tickets than seatsAvailable without changing seats', async () => {
      const res = await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 11 });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/seat/i);

      const eventsRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${aliceToken}`);
      const event = eventsRes.body.events.find((e: { id: string }) => e.id === upcomingEventId);
      expect(event.seatsAvailable).toBe(10);
    });

    it('rejects booking an event whose dateTime has already passed', async () => {
      const res = await request(app)
        .post(`/api/events/${pastEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/past|started/i);
    });

    it('returns 404 when booking a non-existent event', async () => {
      const res = await request(app)
        .post('/api/events/non-existent-id/book')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows admin to add seats to an event', async () => {
      const res = await request(app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(res.status).toBe(200);
      expect(res.body.event.seatsAvailable).toBe(60);
    });

    it('forbids non-admin users from adding seats', async () => {
      const res = await request(app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ seats: 50 });

      expect(res.status).toBe(403);
    });

    it('rejects non-positive or non-integer seat additions', async () => {
      const res = await request(app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
    it('returns only the logged-in user bookings with event metadata', async () => {
      await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ tickets: 4 });

      const aliceRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(aliceRes.status).toBe(200);
      expect(aliceRes.body.bookings).toHaveLength(1);
      expect(aliceRes.body.bookings[0].tickets).toBe(2);
      expect(aliceRes.body.bookings[0].event.eventCode).toBe('LIVE-2026');
    });

    it('allows owner to cancel before event start, returns seats, and blocks double cancellation', async () => {
      const bookRes = await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id;

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('cancelled');

      const eventsRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${aliceToken}`);
      const event = eventsRes.body.events.find((e: { id: string }) => e.id === upcomingEventId);
      expect(event.seatsAvailable).toBe(10);

      const doubleCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(doubleCancel.status).toBe(409);

      const eventsResAfter = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${aliceToken}`);
      const eventAfter = eventsResAfter.body.events.find(
        (e: { id: string }) => e.id === upcomingEventId
      );
      expect(eventAfter.seatsAvailable).toBe(10);
    });

    it('forbids another user (even an admin) from cancelling someone else booking', async () => {
      const bookRes = await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.booking.id;

      const bobCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${bobToken}`);
      expect(bobCancel.status).toBe(403);

      const adminCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminCancel.status).toBe(403);
    });

    it('rejects cancelling a booking once the event has already started', async () => {
      // Create an event very soon in the future, book it, then move event dateTime into the past via admin update
      const soonRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'SOON-1',
          name: 'About to Start',
          venue: 'Club X',
          category: 'concert',
          dateTime: futureIso(1),
          ticketPrice: 25,
          seatsAvailable: 10
        });
      const soonEventId = soonRes.body.event.id;

      const bookRes = await request(app)
        .post(`/api/events/${soonEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.booking.id;

      await request(app)
        .put(`/api/events/${soonEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dateTime: pastIso(1) });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body.error).toMatch(/started|past/i);
    });
  });
});
