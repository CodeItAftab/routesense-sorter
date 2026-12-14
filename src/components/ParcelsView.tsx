import { useState } from 'react';
import { Download, Eye, Search } from 'lucide-react';
import { api } from '../api';
import type { ParcelRecord, UserRole } from '../types';

interface Props {
  parcels: ParcelRecord[];
  role: UserRole;
  token: string;
  stationId: string;
  onInspect: (parcel: ParcelRecord) => void;
}

export function ParcelsView({ parcels, role, token, stationId, onInspect }: Props) {
  const [q, setQ] = useState('');
  const [binFilter, setBinFilter] = useState('');

  const filtered = parcels.filter((p) => {
    if (binFilter && p.decided_bin !== binFilter) return false;
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return (
      String(p.awb || '').toLowerCase().includes(s) ||
      String(p.pin || '').toLowerCase().includes(s) ||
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
    a.download = `routesense-v2-${stationId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Parcels</h1>
          <p className="text-xs text-slate-500">Search sorted parcels and inspect captured label photos</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search AWB, PIN, reason..."
              className="rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <select
            value={binFilter}
            onChange={(e) => setBinFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="">All Crates</option>
            <option value="A">Crate A</option>
            <option value="B">Crate B</option>
            <option value="M">Manual M</option>
            <option value="X">Exception X</option>
          </select>
          {role === 'manager' && (
            <button
              onClick={downloadCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 text-white px-3.5 py-2 text-xs font-medium hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">Label</th>
                <th className="py-3 px-4">AWB</th>
                <th className="py-3 px-4">PIN</th>
                <th className="py-3 px-4">Vision</th>
                <th className="py-3 px-4">Crate</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Latency</th>
                <th className="py-3 px-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.event_id} className="hover:bg-slate-50/80 transition">
                  <td className="py-2.5 px-4">
                    {p.image_url ? (
                      <img src={p.image_url} alt="Label" className="h-9 w-12 object-cover rounded-md border border-slate-200" />
                    ) : (
                      <div className="h-9 w-12 rounded-md bg-slate-100 border border-slate-200" />
                    )}
                  </td>
                  <td className="py-2.5 px-4 font-mono-num font-semibold text-slate-900">{p.awb || '—'}</td>
                  <td className="py-2.5 px-4 font-mono-num text-slate-700">{p.pin || '—'}</td>
                  <td className="py-2.5 px-4 uppercase text-slate-600">
                    {p.vision_method || 'none'} {p.ocr_confidence ? `(${Math.round(p.ocr_confidence * 100)}%)` : ''}
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full font-semibold ${
                        p.decided_bin === 'X'
                          ? 'bg-rose-50 text-rose-700'
                          : p.decided_bin === 'M'
                            ? 'bg-violet-50 text-violet-700'
                            : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      Crate {p.decided_bin || '—'}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">{p.reason_code || 'Processing'}</td>
                  <td className="py-2.5 px-4 font-mono-num text-slate-500">{p.decision_ms ? `${p.decision_ms} ms` : '—'}</td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      onClick={() => onInspect(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-100"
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
