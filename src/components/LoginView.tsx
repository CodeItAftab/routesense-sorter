import { useState } from 'react';
import { ArrowRight, Box, Loader2, ShieldCheck } from 'lucide-react';
import { signIn } from '../auth';
import type { AuthSession } from '../types';

interface Props {
  onLogin: (session: AuthSession) => void;
}

export function LoginView({ onLogin }: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (u: string, p: string) => {
    setBusy(true);
    setErr(null);
    try {
      const s = await signIn(u, p);
      onLogin(s);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-slate-900 px-7 py-6 text-white flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold">
            <Box className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">RouteSense v3</h1>
            <p className="text-xs text-slate-400">Automated Parcel Vision & Sortation Control</p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(username, password);
          }}
          className="p-7 space-y-4"
        >
          {err && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
              {err}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Username</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="operator1 or manager1"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              required
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white py-2.5 text-sm font-medium flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            {busy ? 'Authenticating...' : 'Sign in'}
          </button>

          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 mb-2">
              <ShieldCheck className="h-3.5 w-3.5" /> Quick Demo Access
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => submit('operator1', 'Operator@123')}
                className="rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 px-3 py-2 text-left transition"
              >
                <div className="text-xs font-semibold text-slate-800">operator1</div>
                <div className="text-[11px] text-slate-500">Crate & Exception Ops</div>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => submit('manager1', 'Manager@123')}
                className="rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 px-3 py-2 text-left transition"
              >
                <div className="text-xs font-semibold text-slate-800">manager1</div>
                <div className="text-[11px] text-slate-500">Twin, Reports & Rules</div>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
