import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from './api/client.ts';
import { AdminConsole } from './components/AdminConsole.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { BookModal } from './components/BookModal.tsx';
import { EventsDashboard } from './components/EventsDashboard.tsx';
import { MyBookingsPage } from './components/MyBookingsPage.tsx';
import { Navbar, type ActiveTab } from './components/Navbar.tsx';
import type {
  BookingItem,
  EventFormPayload,
  EventItem,
  EventSearchFilters,
  User
} from './types/index.ts';

const TOKEN_KEY = 'stagepass_token';
const USER_KEY = 'stagepass_user';

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<User | null>(() => readStoredUser());
  const [activeTab, setActiveTab] = useState<ActiveTab>('events');

  const [events, setEvents] = useState<EventItem[]>([]);
  const [adminEvents, setAdminEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [bookingTarget, setBookingTarget] = useState<EventItem | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setBanner({ type, message });
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setEvents([]);
    setAdminEvents([]);
    setBookings([]);
    setActiveTab('events');
  }, []);

  const loadData = useCallback(async () => {
    if (!token || !user) return;
    setLoadingEvents(true);
    setLoadingBookings(true);
    try {
      const [eventsRes, bookingsRes] = await Promise.all([
        api.getUpcomingEvents(token, false),
        api.getMyBookings(token)
      ]);
      setEvents(eventsRes.events);
      setBookings(bookingsRes.bookings);

      if (user.role === 'admin') {
        const allRes = await api.getUpcomingEvents(token, true);
        setAdminEvents(allRes.events);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleLogout();
      } else {
        showToast('error', err instanceof Error ? err.message : 'Failed to load data.');
      }
    } finally {
      setLoadingEvents(false);
      setLoadingBookings(false);
    }
  }, [token, user, handleLogout, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function handleAuthenticated(nextToken: string, nextUser: User) {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
    setBanner(null);
  }

  async function handleSearch(filters: EventSearchFilters) {
    if (!token) return;
    setLoadingEvents(true);
    try {
      const res = await api.searchEvents(token, filters);
      setEvents(res.events);
      setBanner(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setLoadingEvents(false);
    }
  }

  async function handleResetSearch() {
    if (!token) return;
    setLoadingEvents(true);
    try {
      const res = await api.getUpcomingEvents(token, false);
      setEvents(res.events);
    } finally {
      setLoadingEvents(false);
    }
  }

  async function handleConfirmBooking(eventId: string, tickets: number) {
    if (!token) return;
    await api.bookTickets(token, eventId, tickets);
    setBookingTarget(null);
    showToast('success', `Successfully booked ${tickets} ticket(s)!`);
    await loadData();
  }

  async function handleCancelBooking(bookingId: string) {
    if (!token) return;
    try {
      await api.cancelBooking(token, bookingId);
      showToast('success', 'Booking cancelled and seats returned.');
      await loadData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to cancel booking.');
    }
  }

  async function handleCreateEvent(payload: EventFormPayload) {
    if (!token) return;
    try {
      await api.createEvent(token, payload);
      showToast('success', `Event "${payload.name}" created!`);
      await loadData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to create event.');
    }
  }

  async function handleUpdateEvent(eventId: string, payload: Partial<EventFormPayload>) {
    if (!token) return;
    try {
      await api.updateEvent(token, eventId, payload);
      showToast('success', 'Event updated successfully.');
      await loadData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update event.');
    }
  }

  async function handleDeleteEvent(eventId: string) {
    if (!token) return;
    try {
      await api.deleteEvent(token, eventId);
      showToast('success', 'Event deleted.');
      await loadData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to delete event.');
    }
  }

  async function handleAddSeats(eventId: string, seats: number) {
    if (!token) return;
    try {
      await api.addSeats(token, eventId, seats);
      showToast('success', `Added ${seats} seats to event.`);
      await loadData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to add seats.');
    }
  }

  if (!token || !user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar
        user={user}
        activeTab={activeTab}
        bookingsCount={confirmedCount}
        onSelectTab={setActiveTab}
        onLogout={handleLogout}
      />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {banner && (
          <div
            role="status"
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
              banner.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
            }`}
          >
            <span>{banner.message}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs underline opacity-80 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'events' && (
          <EventsDashboard
            events={events}
            loading={loadingEvents}
            onSearch={handleSearch}
            onResetSearch={handleResetSearch}
            onSelectEventToBook={setBookingTarget}
          />
        )}

        {activeTab === 'bookings' && (
          <MyBookingsPage
            bookings={bookings}
            loading={loadingBookings}
            onCancelBooking={handleCancelBooking}
          />
        )}

        {activeTab === 'admin' && user.role === 'admin' && (
          <AdminConsole
            events={adminEvents}
            onCreateEvent={handleCreateEvent}
            onUpdateEvent={handleUpdateEvent}
            onDeleteEvent={handleDeleteEvent}
            onAddSeats={handleAddSeats}
          />
        )}
      </main>

      {bookingTarget && (
        <BookModal
          event={bookingTarget}
          onClose={() => setBookingTarget(null)}
          onConfirm={handleConfirmBooking}
        />
      )}
    </div>
  );
}
