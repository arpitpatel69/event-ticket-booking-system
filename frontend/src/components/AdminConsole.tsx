import { useState, type FormEvent } from 'react';
import { Pencil, PlusCircle, Trash2, Users } from 'lucide-react';
import type { EventFormPayload, EventItem } from '../types/index.ts';

interface AdminConsoleProps {
  events: EventItem[];
  onCreateEvent: (payload: EventFormPayload) => Promise<void>;
  onUpdateEvent: (eventId: string, payload: Partial<EventFormPayload>) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
  onAddSeats: (eventId: string, seats: number) => Promise<void>;
}

const EMPTY_FORM = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: '',
  ticketPrice: '50',
  seatsAvailable: '100',
  description: ''
};

function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AdminConsole({
  events,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
  onAddSeats
}: AdminConsoleProps) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload: EventFormPayload = {
        eventCode: form.eventCode.trim(),
        name: form.name.trim(),
        venue: form.venue.trim(),
        category: form.category,
        dateTime: new Date(form.dateTime).toISOString(),
        ticketPrice: Number(form.ticketPrice),
        seatsAvailable: Number(form.seatsAvailable),
        description: form.description.trim()
      };

      if (editingId) {
        await onUpdateEvent(editingId, payload);
        setEditingId(null);
      } else {
        await onCreateEvent(payload);
      }
      setForm(EMPTY_FORM);
    } finally {
      setSubmitting(false);
    }
  }

  function startEditing(event: EventItem) {
    setEditingId(event.id);
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: toDatetimeLocalValue(event.dateTime),
      ticketPrice: String(event.ticketPrice),
      seatsAvailable: String(event.seatsAvailable),
      description: event.description || ''
    });
  }

  async function handleAddSeatsSubmit(eventId: string) {
    const raw = seatInputs[eventId] ?? '25';
    const seats = Number(raw);
    if (!Number.isInteger(seats) || seats < 1) return;
    await onAddSeats(eventId, seats);
    setSeatInputs((prev) => ({ ...prev, [eventId]: '' }));
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Admin Console</h1>
        <p className="mt-1 text-sm text-slate-400">
          Create new events, update details, manage seat inventory, or remove events.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
        <h2 className="text-lg font-semibold text-white mb-4">
          {editingId ? 'Update Event' : 'Create New Event'}
        </h2>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label htmlFor="admin-code" className="block text-xs font-medium text-slate-300 mb-1">
              Event Code
            </label>
            <input
              id="admin-code"
              type="text"
              required
              value={form.eventCode}
              onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
              placeholder="CON-2026-01"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-name" className="block text-xs font-medium text-slate-300 mb-1">
              Event Name
            </label>
            <input
              id="admin-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Indie Rock Night"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-venue" className="block text-xs font-medium text-slate-300 mb-1">
              Venue
            </label>
            <input
              id="admin-venue"
              type="text"
              required
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              placeholder="Madison Square Theater"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-category" className="block text-xs font-medium text-slate-300 mb-1">
              Category
            </label>
            <select
              id="admin-category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label htmlFor="admin-datetime" className="block text-xs font-medium text-slate-300 mb-1">
              Date & Time
            </label>
            <input
              id="admin-datetime"
              type="datetime-local"
              required
              value={form.dateTime}
              onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="admin-price" className="block text-xs font-medium text-slate-300 mb-1">
                Ticket Price ($)
              </label>
              <input
                id="admin-price"
                type="number"
                min="0"
                step="0.01"
                required
                value={form.ticketPrice}
                onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-seats" className="block text-xs font-medium text-slate-300 mb-1">
                Seats Available
              </label>
              <input
                id="admin-seats"
                type="number"
                min="0"
                step="1"
                required
                value={form.seatsAvailable}
                onChange={(e) => setForm({ ...form, seatsAvailable: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label
              htmlFor="admin-description"
              className="block text-xs font-medium text-slate-300 mb-1"
            >
              Description
            </label>
            <input
              id="admin-description"
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional short event summary..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 transition"
            >
              <PlusCircle className="w-4 h-4" />
              {editingId ? 'Save Changes' : 'Create Event'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_FORM);
                }}
                className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 transition"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800">
          <h2 className="text-base font-semibold text-white">Event Inventory ({events.length})</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-950/70 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3">Add Seats</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {events.map((evt) => (
                <tr key={evt.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-mono text-xs text-indigo-300">{evt.eventCode}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-white">{evt.name}</div>
                    <div className="text-xs text-slate-400">{evt.venue}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-300">
                    {new Date(evt.dateTime).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-slate-200">${evt.ticketPrice.toFixed(2)}</td>
                  <td className="px-4 py-3 font-semibold text-emerald-300">{evt.seatsAvailable}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        aria-label={`Seats to add for ${evt.eventCode}`}
                        value={seatInputs[evt.id] ?? '25'}
                        onChange={(e) =>
                          setSeatInputs((prev) => ({ ...prev, [evt.id]: e.target.value }))
                        }
                        className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSeatsSubmit(evt.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/20 border border-emerald-500/30 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-600/30"
                      >
                        <Users className="w-3 h-3" />
                        +Add
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditing(evt)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEvent(evt.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/20"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
