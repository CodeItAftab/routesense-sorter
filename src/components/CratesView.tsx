import { Trash2 } from 'lucide-react';
import type { BinStatus } from '../types';

interface Props {
  bins: BinStatus[];
  onEmptyBin: (bin: string) => void;
}

const LABELS: Record<string, { name: string; zone: string }> = {
  A: { name: 'Zone Crate A', zone: 'South-A (Koramangala, HSR, Jayanagar, BTM)' },
  B: { name: 'Zone Crate B', zone: 'East-B (Bellandur, Marathahalli, Indiranagar, Whitefield)' },
  C: { name: 'Zone Crate C', zone: 'West-C (Rajajinagar, Malleshwaram, Vijayanagar, RR Nagar)' },
  D: { name: 'Zone Crate D', zone: 'North-D (Hebbal, Yelahanka, Kalyan Nagar, Sahakara Nagar)' },
  M: { name: 'Manual Lane M', zone: 'Fragile & Special Handling Lane (No capacity limit)' },
  X: { name: 'Exception Crate X', zone: 'Unreadable / Unknown PIN / Mismatch / Faults (Auto-stops at 100%)' },
};

export function CratesView({ bins, onEmptyBin }: Props) {
  const ordered = bins.length
    ? bins
    : ['A', 'B', 'C', 'D', 'M', 'X'].map((code) => ({ bin: code, count: 0, capacity: 25 }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Crate Operations &amp; Dispatch</h1>
        <p className="text-xs text-slate-500">Monitor crate fill levels (proactive alert at 80%, auto-stop at 100%) — Manual Lane M is unlimited</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ordered.map((b) => {
          const isManual = b.bin === 'M';
          const cap = b.capacity || 25;
          const pct = isManual ? 0 : Math.min(100, Math.round((b.count / cap) * 100));
          const info = LABELS[b.bin] || { name: `Crate ${b.bin}`, zone: '' };
          return (
            <div key={b.bin} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{info.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{info.zone}</p>
                </div>
                <span className="font-mono-num text-sm font-bold text-slate-900">
                  {isManual ? `${b.count} handled` : `${b.count}/${cap}`}
                </span>
              </div>

              {!isManual && (
                <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-500">
                  {isManual
                    ? 'Open Fragile Lane — No capacity limit'
                    : pct >= 100
                      ? 'Full — Belt paused until emptied'
                      : pct >= 80
                        ? 'Almost full (≥80%) — Prepare empty crate'
                        : `${pct}% full`}
                </span>
                <button
                  onClick={() => onEmptyBin(b.bin)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-1.5 text-xs font-medium transition"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Empty Crate
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
