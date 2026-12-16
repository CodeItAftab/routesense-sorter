import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Eye,
  Gauge,
  PackageCheck,
  Play,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Square,
  Trash2,
  Wifi,
} from 'lucide-react';
import type { BinStatus, ParcelRecord, SummaryResponse, UserRole } from '../types';
import { DashboardSkeleton } from './Skeleton';

interface Props {
  summary: SummaryResponse | null;
  role: UserRole;
  onCmd: (action: 'start' | 'stop' | 'reset_counts') => void;
  onEmptyBin: (bin: string) => void;
  onInspect: (parcel: ParcelRecord) => void;
  onOpenAlerts: () => void;
  cmdBusy: boolean;
}

const CRATE_META: Record<string, { title: string; subtitle: string; accent: string; dot: string }> = {
  A: { title: 'Zone Crate A', subtitle: 'South-A Dispatch', accent: 'bg-sky-500', dot: 'bg-sky-500' },
  B: { title: 'Zone Crate B', subtitle: 'East-B Dispatch', accent: 'bg-emerald-500', dot: 'bg-emerald-500' },
  C: { title: 'Zone Crate C', subtitle: 'West-C Dispatch', accent: 'bg-amber-500', dot: 'bg-amber-500' },
  D: { title: 'Zone Crate D', subtitle: 'North-D Dispatch', accent: 'bg-indigo-500', dot: 'bg-indigo-500' },
  M: { title: 'Manual Lane M', subtitle: 'Fragile Pickup', accent: 'bg-violet-500', dot: 'bg-violet-500' },
  X: { title: 'Exception Crate X', subtitle: 'Human Review', accent: 'bg-rose-500', dot: 'bg-rose-500' },
};

