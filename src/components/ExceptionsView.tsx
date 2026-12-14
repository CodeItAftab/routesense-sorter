import { useState } from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import type { ParcelRecord } from '../types';

interface Props {
  exceptions: ParcelRecord[];
  onResolve: (eventId: string, pin: string, bin: string) => Promise<void>;
}

export function ExceptionsView({ exceptions, onResolve }: Props) {
  const [pins, setPins] = useState<Record<string, string>>({});
  const [bins, setBins] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const submit = async (p: ParcelRecord) => {
    const pin = (pins[p.event_id] ?? p.pin ?? '560101').trim();
    const bin = bins[p.event_id] ?? 'A';
    setBusyId(p.event_id);
    try {
      await onResolve(p.event_id, pin, bin);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Exception Review Queue</h1>
        <p className="text-xs text-slate-500">Visually inspect the parcel label photo and assign the correct crate in one click</p>
      </div>

      {exceptions.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center">
          <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
          <div className="text-sm font-semibold text-slate-900">All clear — no open exceptions</div>
          <div className="text-xs text-slate-500 mt-1">Every parcel in this shift has been sorted or resolved.</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {exceptions.map((p) => (
            <div key={p.event_id} className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row gap-4">
              <div className="w-full sm:w-44 aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                {p.image_url ? (
                  <img src={p.image_url} alt="Exception label" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-[11px] text-slate-400">No photo</span>
                )}
              </div>

              <div className="flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 text-rose-700 px-2.5 py-0.5 text-[11px] font-semibold">
                      <AlertTriangle className="h-3 w-3" /> {p.reason_code || 'EXCEPTION'}
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-500">{p.awb || 'AWB missing'}</span>
                  </div>
                  <div className="text-xs text-slate-600 mt-2">{p.matched_rule || 'Manual PIN / crate confirmation needed'}</div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <input
                    value={pins[p.event_id] ?? p.pin ?? ''}
                    onChange={(e) => setPins({ ...pins, [p.event_id]: e.target.value })}
                    placeholder="6-digit PIN"
                    maxLength={6}
                    className="w-28 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-mono-num"
                  />
                  <select
                    value={bins[p.event_id] ?? 'A'}
                    onChange={(e) => setBins({ ...bins, [p.event_id]: e.target.value })}
                    className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
                  >
                    <option value="A">Crate A (South)</option>
                    <option value="B">Crate B (East)</option>
                    <option value="C">Crate C (West)</option>
                    <option value="D">Crate D (North)</option>
                    <option value="M">Manual M</option>
                  </select>
                  <button
                    disabled={busyId === p.event_id}
                    onClick={() => submit(p)}
                    className="ml-auto rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-1.5 text-xs font-medium disabled:opacity-50"
                  >
                    {busyId === p.event_id ? 'Saving...' : 'Resolve'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
