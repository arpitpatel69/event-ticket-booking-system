import { Calendar, MapPin, TicketCheck, XCircle } from 'lucide-react';
import type { BookingItem } from '../types/index.ts';

interface MyBookingsPageProps {
  bookings: BookingItem[];
  loading: boolean;
  onCancelBooking: (bookingId: string) => Promise<void>;
}

export function MyBookingsPage({
  bookings,
  loading,
  onCancelBooking
}: MyBookingsPageProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">My Bookings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Review your confirmed and cancelled tickets. Upcoming bookings can be cancelled prior to
          the event start time.
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
          <TicketCheck className="mx-auto w-10 h-10 text-slate-500 mb-3" />
          <h3 className="text-base font-semibold text-white">No bookings yet</h3>
          <p className="mt-1 text-sm text-slate-400">
            Explore upcoming events and reserve your first ticket!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const eventStarted = new Date(booking.event.dateTime).getTime() <= Date.now();
            const canCancel = booking.status === 'confirmed' && !eventStarted;

            return (
              <article
                key={booking.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs text-indigo-400">
                      {booking.event.eventCode}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        booking.status === 'confirmed'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-700/40 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {booking.status}
                    </span>
                  </div>

                  <h2 className="text-lg font-semibold text-white">{booking.event.name}</h2>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-indigo-400" />
                      {booking.event.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                      {new Date(booking.event.dateTime).toLocaleString()}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400">
                    Booked on {new Date(booking.bookedAt).toLocaleString()} ·{' '}
                    <span className="text-slate-200 font-medium">
                      {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                    </span>{' '}
                    · Total Paid:{' '}
                    <span className="text-white font-semibold">
                      ${booking.totalPrice.toFixed(2)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {canCancel ? (
                    <button
                      type="button"
                      onClick={() => onCancelBooking(booking.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition"
                    >
                      <XCircle className="w-4 h-4" />
                      Cancel Booking
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500">
                      {booking.status === 'cancelled'
                        ? 'Tickets returned'
                        : 'Event already started'}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
