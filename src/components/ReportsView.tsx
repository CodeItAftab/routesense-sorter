import { Download, FileSpreadsheet, Gauge, PackageCheck, Printer, ShieldAlert } from 'lucide-react';
import type { ParcelRecord } from '../types';

interface Props {
  parcels: ParcelRecord[];
}

export function ReportsView({ parcels }: Props) {
  const count = parcels.length;
  const total = count || 1;
  const qr = parcels.filter((p) => p.vision_method === 'qr').length;
  const ocr = parcels.filter((p) => p.vision_method === 'ocr').length;
  const none = Math.max(0, count - qr - ocr);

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

  const autoSorted = crateCounts.A + crateCounts.B + crateCounts.C + crateCounts.D;
  const manualFragile = crateCounts.M;
  const exceptionCount = crateCounts.X;
  const autoPct = count ? Math.round((autoSorted / total) * 100) : 0;

  // Latency stats
  const latSeries = parcels
    .slice(0, 30)
    .reverse()
    .map((p) => Number(p.decision_ms || 0))
    .filter((v) => v > 0);
  const avgLat = latSeries.length ? Math.round(latSeries.reduce((a, b) => a + b, 0) / latSeries.length) : 0;
  const minLat = latSeries.length ? Math.min(...latSeries) : 0;
  const peakLat = latSeries.length ? Math.max(...latSeries) : 0;
  const maxLatScale = Math.max(1200, peakLat, 1);

  const latPoints = latSeries
    .map((v, i) => {
      const x = latSeries.length > 1 ? (i / (latSeries.length - 1)) * 320 : 160;
      const y = 90 - (v / maxLatScale) * 72;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const areaPoints = latSeries.length > 1 ? `0,90 ${latPoints} 320,90` : '';

  // SVG Donut Math
  const r = 42;
  const circ = 2 * Math.PI * r;
  const qrLen = (qr / total) * circ;
  const ocrLen = (ocr / total) * circ;
  const noneLen = (none / total) * circ;

  const autoLen = (autoSorted / total) * circ;
  const manLen = (manualFragile / total) * circ;
  const excLen = (exceptionCount / total) * circ;

  const topReasons = Object.entries(reasonCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const handleExportCsv = () => {
    const header = ['event_id', 'awb', 'pin', 'zone', 'crate', 'vision_method', 'reason_code', 'product_name', 'order_value', 'decision_ms'];
    const rows = parcels.map((p) =>
      [
        p.event_id,
        p.awb || '',
        p.pin || '',
        p.zone || '',
        p.decided_bin || '',
        p.vision_method || '',
        p.reason_code || 'OK',
        `"${(p.product_name || '').replace(/"/g, '""')}"`,
        p.order_value ?? 0,
        p.decision_ms ?? 0,
      ].join(',')
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'routesense-v3-shift-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Shift Analytics &amp; Operational Reports</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Graphical sortation breakdown, vision performance, latency trends, and parcel-level shift audit log
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 px-3.5 py-2 text-xs font-medium hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 text-white px-3.5 py-2 text-xs font-medium hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" /> Print / Save PDF
          </button>
        </div>
      </div>

      {/* 4 Shift KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-sky-50 flex items-center justify-center shrink-0">
            <PackageCheck className="h-5 w-5 text-sky-600" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Total Processed</div>
            <div className="text-xl font-bold text-slate-900">{count}</div>
            <div className="text-[11px] text-slate-500">{mlRecovered} auto-repaired</div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Auto-Sorted Rate</div>
            <div className="text-xl font-bold text-emerald-700">{autoPct}%</div>
            <div className="text-[11px] text-slate-500">{autoSorted} routed A–D</div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
            <Gauge className="h-5 w-5 text-amber-600" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Avg Decision Speed</div>
            <div className="text-xl font-bold text-slate-900">{avgLat} ms</div>
            <div className="text-[11px] text-slate-500">Min {minLat} • Peak {peakLat} ms</div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-rose-50 flex items-center justify-center shrink-0">
            <ShieldAlert className="h-5 w-5 text-rose-600" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Manual / Exceptions</div>
            <div className="text-xl font-bold text-slate-900">{manualFragile + exceptionCount}</div>
            <div className="text-[11px] text-slate-500">{manualFragile} fragile • {exceptionCount} review</div>
          </div>
        </div>
      </div>

      {/* Graphical Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Sortation Outcome Donut */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5 flex items-center gap-4">
          <svg viewBox="0 0 120 120" className="w-28 h-28 shrink-0 -rotate-90">
            <circle cx="60" cy="60" r={r} fill="none" stroke="#f1f5f9" strokeWidth="14" />
            <circle cx="60" cy="60" r={r} fill="none" stroke="#10b981" strokeWidth="14" strokeDasharray={`${autoLen} ${circ}`} />
            <circle cx="60" cy="60" r={r} fill="none" stroke="#f59e0b" strokeWidth="14" strokeDasharray={`${manLen} ${circ}`} strokeDashoffset={-autoLen} />
            <circle cx="60" cy="60" r={r} fill="none" stroke="#f43f5e" strokeWidth="14" strokeDasharray={`${excLen} ${circ}`} strokeDashoffset={-(autoLen + manLen)} />
          </svg>
          <div className="space-y-1.5 text-xs">
            <h3 className="text-sm font-semibold text-slate-900">Sortation Outcomes</h3>
            <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Auto (A–D): <b>{autoSorted}</b></div>
            <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Fragile (M): <b>{manualFragile}</b></div>
            <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Exception (X): <b>{exceptionCount}</b></div>
          </div>
        </div>

        {/* Vision Method Donut */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5 flex items-center gap-4">
          <svg viewBox="0 0 120 120" className="w-28 h-28 shrink-0 -rotate-90">
            <circle cx="60" cy="60" r={r} fill="none" stroke="#f1f5f9" strokeWidth="14" />
            <circle cx="60" cy="60" r={r} fill="none" stroke="#0ea5e9" strokeWidth="14" strokeDasharray={`${qrLen} ${circ}`} />
            <circle cx="60" cy="60" r={r} fill="none" stroke="#8b5cf6" strokeWidth="14" strokeDasharray={`${ocrLen} ${circ}`} strokeDashoffset={-qrLen} />
            <circle cx="60" cy="60" r={r} fill="none" stroke="#f43f5e" strokeWidth="14" strokeDasharray={`${noneLen} ${circ}`} strokeDashoffset={-(qrLen + ocrLen)} />
          </svg>
          <div className="space-y-1.5 text-xs">
            <h3 className="text-sm font-semibold text-slate-900">Vision Engine Split</h3>
            <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> QR Scan: <b>{qr}</b></div>
            <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-violet-500" /> RapidOCR: <b>{ocr}</b></div>
            <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Unreadable: <b>{none}</b></div>
          </div>
        </div>

        {/* Decision Latency Area Trend */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-slate-900">Cloud Latency Trend</h3>
            <span className="font-mono text-xs text-slate-500">Avg {avgLat} ms</span>
          </div>
          {latSeries.length > 1 ? (
            <svg viewBox="0 0 320 100" className="w-full h-24">
              <defs>
                <linearGradient id="latFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <line x1="0" y1="90" x2="320" y2="90" stroke="#e2e8f0" strokeWidth="1" />
              <polygon fill="url(#latFill)" points={areaPoints} />
              <polyline fill="none" stroke="#0284c7" strokeWidth="2.5" points={latPoints} />
            </svg>
          ) : (
            <div className="h-24 flex items-center justify-center text-xs text-slate-400">Waiting for parcel trend data...</div>
          )}
        </div>
      </div>

      {/* Crate Volume + Root Causes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-3.5">
          <h3 className="text-sm font-semibold text-slate-900">Crate &amp; Zone Load Distribution</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                <div key={c.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{c.label}</span>
                    <span className="font-mono text-slate-500">{c.val} ({pct}%)</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full ${c.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Sorting &amp; Exception Reason Breakdown</h3>
          {topReasons.length === 0 ? (
            <p className="text-xs text-slate-400">No parcels processed yet.</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {topReasons.map(([reason, cnt]) => {
                const pct = Math.round((cnt / total) * 100);
                return (
                  <div key={reason} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-mono text-slate-700">{reason}</span>
                      <span className="font-semibold text-slate-900">{cnt} ({pct}%)</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-slate-700 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Detailed Shift Audit Log */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Recent Shift Audit Log (Latest {Math.min(15, parcels.length)})</h3>
          <span className="text-xs text-slate-500">Total Value: ₹{totalValue.toLocaleString()}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-medium">AWB / Parcel</th>
                <th className="py-2 pr-3 font-medium">PIN</th>
                <th className="py-2 pr-3 font-medium">Zone / Crate</th>
                <th className="py-2 pr-3 font-medium">Product</th>
                <th className="py-2 pr-3 font-medium">Vision</th>
                <th className="py-2 pr-3 font-medium">Value</th>
                <th className="py-2 font-medium text-right">Speed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {parcels.slice(0, 15).map((p) => (
                <tr key={p.event_id} className="hover:bg-slate-50/70">
                  <td className="py-2 pr-3 font-mono text-slate-800">{p.awb || p.event_id}</td>
                  <td className="py-2 pr-3 font-mono">{p.pin || '-'}</td>
                  <td className="py-2 pr-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                      {p.zone || '-'} ({p.decided_bin || 'X'})
                    </span>
                  </td>
                  <td className="py-2 pr-3 truncate max-w-[180px]">{p.product_name || '-'}</td>
                  <td className="py-2 pr-3 uppercase font-mono text-[11px]">{p.vision_method || '-'}</td>
                  <td className="py-2 pr-3 font-medium">₹{Number(p.order_value || 0).toLocaleString()}</td>
                  <td className="py-2 text-right font-mono text-slate-500">{p.decision_ms ?? 0} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
