import { useState } from 'react';
import { Download, Eye, Search } from 'lucide-react';
import { api } from '../api';
import type { ParcelRecord, UserRole } from '../types';

interface Props {
  parcels: ParcelRecord[];
  role: UserRole;
  token: string;
  stationId: string;
  binFilter: string;
  onBinFilterChange: (bin: string) => void;
  onInspect: (parcel: ParcelRecord) => void;
}

const BIN_BADGE: Record<string, string> = {
  A: 'bg-sky-50 text-sky-700 border-sky-200',
  B: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  C: 'bg-amber-50 text-amber-700 border-amber-200',
  D: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  M: 'bg-violet-50 text-violet-700 border-violet-200',
  X: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function ParcelsView({ parcels, role, token, stationId, binFilter, onBinFilterChange, onInspect }: Props) {
  const [q, setQ] = useState('');

  const filtered = parcels.filter((p) => {
    if (binFilter && p.decided_bin !== binFilter) return false;
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return (
      String(p.awb || '').toLowerCase().includes(s) ||
      String(p.pin || '').toLowerCase().includes(s) ||
      String(p.product_name || '').toLowerCase().includes(s) ||
      String(p.reason_code || '').toLowerCase().includes(s)
    );
  });

  const downloadCsv = async () => {
    const res = await fetch(api.exportCsvUrl(stationId), {
      headers: { Authorization: `Bearer ${token}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `routesense-v3-${stationId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Parcel Ledger</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Search {parcels.length} processed shipments and inspect captured label photos
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search AWB, PIN, product..."
              className="rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <select
            value={binFilter}
            onChange={(e) => onBinFilterChange(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
          >
            <option value="">All Crates</option>
            <option value="A">Zone Crate A</option>
            <option value="B">Zone Crate B</option>
            <option value="C">Zone Crate C</option>
            <option value="D">Zone Crate D</option>
            <option value="M">Manual Lane M</option>
            <option value="X">Exception Crate X</option>
          </select>
          {role === 'manager' && (
            <button
              onClick={downloadCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 text-white px-3.5 py-2 text-xs font-medium hover:bg-slate-800 transition"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl bg-white border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 border-b border-slate-200/80 text-slate-500">
              <tr>
                <th className="py-3 pl-5 pr-3 font-medium">Label</th>
                <th className="py-3 px-3 font-medium">AWB Number</th>
                <th className="py-3 px-3 font-medium">Product</th>
                <th className="py-3 px-3 font-medium">PIN / Zone</th>
                <th className="py-3 px-3 font-medium">Vision</th>
                <th className="py-3 px-3 font-medium">Crate</th>
                <th className="py-3 px-3 font-medium">Speed</th>
                <th className="py-3 pl-3 pr-5 font-medium text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.event_id} className="hover:bg-slate-50/80 transition">
                  <td className="py-2.5 pl-5 pr-3">
                    {p.image_url ? (
                      <img src={p.image_url} alt="Label" className="h-9 w-12 object-cover rounded-md border border-slate-200" />
                    ) : (
                      <div className="h-9 w-12 rounded-md bg-slate-100 border border-slate-200" />
                    )}
                  </td>
                  <td className="py-2.5 px-3 font-mono-num font-semibold text-slate-900">{p.awb || '—'}</td>
                  <td className="py-2.5 px-3 text-slate-700 truncate max-w-[180px]">{p.product_name || p.reason_code || '—'}</td>
                  <td className="py-2.5 px-3 font-mono-num text-slate-700">
                    {p.pin || '—'} {p.zone ? <span className="text-slate-400">• {p.zone}</span> : ''}
                  </td>
                  <td className="py-2.5 px-3 uppercase text-[11px] font-medium text-slate-600">
                    {p.vision_method || 'none'} {p.ocr_confidence ? `(${Math.round(p.ocr_confidence * 100)}%)` : ''}
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
                        BIN_BADGE[p.decided_bin || 'X'] || 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      Crate {p.decided_bin || '—'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono-num text-slate-500">{p.decision_ms ? `${p.decision_ms} ms` : '—'}</td>
                  <td className="py-2.5 pl-3 pr-5 text-right">
                    <button
                      onClick={() => onInspect(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-100 transition"
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No matching parcels found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
