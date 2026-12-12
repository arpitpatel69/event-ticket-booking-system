import { useState, type FormEvent } from 'react';
import { Ticket, Sparkles, ShieldCheck, UserCheck } from 'lucide-react';
import { api, ApiError } from '../api/client.ts';
import type { User } from '../types/index.ts';

interface AuthScreenProps {
  onAuthenticated: (token: string, user: User) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register(name, email, password, adminCode.trim() || undefined);
      onAuthenticated(response.token, response.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to complete authentication.');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoCredentials(demoEmail: string, demoPassword: string) {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950 via-slate-950 to-slate-950 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-5 gap-8 items-center">
        <div className="lg:col-span-2 space-y-5 text-left">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/10 border border-indigo-400/20 px-3.5 py-1.5 text-xs font-medium text-indigo-300">
            <Sparkles className="w-3.5 h-3.5" />
            Live Event Ticketing Platform
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/25">
              <Ticket className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white">StagePass</h1>
          </div>
          <p className="text-slate-300 text-sm leading-relaxed">
            Discover concerts, tech conferences, championship sports, and modern theatre. Book
            instant seats with real-time availability and effortless cancellation.
          </p>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Quick Demo Access
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => fillDemoCredentials('user@eventhub.com', 'User@123')}
                className="flex items-center justify-between rounded-lg border border-slate-700/80 bg-slate-800/60 px-3 py-2 text-xs text-slate-200 hover:border-indigo-500/60 hover:bg-slate-800 transition"
              >
                <span className="flex items-center gap-2 font-medium">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Demo Member
                </span>
                <span className="text-slate-400">user@eventhub.com</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemoCredentials('admin@eventhub.com', 'Admin@123')}
                className="flex items-center justify-between rounded-lg border border-slate-700/80 bg-slate-800/60 px-3 py-2 text-xs text-slate-200 hover:border-violet-500/60 hover:bg-slate-800 transition"
              >
                <span className="flex items-center gap-2 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-violet-400" />
                  Demo Admin
                </span>
                <span className="text-slate-400">admin@eventhub.com</span>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 shadow-2xl shadow-black/50 backdrop-blur">
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="flex rounded-xl bg-slate-950/80 p-1 mb-6 border border-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
                mode === 'login'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
                mode === 'register'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="text-xl font-semibold text-white mb-1">
            {mode === 'login' ? 'Sign In to Your Account' : 'Create Your StagePass Account'}
          </h2>
          <p className="text-sm text-slate-400 mb-6">
            {mode === 'login'
              ? 'Enter your credentials to browse events and manage bookings.'
              : 'Join StagePass to reserve seats for upcoming live events.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-sm font-medium text-slate-300 mb-1.5">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-slate-300 mb-1.5">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium text-slate-300 mb-1.5"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-admin-code"
                  className="block text-xs font-medium text-slate-400 mb-1.5"
                >
                  Admin Invite Code (optional)
                </label>
                <input
                  id="auth-admin-code"
                  type="text"
                  value={adminCode}
                  onChange={(e) => setAdminCode(e.target.value)}
                  placeholder="Leave blank for standard user account"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/60 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 transition"
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
