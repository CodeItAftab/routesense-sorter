import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Package,
  Play,
  RotateCcw,
  Square,
  Trash2,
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
  onOpenExceptions: () => void;
  onSelectBin: (bin: string) => void;
  cmdBusy: boolean;
}

const ZONE_INFO: Record<string, { name: string; area: string; bar: string; pill: string }> = {
  A: { name: 'Zone A', area: 'South Bengaluru', bar: '#0ea5e9', pill: 'bg-sky-50 text-sky-700 border-sky-200' },
  B: { name: 'Zone B', area: 'East Bengaluru', bar: '#10b981', pill: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  C: { name: 'Zone C', area: 'West Bengaluru', bar: '#f59e0b', pill: 'bg-amber-50 text-amber-700 border-amber-200' },
  D: { name: 'Zone D', area: 'North Bengaluru', bar: '#6366f1', pill: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  M: { name: 'Manual M', area: 'Fragile Handling', bar: '#8b5cf6', pill: 'bg-violet-50 text-violet-700 border-violet-200' },
  X: { name: 'Except X', area: 'Human Review', bar: '#f43f5e', pill: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export function OverviewView({
  summary,
  role,
  onCmd,
  onEmptyBin,
  onInspect,
  onOpenAlerts,
  onOpenExceptions,
  onSelectBin,
  cmdBusy,
}: Props) {
  if (!summary) return <DashboardSkeleton />;

  const { station, bins, kpis, recent_parcels, open_alerts } = summary;
  const newest = recent_parcels[0];
  const latest = recent_parcels.find((p) => Boolean(p.image_url)) || newest;
  const inFlight = newest && latest && newest.event_id !== latest.event_id ? newest : null;
  const orderedBins: BinStatus[] = bins.length
    ? bins
    : ['A', 'B', 'C', 'D', 'M', 'X'].map((code) => ({ bin: code, count: 0, capacity: 100 }));

  const running = Boolean(station.online && station.belt?.running && !station.estop);
  const speedMps = running ? Number(latest?.belt_speed_mps ?? 0.12) : 0;
  const fullAlerts = open_alerts.filter((a) => a.code === 'BIN_FULL');

  const autoCount = orderedBins
    .filter((b) => ['A', 'B', 'C', 'D'].includes(b.bin))
    .reduce((s, b) => s + (b.count || 0), 0);
  const manualCount = orderedBins.find((b) => b.bin === 'M')?.count ?? 0;

  return (
    <div className="space-y-6">
      {/* Critical Full-Bin Auto-Stop Banner */}
      {fullAlerts.map((a) => {
        const binCode = a.part.replace('bin_', '').toUpperCase();
        return (
          <div
            key={a.alert_key}
            className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
              <div>
                <div className="text-sm font-semibold text-rose-900">
                  Belt Stopped — Crate {binCode} Reached Capacity ({a.message})
                </div>
                <div className="text-xs text-rose-700">Empty Crate {binCode} to resume automated sortation.</div>
              </div>
            </div>
            <button
              onClick={() => onEmptyBin(binCode)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-semibold transition"
            >
              <Trash2 className="h-3.5 w-3.5" /> Empty Crate {binCode}
            </button>
          </div>
        );
      })}

      {/* Clean Header + Belt Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Hub Operations Overview</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {station.estop
              ? 'Emergency Stop active — belt halted'
              : running
                ? 'Live sortation active across 4 automated zones and manual lanes'
                : station.online
                  ? 'Conveyor paused — ready to resume'
                  : 'Waiting for station hardware connection'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {open_alerts.length > 0 && (
            <button
              onClick={onOpenAlerts}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 hover:bg-amber-100 transition"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              {open_alerts.length} Active Alert{open_alerts.length > 1 ? 's' : ''}
            </button>
          )}
          {role === 'manager' && (
            <>
              <button
                disabled={cmdBusy || running || !station.online}
                onClick={() => onCmd('start')}
                title={!station.online ? 'Hardware is offline' : running ? 'Belt is already running' : 'Start conveyor belt'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 text-xs font-medium transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Play className="h-3.5 w-3.5" /> Start Belt
              </button>
              <button
                disabled={cmdBusy || !running || !station.online}
                onClick={() => onCmd('stop')}
                title={!station.online ? 'Hardware is offline' : !running ? 'Belt is already stopped' : 'Stop conveyor belt'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-3.5 py-2 text-xs font-medium transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Square className="h-3.5 w-3.5 text-rose-600" /> Stop
              </button>
              <button
                disabled={cmdBusy}
                onClick={() => onCmd('reset_counts')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-3.5 py-2 text-xs font-medium transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Shift
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4 Clean Executive KPI Cards (Real Counts & Operational Status — No Fluff) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Parcels Sorted</span>
            <Package className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 font-mono-num">
            {kpis.parcels_today}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {running ? `Belt running at ${speedMps.toFixed(2)} m/s` : 'Belt idle / paused'}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Auto-Sorted vs Fragile</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 font-mono-num">
            {autoCount}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Zones A–D • {manualCount} in Manual Lane M
          </div>
        </div>

        <button
          onClick={onOpenExceptions}
          className="text-left rounded-xl bg-white border border-slate-200/80 hover:border-slate-300 p-5 shadow-2xs transition"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Exceptions Pending</span>
            <AlertTriangle className={`h-4 w-4 ${kpis.open_exceptions > 0 ? 'text-rose-500' : 'text-slate-400'}`} />
          </div>
          <div className={`mt-3 text-3xl font-semibold tracking-tight font-mono-num ${kpis.open_exceptions > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
            {kpis.open_exceptions}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">Click to review &amp; resolve in Crate X</div>
        </button>

        <div className="rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Avg Processing Speed</span>
            <Clock className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 font-mono-num">
            {kpis.mean_decision_ms} <span className="text-base font-normal text-slate-400">ms</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {station.online ? `ESP32 Online • ${station.wifi_rssi ?? -60} dBm` : 'Station Offline'}
          </div>
        </div>
      </div>

      {/* Main Analytics & Live Capture Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 Cols: Crisp Horizontal Zone Throughput & Crate Capacity Matrix */}
        <div className="lg:col-span-7 rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Zone Throughput &amp; Crate Capacity</h2>
              <p className="text-xs text-slate-500 mt-0.5">Click any zone row to inspect its sorted parcels (100-parcel crate capacity)</p>
            </div>
            <Activity className="h-4 w-4 text-slate-400" />
          </div>

          <div className="space-y-3 flex-1 flex flex-col justify-center">
            {orderedBins.map((b) => {
              const info = ZONE_INFO[b.bin] || { name: `Crate ${b.bin}`, area: '', bar: '#64748b', pill: '' };
              const isManual = b.bin === 'M';
              const cap = b.capacity || 100;
              const pct = isManual ? 0 : Math.min(100, Math.round((b.count / cap) * 100));
              const nearFull = !isManual && pct >= 80 && pct < 100;
              const isFull = !isManual && pct >= 100;
              const barColor = isFull ? '#ef4444' : nearFull ? '#f59e0b' : info.bar;

              return (
                <div
                  key={b.bin}
                  className="group rounded-lg border border-slate-100 hover:border-slate-200 hover:bg-slate-50/80 px-3.5 py-2.5 transition flex items-center gap-3"
                >
                  <button
                    onClick={() => onSelectBin(b.bin)}
                    className="flex-1 min-w-0 text-left cursor-pointer space-y-1.5"
                    title={`View parcels in ${info.name}`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: barColor }} />
                        <span className="font-semibold text-slate-900 group-hover:text-sky-700 transition">{info.name}</span>
                        <span className="text-slate-400 truncate hidden sm:inline">• {info.area}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-mono-num">
                        <span className="font-semibold text-slate-900">
                          {isManual ? `${b.count} handled` : `${b.count} / ${cap}`}
                        </span>
                        {!isManual && (
                          <span className={`text-[11px] font-medium ${isFull ? 'text-rose-600' : nearFull ? 'text-amber-600' : 'text-slate-400'}`}>
                            ({pct}%)
                          </span>
                        )}
                      </div>
                    </div>

                    {!isManual ? (
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(b.count > 0 ? 2 : 0, pct)}%`, backgroundColor: barColor }}
                        />
                      </div>
                    ) : (
                      <div className="h-2 w-full rounded-full bg-violet-100/70" />
                    )}
                  </button>

                  {!isManual ? (
                    <button
                      onClick={() => onEmptyBin(b.bin)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition"
                      title={`Empty ${info.name}`}
                    >
                      <Trash2 className="h-3 w-3" /> Empty
                    </button>
                  ) : (
                    <span className="shrink-0 text-[11px] font-medium text-violet-600 px-2">Open Lane</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 5 Cols: Clean Latest Scanned Parcel Card */}
        <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Latest Scanned Parcel {latest?.seq ? <span className="font-mono-num text-sky-600">#{latest.seq}</span> : null}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {inFlight
                  ? `Capturing next parcel #${inFlight.seq ?? ''}...`
                  : 'Camera capture synced with cloud decision'}
              </p>
            </div>
            {latest && (
              <button
                onClick={() => onInspect(latest)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <Eye className="h-3.5 w-3.5" /> View Full
              </button>
            )}
          </div>

          {latest ? (
            <div className="space-y-4">
              {/* Live Processing Status Badge */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {(() => {
                  const bin = latest.decided_bin;
                  const badge = !bin
                    ? { text: 'Analyzing Label...', cls: 'bg-amber-50 text-amber-700 border-amber-200 animate-pulse' }
                    : bin === 'X'
                      ? { text: `Exception • ${latest.reason_code || 'Manual Review'}`, cls: 'bg-rose-50 text-rose-700 border-rose-200' }
                      : bin === 'M'
                        ? { text: 'Fragile Item → Manual Lane M', cls: 'bg-violet-50 text-violet-700 border-violet-200' }
                        : latest.ml_recovered
                          ? { text: `ML Auto-Recovered → Zone ${bin}`, cls: 'bg-violet-50 text-violet-700 border-violet-200' }
                          : latest.vision_method === 'ocr'
                            ? { text: `RapidOCR Verified → Zone ${bin}`, cls: 'bg-sky-50 text-sky-700 border-sky-200' }
                            : { text: `QR Verified → Zone ${bin}`, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
                  return (
                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${badge.cls}`}>
                      {badge.text}
                    </span>
                  );
                })()}
                {latest.decision_ms ? (
                  <span className="font-mono-num text-[11px] text-slate-500">{latest.decision_ms} ms</span>
                ) : null}
              </div>

              <div
                onClick={() => onInspect(latest)}
                className="cursor-pointer rounded-lg overflow-hidden bg-slate-100 border border-slate-200 aspect-[16/10] flex items-center justify-center"
              >
                {latest.image_url ? (
                  <img src={latest.image_url} alt="Latest parcel label" className="w-full h-full object-contain p-2" />
                ) : (
                  <span className="text-xs text-slate-400">Waiting for camera image...</span>
                )}
              </div>

              <div className="divide-y divide-slate-100 text-xs">
                <div className="py-2 flex items-center justify-between">
                  <span className="text-slate-500">AWB / Tracking</span>
                  <span className="font-mono-num font-semibold text-slate-900">{latest.awb || latest.event_id}</span>
                </div>
                <div className="py-2 flex items-center justify-between">
                  <span className="text-slate-500">Destination</span>
                  <span className="font-medium text-slate-900">
                    {latest.pin || '—'} {latest.zone ? `(${latest.zone})` : ''}
                  </span>
                </div>
                <div className="py-2 flex items-center justify-between">
                  <span className="text-slate-500">Assigned Chute</span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      ZONE_INFO[latest.decided_bin || 'X']?.pill || 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {ZONE_INFO[latest.decided_bin || '']?.name || `Crate ${latest.decided_bin || '—'}`}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-64 rounded-lg border border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-400 text-center p-6">
              Run <code className="mx-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">python run.py</code> to stream parcels
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Clean Full-Width Recent Activity Table */}
      <div className="rounded-xl bg-white border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent Sortation Log</h2>
            <p className="text-xs text-slate-500 mt-0.5">Click any shipment to inspect the label photo and extracted details</p>
          </div>
          <span className="text-xs text-slate-400">{recent_parcels.length} recent</span>
        </div>

        {recent_parcels.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">No parcels sorted in this shift yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-slate-500">
                  <th className="py-3 pl-5 pr-4 font-medium">AWB Number</th>
                  <th className="py-3 px-4 font-medium">Product</th>
                  <th className="py-3 px-4 font-medium">Destination PIN</th>
                  <th className="py-3 px-4 font-medium">Read Method</th>
                  <th className="py-3 px-4 font-medium">Sorted To</th>
                  <th className="py-3 pl-4 pr-5 font-medium text-right">Speed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent_parcels.slice(0, 10).map((p) => {
                  const info = ZONE_INFO[p.decided_bin || 'X'];
                  return (
                    <tr key={p.event_id} onClick={() => onInspect(p)} className="cursor-pointer hover:bg-slate-50 transition">
                      <td className="py-3 pl-5 pr-4 font-mono-num font-medium text-slate-900">
                        {p.seq ? <span className="text-slate-400 mr-1.5">#{p.seq}</span> : null}
                        {p.awb || p.event_id}
                      </td>
                      <td className="py-3 px-4 text-slate-700 truncate max-w-[220px]">{p.product_name || '—'}</td>
                      <td className="py-3 px-4 font-mono-num text-slate-700">
                        {p.pin || '—'} {p.zone ? <span className="text-slate-400">• {p.zone}</span> : ''}
                      </td>
                      <td className="py-3 px-4 text-slate-600 uppercase text-[11px] font-medium">{p.vision_method || '—'}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${info?.pill || 'bg-slate-100 text-slate-700'}`}>
                          {info?.name || `Crate ${p.decided_bin || '—'}`}
                        </span>
                      </td>
                      <td className="py-3 pl-4 pr-5 text-right font-mono-num text-slate-500">
                        {p.decision_ms ? `${p.decision_ms} ms` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
