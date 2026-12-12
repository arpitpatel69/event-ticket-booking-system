import type {
  BookingItem,
  EventFormPayload,
  EventItem,
  EventSearchFilters,
  User
} from '../types/index.ts';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined)
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status);
  }

  return data as T;
}

export const api = {
  login(email: string, password: string) {
    return requestJson<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
  },

  register(name: string, email: string, password: string, adminCode?: string) {
    return requestJson<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name,
        email,
        password,
        ...(adminCode ? { adminCode } : {})
      })
    });
  },

  getUpcomingEvents(token: string, includePast = false) {
    const suffix = includePast ? '?includePast=true' : '';
    return requestJson<{ events: EventItem[] }>(`/api/events${suffix}`, {}, token);
  },

  searchEvents(token: string, filters: EventSearchFilters) {
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(filters)) {
      if (val !== undefined && val !== '') {
        params.set(key, val);
      }
    }
    return requestJson<{ events: EventItem[] }>(`/api/events/search?${params.toString()}`, {}, token);
  },

  createEvent(token: string, payload: EventFormPayload) {
    return requestJson<{ event: EventItem }>(
      '/api/events',
      {
        method: 'POST',
        body: JSON.stringify(payload)
      },
      token
    );
  },

  updateEvent(token: string, eventId: string, payload: Partial<EventFormPayload>) {
    return requestJson<{ event: EventItem }>(
      `/api/events/${eventId}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload)
      },
      token
    );
  },

  deleteEvent(token: string, eventId: string) {
    return requestJson<{ message: string }>(
      `/api/events/${eventId}`,
      { method: 'DELETE' },
      token
    );
  },

  addSeats(token: string, eventId: string, seats: number) {
    return requestJson<{ event: EventItem }>(
      `/api/events/${eventId}/add-seats`,
      {
        method: 'POST',
        body: JSON.stringify({ seats })
      },
      token
    );
  },

  bookTickets(token: string, eventId: string, tickets: number) {
    return requestJson<{ booking: Omit<BookingItem, 'event'> }>(
      `/api/events/${eventId}/book`,
      {
        method: 'POST',
        body: JSON.stringify({ tickets })
      },
      token
    );
  },

  getMyBookings(token: string) {
    return requestJson<{ bookings: BookingItem[] }>('/api/bookings/me', {}, token);
  },

  cancelBooking(token: string, bookingId: string) {
    return requestJson<{ booking: Omit<BookingItem, 'event'> }>(
      `/api/bookings/${bookingId}/cancel`,
      { method: 'POST' },
      token
    );
  }
};
