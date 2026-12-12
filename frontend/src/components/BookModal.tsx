import { useState, type FormEvent } from 'react';
import { Calendar, MapPin, Ticket, X } from 'lucide-react';
import type { EventItem } from '../types/index.ts';

interface BookModalProps {
  event: EventItem;
  onClose: () => void;
  onConfirm: (eventId: string, tickets: number) => Promise<void>;
}

export function BookModal({ event, onClose, onConfirm }: BookModalProps) {
  const [tickets, setTickets] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalPrice = (tickets > 0 ? tickets : 0) * event.ticketPrice;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!Number.isInteger(tickets) || tickets < 1 || tickets > event.seatsAvailable) {
      setError(`Please select between 1 and ${event.seatsAvailable} tickets.`);
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm(event.id, tickets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed.');
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <span className="text-xs font-mono text-indigo-400">{event.eventCode}</span>
            <h3 id="book-modal-title" className="text-lg font-semibold text-white">
              {event.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 text-xs text-slate-300 mb-5">
          <div className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-indigo-400" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-indigo-400" />
            <span>{new Date(event.dateTime).toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-2">
            <Ticket className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              ${event.ticketPrice.toFixed(2)} per ticket · {event.seatsAvailable} seats available
            </span>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="ticket-quantity"
              className="block text-sm font-medium text-slate-300 mb-1.5"
            >
              Number of Tickets
            </label>
            <input
              id="ticket-quantity"
              type="number"
              min={1}
              max={event.seatsAvailable}
              step={1}
              required
              value={tickets}
              onChange={(e) => setTickets(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3">
            <span className="text-sm font-medium text-indigo-200">Total Price</span>
            <span className="text-lg font-bold text-white">${totalPrice.toFixed(2)}</span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2 text-sm font-semibold text-white hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 transition"
            >
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
