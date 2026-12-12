import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { EventRecord } from '../types/models.js';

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

export interface EventSearchCriteria {
  q?: string;
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  upcomingOnlyAfter?: string;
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

const SELECT_COLUMNS = `
  id, event_code, name, venue, category, date_time,
  ticket_price, seats_available, description, created_at, updated_at
`;

export class EventRepository {
  constructor(private readonly db: DatabaseSync) {}

  create(event: EventRecord): EventRecord {
    const stmt = this.db.prepare(`
      INSERT INTO events (
        id, event_code, name, venue, category, date_time,
        ticket_price, seats_available, description, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      event.id,
      event.eventCode,
      event.name,
      event.venue,
      event.category,
      event.dateTime,
      event.ticketPrice,
      event.seatsAvailable,
      event.description,
      event.createdAt,
      event.updatedAt
    );
    return event;
  }

  findById(id: string): EventRecord | null {
    const stmt = this.db.prepare(`SELECT ${SELECT_COLUMNS} FROM events WHERE id = ?`);
    const row = stmt.get(id) as EventRow | undefined;
    return row ? mapEventRow(row) : null;
  }

  findByEventCode(eventCode: string): EventRecord | null {
    const stmt = this.db.prepare(
      `SELECT ${SELECT_COLUMNS} FROM events WHERE event_code = ? COLLATE NOCASE`
    );
    const row = stmt.get(eventCode) as EventRow | undefined;
    return row ? mapEventRow(row) : null;
  }

  findUpcoming(nowIso: string): EventRecord[] {
    const stmt = this.db.prepare(
      `SELECT ${SELECT_COLUMNS} FROM events WHERE date_time > ? ORDER BY date_time ASC`
    );
    const rows = stmt.all(nowIso) as unknown as EventRow[];
    return rows.map(mapEventRow);
  }

  findAll(): EventRecord[] {
    const stmt = this.db.prepare(`SELECT ${SELECT_COLUMNS} FROM events ORDER BY date_time ASC`);
    const rows = stmt.all() as unknown as EventRow[];
    return rows.map(mapEventRow);
  }

  search(criteria: EventSearchCriteria): EventRecord[] {
    const conditions: string[] = [];
    const params: SQLInputValue[] = [];

    if (criteria.upcomingOnlyAfter) {
      conditions.push('date_time > ?');
      params.push(criteria.upcomingOnlyAfter);
    }
    if (criteria.q) {
      conditions.push('(LOWER(name) LIKE ? OR LOWER(venue) LIKE ? OR LOWER(event_code) LIKE ?)');
      const term = `%${criteria.q.toLowerCase()}%`;
      params.push(term, term, term);
    }
    if (criteria.name) {
      conditions.push('LOWER(name) LIKE ?');
      params.push(`%${criteria.name.toLowerCase()}%`);
    }
    if (criteria.venue) {
      conditions.push('LOWER(venue) LIKE ?');
      params.push(`%${criteria.venue.toLowerCase()}%`);
    }
    if (criteria.category) {
      conditions.push('LOWER(category) = ?');
      params.push(criteria.category.toLowerCase());
    }
    if (criteria.startDate) {
      conditions.push('date_time >= ?');
      params.push(criteria.startDate);
    }
    if (criteria.endDate) {
      conditions.push('date_time <= ?');
      params.push(criteria.endDate);
    }
    if (criteria.minPrice !== undefined) {
      conditions.push('ticket_price >= ?');
      params.push(criteria.minPrice);
    }
    if (criteria.maxPrice !== undefined) {
      conditions.push('ticket_price <= ?');
      params.push(criteria.maxPrice);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `SELECT ${SELECT_COLUMNS} FROM events ${whereClause} ORDER BY date_time ASC`;
    const stmt = this.db.prepare(sql);
    const rows = stmt.all(...params) as unknown as EventRow[];
    return rows.map(mapEventRow);
  }

  update(event: EventRecord): EventRecord {
    const stmt = this.db.prepare(`
      UPDATE events
      SET event_code = ?, name = ?, venue = ?, category = ?, date_time = ?,
          ticket_price = ?, seats_available = ?, description = ?, updated_at = ?
      WHERE id = ?
    `);
    stmt.run(
      event.eventCode,
      event.name,
      event.venue,
      event.category,
      event.dateTime,
      event.ticketPrice,
      event.seatsAvailable,
      event.description,
      event.updatedAt,
      event.id
    );
    return event;
  }

  delete(id: string): boolean {
    const stmt = this.db.prepare('DELETE FROM events WHERE id = ?');
    const result = stmt.run(id);
    return Number(result.changes) > 0;
  }
}
