import { ArrowUpRight, Layers, Trash2 } from 'lucide-react';
import type { BinStatus } from '../types';

interface Props {
  bins: BinStatus[];
  onEmptyBin: (bin: string) => void;
  onSelectBin: (bin: string) => void;
}

const LABELS: Record<string, { name: string; zone: string; bar: string; dot: string }> = {
  A: { name: 'Zone Crate A', zone: 'South-A (Koramangala, Jayanagar, MG Road, Bannerghatta)', bar: 'bg-sky-500', dot: 'bg-sky-500' },
  B: { name: 'Zone Crate B', zone: 'East-B (Marathahalli, Indiranagar, Mahadevapura, Whitefield)', bar: 'bg-emerald-500', dot: 'bg-emerald-500' },
  C: { name: 'Zone Crate C', zone: 'West-C (Rajajinagar, Vijayanagar, Peenya, Nagarabhavi)', bar: 'bg-amber-500', dot: 'bg-amber-500' },
  D: { name: 'Zone Crate D', zone: 'North-D (Hebbal, Mathikere, Yelahanka, Sahakaranagar)', bar: 'bg-indigo-500', dot: 'bg-indigo-500' },
  M: { name: 'Manual Lane M', zone: 'Fragile & Special Handling Lane (No capacity limit)', bar: 'bg-violet-500', dot: 'bg-violet-500' },
  X: { name: 'Exception Crate X', zone: 'Unreadable / Unknown PIN / Mismatch (Auto-stops at 100%)', bar: 'bg-rose-500', dot: 'bg-rose-500' },
};

export function CratesView({ bins, onEmptyBin, onSelectBin }: Props) {
  const ordered = bins.length
    ? bins
    : ['A', 'B', 'C', 'D', 'M', 'X'].map((code) => ({ bin: code, count: 0, capacity: 100 }));

  const totalSorted = ordered.reduce((s, b) => s + (b.count || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Crate Operations &amp; Dispatch</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Proactive warnings trigger at 80% capacity; belt auto-stops at 100% until emptied
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-lg bg-white border border-slate-200/80 px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs">
          <Layers className="h-4 w-4 text-slate-400" />
          <span className="font-mono-num font-semibold text-slate-900">{totalSorted}</span> parcels across {ordered.length} chutes
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ordered.map((b) => {
          const isManual = b.bin === 'M';
          const cap = b.capacity || 100;
          const pct = isManual ? 0 : Math.min(100, Math.round((b.count / cap) * 100));
          const info = LABELS[b.bin] || { name: `Crate ${b.bin}`, zone: '', bar: 'bg-slate-600', dot: 'bg-slate-600' };
          const nearFull = !isManual && pct >= 80 && pct < 100;
          const isFull = !isManual && pct >= 100;

          return (
            <div
              key={b.bin}
              className={`rounded-xl bg-white border p-5 shadow-2xs space-y-4 transition ${
                isFull ? 'border-rose-300 ring-2 ring-rose-100' : nearFull ? 'border-amber-300 ring-2 ring-amber-100' : 'border-slate-200/80'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <span className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${info.dot}`} />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{info.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{info.zone}</p>
                  </div>
                </div>
                <span className="font-mono-num text-sm font-semibold text-slate-900 shrink-0">
                  {isManual ? `${b.count} handled` : `${b.count} / ${cap}`}
                </span>
              </div>

              {!isManual ? (
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isFull ? 'bg-rose-500' : nearFull ? 'bg-amber-500' : info.bar
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              ) : (
                <div className="h-2.5 w-full rounded-full bg-violet-50 border border-violet-100" />
              )}

              <div className="flex items-center justify-between pt-1">
                <span
                  className={`text-xs font-medium ${
                    isManual
                      ? 'text-violet-700'
                      : isFull
                        ? 'text-rose-600 font-semibold'
                        : nearFull
                          ? 'text-amber-600 font-semibold'
                          : 'text-slate-500'
                  }`}
                >
                  {isManual
                    ? 'Open Fragile Lane — Unlimited'
                    : isFull
                      ? 'Full — Belt paused until emptied'
                      : nearFull
                        ? `Almost full (${pct}%) — Prepare swap`
                        : `${pct}% capacity`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onSelectBin(b.bin)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-3 py-1.5 text-xs font-medium transition"
                  >
                    View Parcels <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                  {!isManual && (
                    <button
                      onClick={() => onEmptyBin(b.bin)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-1.5 text-xs font-medium transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Empty
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