export function OverviewView({ summary, role, onCmd, onEmptyBin, onInspect, onOpenAlerts, cmdBusy }: Props) {
  if (!summary) return <DashboardSkeleton />;

  const { station, bins, kpis, recent_parcels, open_alerts } = summary;
  const latest = recent_parcels[0];
  const orderedBins: BinStatus[] = bins.length
    ? bins
    : ['A', 'B', 'C', 'D', 'M', 'X'].map((code) => ({ bin: code, count: 0, capacity: 25 }));

  const running = Boolean(station.online && station.belt?.running && !station.estop);
  const speedMps = running ? Number(latest?.belt_speed_mps ?? 0.12) : 0;

  const totalVision = Math.max(kpis.parcels_today, 1);
  const qrPct = Math.round((kpis.qr_count / totalVision) * 100);
  const ocrPct = Math.round((kpis.ocr_count / totalVision) * 100);
  const excPct = Math.max(0, 100 - qrPct - ocrPct);
  const fullAlerts = open_alerts.filter((a) => a.code === 'BIN_FULL');

  return (
    <div className="space-y-5">
      {/* Critical Full-Bin Auto-Stop Banner */}
      {fullAlerts.map((a) => {
        const binCode = a.part.replace('bin_', '').toUpperCase();
        return (
          <div
            key={a.alert_key}
            className="rounded-xl border border-rose-300 bg-rose-50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs"
          >
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 animate-pulse" />
              <div>
                <div className="text-sm font-semibold text-rose-900">
                  Belt Paused — Crate {binCode} Full ({a.message})
                </div>
                <div className="text-xs text-rose-700">Replace/empty Crate {binCode} to clear this alert and resume the belt.</div>
              </div>
            </div>
            <button
              onClick={() => onEmptyBin(binCode)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-semibold transition"
            >
              <Trash2 className="h-3.5 w-3.5" /> Empty Crate {binCode} &amp; Resume Belt
            </button>
          </div>
        );
      })}

      {/* Page Title & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900">Station Operations</h1>
          <p className="text-xs text-slate-500">Live optical label inspection, sortation stream, and dispatch crate capacities</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Compact Hardware Pill Strip */}
          <div className="hidden xl:flex items-center gap-3 rounded-lg bg-white border border-slate-200/80 px-3 py-1.5 text-[11px] text-slate-600 shadow-2xs">
            <span className="inline-flex items-center gap-1 font-mono-num">
              <Gauge className="h-3.5 w-3.5 text-slate-400" /> {speedMps.toFixed(2)} m/s
            </span>
            <span className="text-slate-300">|</span>
            <span className="inline-flex items-center gap-1 font-mono-num">
              <Cpu className="h-3.5 w-3.5 text-slate-400" /> {station.supply_v ? `${Number(station.supply_v).toFixed(1)}V` : '12.0V'}
            </span>
            <span className="text-slate-300">|</span>
            <span className="inline-flex items-center gap-1 font-mono-num">
              <Wifi className="h-3.5 w-3.5 text-slate-400" /> {station.wifi_rssi ?? -60} dBm
            </span>
          </div>

          {role === 'manager' && (
            <div className="flex items-center gap-1.5">
              <button
                disabled={cmdBusy}
                onClick={() => onCmd('start')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-medium shadow-2xs transition disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" /> Start Belt
              </button>
              <button
                disabled={cmdBusy}
                onClick={() => onCmd('stop')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-xs font-medium shadow-2xs transition disabled:opacity-50"
              >
                <Square className="h-3.5 w-3.5" /> Stop Belt
              </button>
              <button
                disabled={cmdBusy}
                onClick={() => onCmd('reset_counts')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-3 py-1.5 text-xs font-medium shadow-2xs transition disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Shift
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4-Column Unified KPI Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Shift Throughput</span>
            <PackageCheck className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-bold text-slate-900">{kpis.parcels_today}</span>
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
              {kpis.sorted_correctly_pct}% auto-sorted
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Open Exceptions</span>
            <AlertTriangle className={`h-4 w-4 ${kpis.open_exceptions > 0 ? 'text-rose-500' : 'text-slate-400'}`} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className={`font-mono-num text-2xl font-bold ${kpis.open_exceptions > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
              {kpis.open_exceptions}
            </span>
            <span className="text-[11px] text-slate-500">{kpis.exception_rate_pct}% exception rate</span>
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Cloud Decision</span>
            <Activity className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-bold text-slate-900">{kpis.mean_decision_ms}</span>
            <span className="text-xs font-medium text-slate-500">ms avg</span>
          </div>
        </div>

        <button
          onClick={onOpenAlerts}
          className={`text-left rounded-xl border p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition ${
            open_alerts.length > 0
              ? open_alerts[0].severity === 'critical'
                ? 'bg-rose-50/80 border-rose-200 hover:bg-rose-50'
                : 'bg-amber-50/80 border-amber-200 hover:bg-amber-50'
              : 'bg-white border-slate-200/80 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">System Health</span>
            <ShieldCheck className={`h-4 w-4 ${open_alerts.length > 0 ? 'text-amber-600' : 'text-emerald-500'}`} />
          </div>
          {open_alerts.length > 0 ? (
            <div className="mt-2">
              <div className="text-sm font-bold text-slate-900 truncate">
                {open_alerts.length} Alert{open_alerts.length > 1 ? 's' : ''} • {open_alerts[0].code}
              </div>
              <div className="text-[11px] text-slate-600 truncate">{open_alerts[0].message}</div>
            </div>
          ) : (
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-lg font-bold text-emerald-700">All Clear</span>
              <span className="text-[11px] text-slate-500">0 active alerts</span>
            </div>
          )}
        </button>
      </div>

      {/* HERO WORKSPACE: Optical Vision Viewport (Left 5) + Live Sortation Table (Right 7) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Optical Vision Viewport */}
        <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <ScanLine className="h-4 w-4 text-sky-600" /> Optical Camera Feed
            </div>
            {latest && (
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-mono font-semibold text-slate-700 uppercase">
                  {latest.vision_method || 'SCAN'}
                </span>
                <button
                  onClick={() => onInspect(latest)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 hover:text-sky-700"
                >
                  <Eye className="h-3.5 w-3.5" /> Inspect
                </button>
              </div>
            )}
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
            {latest ? (
              <>
                <div
                  onClick={() => onInspect(latest)}
                  className="relative cursor-pointer rounded-lg overflow-hidden bg-[#0B1120] border border-slate-800 aspect-[16/10] flex items-center justify-center group"
                >
                  {latest.image_url ? (
                    <img
                      src={latest.image_url}
                      alt="Live parcel frame"
                      className="w-full h-full object-contain p-1.5 group-hover:scale-[1.02] transition"
                    />
                  ) : (
                    <span className="text-xs text-slate-400">Waiting for next camera frame...</span>
                  )}
                  <span className="absolute top-2 left-2 rounded bg-black/60 backdrop-blur-xs px-2 py-0.5 text-[10px] font-mono text-emerald-300 border border-white/10">
                    CAM-01 • LIVE
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">AWB &amp; Carrier</div>
                    <div className="font-mono-num font-semibold text-slate-900 truncate mt-0.5">
                      {latest.awb || latest.event_id}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Destination</div>
                    <div className="font-mono-num font-semibold text-slate-900 truncate mt-0.5">
                      {latest.pin || '—'} {latest.zone ? `• ${latest.zone}` : ''}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Product</div>
                    <div className="font-medium text-slate-800 truncate mt-0.5">{latest.product_name || 'Parcel'}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Routing Verdict</div>
                    <div
                      className={`font-semibold truncate mt-0.5 ${
                        latest.decided_bin === 'X' ? 'text-rose-600' : latest.decided_bin === 'M' ? 'text-violet-700' : 'text-emerald-700'
                      }`}
                    >
                      Crate {latest.decided_bin || '—'} ({latest.reason_code || 'OK'})
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 min-h-60 rounded-lg border border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-400 text-center p-4">
                Start the edge simulator (<code className="mx-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">python run.py</code>) to stream live label frames
              </div>
            )}
          </div>
        </div>

        {/* Live Sortation Decisions Table + Vision Split */}
        <div className="lg:col-span-7 rounded-xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">Live Sortation Stream</h3>
              <p className="text-[11px] text-slate-400">Click any row to inspect captured image &amp; OCR output</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> QR {qrPct}%</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-500" /> OCR {ocrPct}%</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" /> Exc {excPct}%</span>
            </div>
          </div>

          <div className="h-1.5 w-full bg-slate-100 flex shrink-0">
            <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${qrPct}%` }} />
            <div className="h-full bg-sky-500 transition-all duration-500" style={{ width: `${ocrPct}%` }} />
            <div className="h-full bg-rose-500 transition-all duration-500" style={{ width: `${excPct}%` }} />
          </div>

          <div className="flex-1 overflow-x-auto">
            {recent_parcels.length === 0 ? (
              <div className="h-full min-h-60 flex items-center justify-center text-xs text-slate-400">
                No parcels processed in the current shift yet.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 pl-4 pr-3 font-semibold">AWB / Parcel</th>
                    <th className="py-2.5 px-3 font-semibold">PIN / Zone</th>
                    <th className="py-2.5 px-3 font-semibold">Engine</th>
                    <th className="py-2.5 px-3 font-semibold">Crate</th>
                    <th className="py-2.5 pl-3 pr-4 font-semibold text-right">Speed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recent_parcels.slice(0, 8).map((p) => {
                    const isExc = p.decided_bin === 'X';
                    const isMan = p.decided_bin === 'M';
                    return (
                      <tr
                        key={p.event_id}
                        onClick={() => onInspect(p)}
                        className="cursor-pointer hover:bg-slate-50/90 transition"
                      >
                        <td className="py-2.5 pl-4 pr-3">
                          <div className="font-mono-num font-semibold text-slate-900">{p.awb || p.event_id}</div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[190px]">{p.product_name || p.reason_code || 'Processing'}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono-num text-slate-700">
                          {p.pin || '—'}
                          {p.zone && <span className="block text-[10px] text-slate-400">{p.zone}</span>}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono font-medium text-slate-700 uppercase">
                            {p.vision_method || '—'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              isExc
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : isMan
                                  ? 'bg-violet-50 text-violet-700 border border-violet-200'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {isExc ? <AlertTriangle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                            {p.decided_bin || '—'}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 pr-4 text-right font-mono-num text-slate-500">
                          {p.decision_ms ? `${p.decision_ms} ms` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* 6-Bay Crate Capacity Rack (A, B, C, D, M, X) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Dispatch Crate Rack</h2>
          <span className="text-[11px] text-slate-400">Auto-stop triggers at 100% on automated &amp; exception crates</span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
          {orderedBins.map((b) => {
            const meta = CRATE_META[b.bin] || { title: `Crate ${b.bin}`, subtitle: '', accent: 'bg-slate-600', dot: 'bg-slate-600' };
            const isManual = b.bin === 'M';
            const cap = b.capacity || 25;
            const pct = isManual ? 0 : Math.min(100, Math.round((b.count / cap) * 100));
            const nearFull = !isManual && pct >= 80 && pct < 100;
            const isFull = !isManual && pct >= 100;

            return (
              <div
                key={b.bin}
                className={`rounded-xl bg-white border p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition ${
                  isFull ? 'border-rose-300 ring-2 ring-rose-100' : nearFull ? 'border-amber-300 ring-2 ring-amber-100' : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between mb-2.5">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full shrink-0 ${meta.dot}`} />
                    <div>
                      <div className="text-xs font-semibold text-slate-900">{meta.title}</div>
                      <div className="text-[10px] text-slate-400">{meta.subtitle}</div>
                    </div>
                  </div>
                  <span className="font-mono-num text-xs font-semibold text-slate-700">
                    {isManual ? `${b.count}` : `${b.count}/${cap}`}
                  </span>
                </div>

                {!isManual ? (
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden mb-3">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${isFull ? 'bg-rose-500' : nearFull ? 'bg-amber-500' : meta.accent}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                ) : (
                  <div className="h-2 w-full rounded-full bg-violet-50 border border-violet-100 mb-3" />
                )}

                <div className="flex items-center justify-between gap-2">
                  {isManual ? (
                    <span className="text-[10px] text-violet-700 font-medium">Unlimited lane</span>
                  ) : isFull ? (
                    <span className="text-[10px] font-semibold text-rose-600">FULL — Swap</span>
                  ) : nearFull ? (
                    <span className="text-[10px] font-semibold text-amber-600">{pct}% near full</span>
                  ) : (
                    <span className="text-[10px] text-slate-400">{pct}% full</span>
                  )}
                  <button
                    onClick={() => onEmptyBin(b.bin)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 hover:bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-700 transition"
                  >
                    <Trash2 className="h-3 w-3" /> Empty
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
