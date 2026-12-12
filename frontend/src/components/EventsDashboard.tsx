import { useState, type FormEvent } from 'react';
import { Calendar, Filter, MapPin, RotateCcw, Search, Ticket, Users } from 'lucide-react';
import type { EventItem, EventSearchFilters } from '../types/index.ts';

interface EventsDashboardProps {
  events: EventItem[];
  loading: boolean;
  onSearch: (filters: EventSearchFilters) => Promise<void>;
  onResetSearch: () => Promise<void>;
  onSelectEventToBook: (event: EventItem) => void;
}

const CATEGORY_STYLES: Record<string, string> = {
  concert: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
  conference: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  sports: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  theatre: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  other: 'bg-slate-500/15 text-slate-300 border-slate-500/30'
};

export function EventsDashboard({
  events,
  loading,
  onSearch,
  onResetSearch,
  onSelectEventToBook
}: EventsDashboardProps) {
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  async function handleFilterSubmit(e: FormEvent) {
    e.preventDefault();
    await onSearch({
      name: name.trim() || undefined,
      venue: venue.trim() || undefined,
      category: category || undefined,
      minPrice: minPrice || undefined,
      maxPrice: maxPrice || undefined,
      startDate: startDate ? new Date(startDate).toISOString() : undefined,
      endDate: endDate ? new Date(`${endDate}T23:59:59`).toISOString() : undefined
    });
  }

  async function handleReset() {
    setName('');
    setVenue('');
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setStartDate('');
    setEndDate('');
    await onResetSearch();
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-indigo-950/60 via-slate-900 to-slate-900 p-6 sm:p-8">
        <div className="max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Upcoming Live Events
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Browse curated concerts, conferences, sports matchups, and theatre productions. Reserve
            your seats instantaneously.
          </p>
        </div>

        <form
          onSubmit={handleFilterSubmit}
          className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Search event name..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <input
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Filter by venue..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />

          <select
            aria-label="Category filter"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
            <option value="other">Other</option>
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              step="1"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="Min $"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <input
              type="number"
              min="0"
              step="1"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max $"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 shrink-0">From</span>
            <input
              type="date"
              aria-label="Start date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 shrink-0">To</span>
            <input
              type="date"
              aria-label="End date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2 flex items-center gap-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 transition"
            >
              <Filter className="w-4 h-4" />
              Apply Filters
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </form>
      </section>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-64 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
          <Ticket className="mx-auto w-10 h-10 text-slate-500 mb-3" />
          <h3 className="text-base font-semibold text-white">No matching upcoming events</h3>
          <p className="mt-1 text-sm text-slate-400">
            Try clearing your search filters or check back soon for newly announced events.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((event) => {
            const hasStarted = new Date(event.dateTime).getTime() <= Date.now();
            const isSoldOut = event.seatsAvailable <= 0;
            const isBookDisabled = hasStarted || isSoldOut;
            const badgeStyle =
              CATEGORY_STYLES[event.category.toLowerCase()] ?? CATEGORY_STYLES.other;

            return (
              <article
                key={event.id}
                data-testid={`event-card-${event.id}`}
                className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/90 p-5 hover:border-indigo-500/50 hover:shadow-xl hover:shadow-indigo-950/30 transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${badgeStyle}`}
                    >
                      {event.category}
                    </span>
                    <span className="font-mono text-xs text-slate-400">{event.eventCode}</span>
                  </div>

                  <h2 className="text-lg font-semibold text-white group-hover:text-indigo-300 transition">
                    {event.name}
                  </h2>

                  {event.description && (
                    <p className="mt-1.5 text-xs text-slate-400 line-clamp-2">{event.description}</p>
                  )}

                  <div className="mt-4 space-y-2 text-xs text-slate-300">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <span>{event.venue}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <span>{new Date(event.dateTime).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span
                        className={
                          isSoldOut
                            ? 'text-rose-400 font-medium'
                            : event.seatsAvailable <= 10
                              ? 'text-amber-300 font-medium'
                              : 'text-emerald-300'
                        }
                      >
                        {event.seatsAvailable} seats left
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
                  <div>
                    <span className="block text-[11px] uppercase tracking-wider text-slate-500">
                      Price
                    </span>
                    <span className="text-lg font-bold text-white">
                      ${event.ticketPrice.toFixed(2)}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isBookDisabled}
                    onClick={() => onSelectEventToBook(event)}
                    className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                      isBookDisabled
                        ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        : 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:from-indigo-500 hover:to-violet-500 shadow-md shadow-indigo-500/20'
                    }`}
                  >
                    {hasStarted ? 'Event Started' : isSoldOut ? 'Sold Out' : 'Book'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
