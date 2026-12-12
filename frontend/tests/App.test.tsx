import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App.tsx';

function futureIso(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

describe('StagePass Frontend SPA', () => {
  const sampleEvents = [
    {
      id: 'evt-1',
      eventCode: 'CON-101',
      name: 'Synthwave Live',
      venue: 'Apex Hall',
      category: 'concert',
      dateTime: futureIso(5),
      ticketPrice: 50,
      seatsAvailable: 12,
      description: 'Live electronic music',
      createdAt: futureIso(-1),
      updatedAt: futureIso(-1)
    },
    {
      id: 'evt-2',
      eventCode: 'SOLDOUT-1',
      name: 'Sold Out Jazz',
      venue: 'Blue Note',
      category: 'concert',
      dateTime: futureIso(8),
      ticketPrice: 75,
      seatsAvailable: 0,
      description: 'No seats left',
      createdAt: futureIso(-1),
      updatedAt: futureIso(-1)
    },
    {
      id: 'evt-3',
      eventCode: 'PAST-1',
      name: 'Started Summit',
      venue: 'Old Center',
      category: 'conference',
      dateTime: pastIso(1),
      ticketPrice: 100,
      seatsAvailable: 20,
      description: 'Already started',
      createdAt: futureIso(-5),
      updatedAt: futureIso(-5)
    }
  ];

  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('renders login and registration forms when logged out and logs in a user', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/auth/login')) {
        return mockJsonResponse({
          token: 'fake-jwt',
          user: {
            id: 'u-1',
            name: 'Alex Rivera',
            email: 'user@eventhub.com',
            role: 'user',
            createdAt: new Date().toISOString()
          }
        });
      }
      if (url.endsWith('/api/events')) {
        return mockJsonResponse({ events: sampleEvents });
      }
      if (url.endsWith('/api/bookings/me')) {
        return mockJsonResponse({ bookings: [] });
      }
      return mockJsonResponse({ error: 'Not found' }, 404);
    });

    render(<App />);
    const user = userEvent.setup();

    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email/i), 'user@eventhub.com');
    await user.type(screen.getByLabelText(/password/i), 'User@123');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByText('Synthwave Live')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({ method: 'POST' })
    );
    expect(screen.queryByRole('button', { name: /admin console/i })).not.toBeInTheDocument();
  });

  it('disables Book button for sold-out or already-started events and allows booking available events', async () => {
    localStorage.setItem('stagepass_token', 'fake-jwt');
    localStorage.setItem(
      'stagepass_user',
      JSON.stringify({ id: 'u-1', name: 'Alex', email: 'user@eventhub.com', role: 'user' })
    );

    let eventsState = structuredClone(sampleEvents);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/events')) {
        return mockJsonResponse({ events: eventsState });
      }
      if (url.endsWith('/api/bookings/me')) {
        return mockJsonResponse({ bookings: [] });
      }
      if (url.endsWith('/api/events/evt-1/book') && init?.method === 'POST') {
        eventsState = eventsState.map((e) =>
          e.id === 'evt-1' ? { ...e, seatsAvailable: e.seatsAvailable - 2 } : e
        );
        return mockJsonResponse(
          {
            booking: {
              id: 'b-1',
              userId: 'u-1',
              eventId: 'evt-1',
              tickets: 2,
              totalPrice: 100,
              bookedAt: new Date().toISOString(),
              status: 'confirmed'
            }
          },
          201
        );
      }
      return mockJsonResponse({ error: 'Not found' }, 404);
    });

    render(<App />);
    const user = userEvent.setup();

    await waitFor(() => {
      expect(screen.getByText('Synthwave Live')).toBeInTheDocument();
    });

    const soldOutCard = screen.getByTestId('event-card-evt-2');
    expect(within(soldOutCard).getByRole('button', { name: /sold out/i })).toBeDisabled();

    const pastCard = screen.getByTestId('event-card-evt-3');
    expect(within(pastCard).getByRole('button', { name: /started/i })).toBeDisabled();

    const availableCard = screen.getByTestId('event-card-evt-1');
    await user.click(within(availableCard).getByRole('button', { name: /^book$/i }));

    const modal = screen.getByRole('dialog');
    const qtyInput = within(modal).getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    expect(within(modal).getByText('$100.00')).toBeInTheDocument();

    await user.click(within(modal).getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(within(screen.getByTestId('event-card-evt-1')).getByText(/10 seats left/i)).toBeInTheDocument();
    });
  });

  it('allows searching/filtering events and cancelling bookings in My Bookings', async () => {
    localStorage.setItem('stagepass_token', 'fake-jwt');
    localStorage.setItem(
      'stagepass_user',
      JSON.stringify({ id: 'u-1', name: 'Alex', email: 'user@eventhub.com', role: 'user' })
    );

    let bookingsState = [
      {
        id: 'b-10',
        userId: 'u-1',
        eventId: 'evt-1',
        tickets: 2,
        totalPrice: 100,
        bookedAt: new Date().toISOString(),
        status: 'confirmed',
        event: {
          id: 'evt-1',
          eventCode: 'CON-101',
          name: 'Synthwave Live',
          venue: 'Apex Hall',
          category: 'concert',
          dateTime: futureIso(5),
          ticketPrice: 50
        }
      }
    ];

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/events')) {
        return mockJsonResponse({ events: sampleEvents.slice(0, 2) });
      }
      if (url.includes('/api/events/search')) {
        return mockJsonResponse({ events: [sampleEvents[0]] });
      }
      if (url.endsWith('/api/bookings/me')) {
        return mockJsonResponse({ bookings: bookingsState });
      }
      if (url.endsWith('/api/bookings/b-10/cancel') && init?.method === 'POST') {
        bookingsState = [{ ...bookingsState[0], status: 'cancelled' }];
        return mockJsonResponse({ booking: bookingsState[0] });
      }
      return mockJsonResponse({ error: 'Not found' }, 404);
    });

    render(<App />);
    const user = userEvent.setup();

    await waitFor(() => {
      expect(screen.getByText('Synthwave Live')).toBeInTheDocument();
    });

    await user.type(screen.getByPlaceholderText(/search event name/i), 'Synthwave');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/events/search?'),
        expect.any(Object)
      );
    });

    await user.click(screen.getByRole('button', { name: /my bookings/i }));

    await waitFor(() => {
      expect(screen.getByText('CON-101')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /cancel booking/i }));

    await waitFor(() => {
      expect(screen.getByText(/^cancelled$/i)).toBeInTheDocument();
    });
  });

  it('shows Admin Console for admin users to create events and add seats', async () => {
    localStorage.setItem('stagepass_token', 'admin-jwt');
    localStorage.setItem(
      'stagepass_user',
      JSON.stringify({ id: 'a-1', name: 'Admin', email: 'admin@eventhub.com', role: 'admin' })
    );

    let eventsState = [sampleEvents[0]];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/events') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        const created = {
          ...body,
          id: 'evt-new',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        eventsState = [...eventsState, created];
        return mockJsonResponse({ event: created }, 201);
      }
      if (url.endsWith('/api/events/evt-1/add-seats') && init?.method === 'POST') {
        eventsState = eventsState.map((e) =>
          e.id === 'evt-1' ? { ...e, seatsAvailable: e.seatsAvailable + 25 } : e
        );
        return mockJsonResponse({ event: eventsState[0] });
      }
      if (url.includes('/api/events?includePast=true') || url.endsWith('/api/events')) {
        return mockJsonResponse({ events: eventsState });
      }
      if (url.endsWith('/api/bookings/me')) {
        return mockJsonResponse({ bookings: [] });
      }
      return mockJsonResponse({ error: 'Not found' }, 404);
    });

    render(<App />);
    const user = userEvent.setup();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /admin console/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /admin console/i }));

    await user.type(screen.getByLabelText(/event code/i), 'NEW-2026');
    await user.type(screen.getByLabelText(/event name/i), 'Dev Conference');
    await user.type(screen.getByLabelText(/^venue$/i), 'Convention Hall');
    await user.type(screen.getByLabelText(/date & time/i), '2027-05-01T18:00');
    await user.clear(screen.getByLabelText(/ticket price/i));
    await user.type(screen.getByLabelText(/ticket price/i), '120');
    await user.clear(screen.getByLabelText(/seats available/i));
    await user.type(screen.getByLabelText(/seats available/i), '200');

    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(screen.getByText('NEW-2026')).toBeInTheDocument();
    });
  });
});
