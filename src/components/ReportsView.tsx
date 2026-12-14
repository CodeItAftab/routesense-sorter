import type { ParcelRecord } from '../types';

interface Props {
  parcels: ParcelRecord[];
}

export function ReportsView({ parcels }: Props) {
  const total = parcels.length || 1;
  const qr = parcels.filter((p) => p.vision_method === 'qr').length;
  const ocr = parcels.filter((p) => p.vision_method === 'ocr').length;
  const none = Math.max(0, parcels.length - qr - ocr);

  const crateCounts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, M: 0, X: 0 };
  const reasonCounts: Record<string, number> = {};
  let mlRecovered = 0;
  let totalValue = 0;
  for (const p of parcels) {
    const b = p.decided_bin || 'X';
    crateCounts[b] = (crateCounts[b] || 0) + 1;
    const r = p.reason_code || 'OK';
    reasonCounts[r] = (reasonCounts[r] || 0) + 1;
    if (p.ml_recovered) mlRecovered += 1;
    totalValue += Number(p.order_value || 0);
  }

  // SVG Donut Math
  const r = 44;
  const circ = 2 * Math.PI * r;
  const qrLen = (qr / total) * circ;
  const ocrLen = (ocr / total) * circ;
  const noneLen = (none / total) * circ;

  // Latency Trend Points (last 25 parcels)
  const latSeries = parcels
    .slice(0, 25)
    .reverse()
    .map((p) => Number(p.decision_ms || 0))
    .filter((v) => v > 0);
  const maxLat = Math.max(1200, ...latSeries, 1);
  const latPoints = latSeries
    .map((v, i) => {
      const x = latSeries.length > 1 ? (i / (latSeries.length - 1)) * 320 : 160;
      const y = 90 - (v / maxLat) * 75;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const topReasons = Object.entries(reasonCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Graphical Analytics &amp; Shift Reports</h1>
          <p className="text-xs text-slate-500">
            {parcels.length} parcels • ₹{totalValue.toLocaleString()} total order value • {mlRecovered} ML auto-recovered
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="rounded-xl bg-slate-900 text-white px-3.5 py-2 text-xs font-medium hover:bg-slate-800"
        >
          Print / Save PDF Report
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Vision Method SVG Donut */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5 flex items-center gap-5">
          <svg viewBox="0 0 120 120" className="w-28 h-28 shrink-0 -rotate-90">
            <circle cx="60" cy="60" r={r} fill="none" stroke="#f1f5f9" strokeWidth="14" />
            <circle cx="60" cy="60" r={r} fill="none" stroke="#10b981" strokeWidth="14" strokeDasharray={`${qrLen} ${circ}`} />
            <circle
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke="#0ea5e9"
              strokeWidth="14"
              strokeDasharray={`${ocrLen} ${circ}`}
              strokeDashoffset={-qrLen}
            />
            <circle
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke="#f43f5e"
              strokeWidth="14"
              strokeDasharray={`${noneLen} ${circ}`}
              strokeDashoffset={-(qrLen + ocrLen)}
            />
          </svg>
          <div className="space-y-2 text-xs">
            <h3 className="text-sm font-semibold text-slate-900">Vision Pipeline</h3>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> QR / Barcode: <b className="font-mono-num">{qr}</b>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> Free RapidOCR: <b className="font-mono-num">{ocr}</b>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Failed / None: <b className="font-mono-num">{none}</b>
            </div>
          </div>
        </div>

        {/* Decision Latency Trend SVG */}
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-slate-900">Cloud Decision Latency Trend (Last {latSeries.length} Parcels)</h3>
            <span className="font-mono-num text-xs text-slate-500">Peak: {Math.max(0, ...latSeries)} ms</span>
          </div>
          {latSeries.length > 1 ? (
            <svg viewBox="0 0 320 100" className="w-full h-28">
              <line x1="0" y1="90" x2="320" y2="90" stroke="#e2e8f0" strokeWidth="1" />
              <polyline fill="none" stroke="#0f172a" strokeWidth="2.5" points={latPoints} />
            </svg>
          ) : (
            <div className="h-28 flex items-center justify-center text-xs text-slate-400">Waiting for more parcels to plot trend...</div>
          )}
        </div>
      </div>

      {/* Crate Distribution Bars */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900">Crate Distribution</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { label: 'Zone Crate A (South-A)', val: crateCounts.A || 0, color: 'bg-sky-500' },
            { label: 'Zone Crate B (East-B)', val: crateCounts.B || 0, color: 'bg-emerald-500' },
            { label: 'Zone Crate C (West-C)', val: crateCounts.C || 0, color: 'bg-amber-500' },
            { label: 'Zone Crate D (North-D)', val: crateCounts.D || 0, color: 'bg-indigo-500' },
            { label: 'Manual Lane M (Fragile)', val: crateCounts.M || 0, color: 'bg-violet-500' },
            { label: 'Exception Crate X', val: crateCounts.X || 0, color: 'bg-rose-500' },
          ].map((c) => {
            const pct = Math.round((c.val / total) * 100);
            return (
              <div key={c.label} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700">{c.label}</span>
                  <span className="font-mono-num text-slate-500">
                    {c.val} ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div className={`h-full rounded-full ${c.color}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Routing Reasons */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Routing Outcomes Summary</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {topReasons.map(([reason, cnt]) => (
            <div key={reason} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] font-medium text-slate-500 truncate">{reason}</div>
              <div className="font-mono-num text-lg font-bold text-slate-900 mt-1">{cnt}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
