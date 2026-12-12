import crypto from 'node:crypto';
import { ConflictError, NotFoundError, ValidationError } from '../errors/AppError.js';
import type { EventRepository, EventSearchCriteria } from '../repositories/eventRepository.js';
import type { EventRecord } from '../types/models.js';

export interface CreateEventInput {
  eventCode?: unknown;
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  dateTime?: unknown;
  ticketPrice?: unknown;
  seatsAvailable?: unknown;
  description?: unknown;
}

export interface SearchEventQuery {
  q?: string;
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
  includePast?: string;
}

function parseNonEmptyString(value: unknown, fieldLabel: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ValidationError(`${fieldLabel} is required.`);
  }
  return value.trim();
}

function parseIsoDateTime(value: unknown, fieldLabel: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ValidationError(`${fieldLabel} is required.`);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError(`${fieldLabel} must be a valid date and time.`);
  }
  return parsed.toISOString();
}

function parseTicketPrice(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(num) || num < 0) {
    throw new ValidationError('Ticket price must be a non-negative number.');
  }
  return Math.round(num * 100) / 100;
}

function parseSeatsAvailable(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (value === '' || value === null || value === undefined || !Number.isInteger(num) || num < 0) {
    throw new ValidationError('Seats available must be a whole number of 0 or more.');
  }
  return num;
}

function parseOptionalNumber(raw: string | undefined, fieldLabel: string): number | undefined {
  if (raw === undefined || raw === '') return undefined;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) {
    throw new ValidationError(`${fieldLabel} must be a non-negative number.`);
  }
  return num;
}

function parseOptionalDate(raw: string | undefined, fieldLabel: string): string | undefined {
  if (raw === undefined || raw === '') return undefined;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError(`${fieldLabel} must be a valid date.`);
  }
  return parsed.toISOString();
}

export class EventService {
  constructor(private readonly eventRepo: EventRepository) {}

  createEvent(input: CreateEventInput): EventRecord {
    const eventCode = parseNonEmptyString(input.eventCode, 'Event code');
    const name = parseNonEmptyString(input.name, 'Event name');
    const venue = parseNonEmptyString(input.venue, 'Venue');
    const category = parseNonEmptyString(input.category, 'Category').toLowerCase();
    const dateTime = parseIsoDateTime(input.dateTime, 'Event date and time');
    const ticketPrice = parseTicketPrice(input.ticketPrice);
    const seatsAvailable = parseSeatsAvailable(input.seatsAvailable);
    const description = typeof input.description === 'string' ? input.description.trim() : '';

    const existingByCode = this.eventRepo.findByEventCode(eventCode);
    if (existingByCode) {
      throw new ConflictError(`An event with code "${eventCode}" already exists.`);
    }

    const now = new Date().toISOString();
    const event: EventRecord = {
      id: crypto.randomUUID(),
      eventCode,
      name,
      venue,
      category,
      dateTime,
      ticketPrice,
      seatsAvailable,
      description,
      createdAt: now,
      updatedAt: now
    };

    return this.eventRepo.create(event);
  }

  getUpcomingEvents(includePast = false): EventRecord[] {
    if (includePast) {
      return this.eventRepo.findAll();
    }
    return this.eventRepo.findUpcoming(new Date().toISOString());
  }

  searchEvents(query: SearchEventQuery): EventRecord[] {
    const minPrice = parseOptionalNumber(query.minPrice, 'minPrice');
    const maxPrice = parseOptionalNumber(query.maxPrice, 'maxPrice');
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      throw new ValidationError('minPrice cannot be greater than maxPrice.');
    }

    const startDate = parseOptionalDate(query.startDate, 'startDate');
    const endDate = parseOptionalDate(query.endDate, 'endDate');
    if (startDate && endDate && startDate > endDate) {
      throw new ValidationError('startDate cannot be after endDate.');
    }

    const criteria: EventSearchCriteria = {
      q: query.q?.trim() || undefined,
      name: query.name?.trim() || undefined,
      venue: query.venue?.trim() || undefined,
      category: query.category?.trim() || undefined,
      startDate,
      endDate,
      minPrice,
      maxPrice,
      upcomingOnlyAfter: query.includePast === 'true' ? undefined : new Date().toISOString()
    };

    return this.eventRepo.search(criteria);
  }

  updateEvent(id: string, input: CreateEventInput): EventRecord {
    const existing = this.eventRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found.');
    }

    const eventCode =
      input.eventCode !== undefined
        ? parseNonEmptyString(input.eventCode, 'Event code')
        : existing.eventCode;

    if (eventCode.toLowerCase() !== existing.eventCode.toLowerCase()) {
      const codeCollision = this.eventRepo.findByEventCode(eventCode);
      if (codeCollision && codeCollision.id !== existing.id) {
        throw new ConflictError(`An event with code "${eventCode}" already exists.`);
      }
    }

    const updated: EventRecord = {
      ...existing,
      eventCode,
      name: input.name !== undefined ? parseNonEmptyString(input.name, 'Event name') : existing.name,
      venue: input.venue !== undefined ? parseNonEmptyString(input.venue, 'Venue') : existing.venue,
      category:
        input.category !== undefined
          ? parseNonEmptyString(input.category, 'Category').toLowerCase()
          : existing.category,
      dateTime:
        input.dateTime !== undefined
          ? parseIsoDateTime(input.dateTime, 'Event date and time')
          : existing.dateTime,
      ticketPrice:
        input.ticketPrice !== undefined ? parseTicketPrice(input.ticketPrice) : existing.ticketPrice,
      seatsAvailable:
        input.seatsAvailable !== undefined
          ? parseSeatsAvailable(input.seatsAvailable)
          : existing.seatsAvailable,
      description:
        input.description !== undefined
          ? typeof input.description === 'string'
            ? input.description.trim()
            : ''
          : existing.description,
      updatedAt: new Date().toISOString()
    };

    return this.eventRepo.update(updated);
  }

  deleteEvent(id: string): void {
    const deleted = this.eventRepo.delete(id);
    if (!deleted) {
      throw new NotFoundError('Event not found.');
    }
  }
}
