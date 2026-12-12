import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createTempDbPath } from './helpers/testDb.js';
import { futureIso, pastIso, registerUserAndGetToken } from './helpers/authHelper.js';

describe('Events API', () => {
  let cleanup: () => void;
  let app: ReturnType<typeof createApp>['app'];
  let closeDb: () => void;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    process.env.ADMIN_INVITE_CODE = 'SECRET_ADMIN_CODE';
    const temp = createTempDbPath();
    cleanup = temp.cleanup;
    const created = createApp(temp.dbPath);
    app = created.app;
    closeDb = created.close;

    adminToken = (await registerUserAndGetToken(app, { name: 'Admin', isAdmin: true })).token;
    userToken = (await registerUserAndGetToken(app, { name: 'Regular User' })).token;
  });

  afterEach(() => {
    closeDb();
    cleanup();
  });

  describe('POST /api/events', () => {
    it('allows an admin to create a new event', async () => {
      const payload = {
        eventCode: 'CONF-2026-01',
        name: 'Global Tech Summit',
        venue: 'Moscone Center',
        category: 'conference',
        dateTime: futureIso(10),
        ticketPrice: 199.5,
        seatsAvailable: 250,
        description: 'Annual software engineering conference'
      };

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        eventCode: 'CONF-2026-01',
        name: 'Global Tech Summit',
        venue: 'Moscone Center',
        category: 'conference',
        ticketPrice: 199.5,
        seatsAvailable: 250
      });
      expect(res.body.event.id).toBeTypeOf('string');
    });

    it('forbids non-admin users from creating events with 403', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'CONF-2026-02',
          name: 'Unauthorized Event',
          venue: 'Main Hall',
          category: 'conference',
          dateTime: futureIso(5),
          ticketPrice: 50,
          seatsAvailable: 100
        });

      expect(res.status).toBe(403);
    });

    it('rejects duplicate eventCode (case-insensitive) with 409', async () => {
      const baseEvent = {
        eventCode: 'ROCK-01',
        name: 'Rock Night',
        venue: 'Arena One',
        category: 'concert',
        dateTime: futureIso(12),
        ticketPrice: 75,
        seatsAvailable: 500
      };

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(baseEvent);

      const dupRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...baseEvent, eventCode: 'rock-01', name: 'Different Rock Night' });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error).toMatch(/code/i);
    });

    it('rejects invalid event fields with 400', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: '',
          name: 'Bad Event',
          venue: 'Arena',
          category: 'concert',
          dateTime: 'not-a-date',
          ticketPrice: -10,
          seatsAvailable: 10.5
        });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/events', () => {
    it('returns only upcoming events sorted by dateTime ascending', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'PAST-01',
          name: 'Past Show',
          venue: 'Old Hall',
          category: 'theatre',
          dateTime: pastIso(2),
          ticketPrice: 40,
          seatsAvailable: 30
        });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'FUT-20',
          name: 'Later Concert',
          venue: 'Stadium B',
          category: 'concert',
          dateTime: futureIso(20),
          ticketPrice: 120,
          seatsAvailable: 100
        });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'FUT-05',
          name: 'Soon Concert',
          venue: 'Stadium A',
          category: 'concert',
          dateTime: futureIso(5),
          ticketPrice: 90,
          seatsAvailable: 100
        });

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'FUT-05',
        'FUT-20'
      ]);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      const seedEvents = [
        {
          eventCode: 'CON-1',
          name: 'Midnight Jazz Live',
          venue: 'Blue Note Club',
          category: 'concert',
          dateTime: futureIso(3),
          ticketPrice: 45,
          seatsAvailable: 80
        },
        {
          eventCode: 'TECH-1',
          name: 'AI Builders Conference',
          venue: 'Convention Center',
          category: 'conference',
          dateTime: futureIso(10),
          ticketPrice: 250,
          seatsAvailable: 300
        },
        {
          eventCode: 'SPT-1',
          name: 'Championship Finals',
          venue: 'National Stadium',
          category: 'sports',
          dateTime: futureIso(25),
          ticketPrice: 150,
          seatsAvailable: 1000
        }
      ];

      for (const evt of seedEvents) {
        await request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(evt);
      }
    });

    it('filters by name, venue, category, date range, and price range', async () => {
      const byName = await request(app)
        .get('/api/events/search?name=jazz')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe('CON-1');

      const byVenue = await request(app)
        .get('/api/events/search?venue=stadium')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.body.events).toHaveLength(1);
      expect(byVenue.body.events[0].eventCode).toBe('SPT-1');

      const byCategory = await request(app)
        .get('/api/events/search?category=conference')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.body.events).toHaveLength(1);
      expect(byCategory.body.events[0].eventCode).toBe('TECH-1');

      const byPrice = await request(app)
        .get('/api/events/search?minPrice=100&maxPrice=200')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPrice.body.events).toHaveLength(1);
      expect(byPrice.body.events[0].eventCode).toBe('SPT-1');

      const byDateRange = await request(app)
        .get(
          `/api/events/search?startDate=${encodeURIComponent(futureIso(1))}&endDate=${encodeURIComponent(futureIso(15))}`
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDateRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'CON-1',
        'TECH-1'
      ]);
    });

    it('rejects invalid price range where minPrice exceeds maxPrice', async () => {
      const res = await request(app)
        .get('/api/events/search?minPrice=300&maxPrice=100')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id & DELETE /api/events/:id', () => {
    let eventId: string;
    let secondEventId: string;

    beforeEach(async () => {
      const res1 = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-A',
          name: 'Event Alpha',
          venue: 'Hall A',
          category: 'theatre',
          dateTime: futureIso(7),
          ticketPrice: 60,
          seatsAvailable: 120
        });
      eventId = res1.body.event.id;

      const res2 = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-B',
          name: 'Event Beta',
          venue: 'Hall B',
          category: 'theatre',
          dateTime: futureIso(8),
          ticketPrice: 80,
          seatsAvailable: 90
        });
      secondEventId = res2.body.event.id;
    });

    it('allows admin to update an event including keeping its own eventCode', async () => {
      const res = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-A',
          name: 'Event Alpha Updated',
          ticketPrice: 65
        });

      expect(res.status).toBe(200);
      expect(res.body.event.name).toBe('Event Alpha Updated');
      expect(res.body.event.ticketPrice).toBe(65);
    });

    it('rejects updating an event with another existing eventCode (409)', async () => {
      const res = await request(app)
        .put(`/api/events/${secondEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'evt-a'
        });

      expect(res.status).toBe(409);
    });

    it('forbids non-admin from updating or deleting events', async () => {
      const putRes = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });
      expect(putRes.status).toBe(403);

      const delRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(delRes.status).toBe(403);
    });

    it('allows admin to delete an event and returns 404 afterwards', async () => {
      const delRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);

      const listRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listRes.body.events.map((e: { id: string }) => e.id)).not.toContain(eventId);

      const missingDel = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingDel.status).toBe(404);
    });
  });
});
