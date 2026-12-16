import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Eye,
  Gauge,
  Play,
  RotateCcw,
  ScanLine,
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

const CRATE_META: Record<string, { title: string; subtitle: string; accent: string }> = {
  A: { title: 'Zone Crate A', subtitle: 'South-A Dispatch', accent: 'bg-sky-500' },
  B: { title: 'Zone Crate B', subtitle: 'East-B Dispatch', accent: 'bg-emerald-500' },
  C: { title: 'Zone Crate C', subtitle: 'West-C Dispatch', accent: 'bg-amber-500' },
  D: { title: 'Zone Crate D', subtitle: 'North-D Dispatch', accent: 'bg-indigo-500' },
  M: { title: 'Manual Lane M', subtitle: 'Fragile Pickup', accent: 'bg-violet-500' },
  X: { title: 'Exception Crate X', subtitle: 'Human Review', accent: 'bg-rose-500' },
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
  const speedPct = running ? Number(station.belt?.speed_pct ?? 60) : 0;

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
            className="rounded-2xl border border-rose-300 bg-rose-50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs"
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-semibold transition"
            >
              <Trash2 className="h-3.5 w-3.5" /> Empty Crate {binCode} &amp; Resume Belt
            </button>
          </div>
        );
      })}

      {/* Header + Manager Belt Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Station Control &amp; Live Vision</h1>
          <p className="text-xs text-slate-500">Real-time camera capture, crate capacities, hardware telemetry, and sortation ledger</p>
        </div>
        {role === 'manager' && (
          <div className="flex items-center gap-2">
            <button
              disabled={cmdBusy}
              onClick={() => onCmd('start')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-medium shadow-xs transition disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" /> Start Belt
            </button>
            <button
              disabled={cmdBusy}
              onClick={() => onCmd('stop')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 text-xs font-medium shadow-xs transition disabled:opacity-50"
            >
              <Square className="h-3.5 w-3.5" /> Stop Belt
            </button>
            <button
              disabled={cmdBusy}
              onClick={() => onCmd('reset_counts')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-3.5 py-2 text-xs font-medium transition disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> New Shift Reset
            </button>
          </div>
        )}
      </div>

      {/* Compact Industrial Hardware & Belt Telemetry Ribbon */}
      <div className="rounded-2xl bg-slate-950 text-white border border-slate-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`h-2.5 w-2.5 rounded-full shrink-0 ${
              station.estop ? 'bg-rose-500 animate-ping' : running ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
            }`}
          />
          <div>
            <div className="text-sm font-semibold">
              {station.estop
                ? 'Emergency Stop Engaged — Belt Halted'
                : running
                  ? `Station Online • Conveyor Running (${speedMps.toFixed(2)} m/s • ${speedPct}%)`
                  : station.online
                    ? 'Station Online • Belt Paused'
                    : 'Station Offline — Waiting for ESP32 / Simulator'}
            </div>
            <div className="text-[11px] text-slate-400">
              {kpis.sorted_correctly_pct}% auto-sorted cleanly • {orderedBins.length} active chutes
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5">
            <Gauge className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono font-semibold">{speedMps.toFixed(2)} m/s</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5">
            <Activity className="h-3.5 w-3.5 text-sky-400" />
            <span className="font-mono font-semibold">{kpis.mean_decision_ms} ms</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5">
            <Cpu className="h-3.5 w-3.5 text-emerald-400" />
            <span className="font-mono font-semibold">{station.supply_v ? `${Number(station.supply_v).toFixed(1)}V` : '12.0V'}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5">
            <Wifi className="h-3.5 w-3.5 text-violet-400" />
            <span className="font-mono font-semibold">{station.wifi_rssi ?? -60} dBm</span>
          </div>
        </div>
      </div>

      {/* HERO ROW: Live Camera Capture (Left 5 cols) + Executive KPIs & Vision Split (Right 7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ScanLine className="h-4 w-4 text-amber-500" /> Live Camera Capture
            </div>
            {latest && (
              <button
                onClick={() => onInspect(latest)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <Eye className="h-3.5 w-3.5" /> Inspect Label
              </button>
            )}
          </div>

          {latest ? (
            <div className="space-y-3">
              <div
                onClick={() => onInspect(latest)}
                className="cursor-pointer rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/10] flex items-center justify-center group"
              >
                {latest.image_url ? (
                  <img
                    src={latest.image_url}
                    alt="Live parcel frame"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition"
                  />
                ) : (
                  <span className="text-xs text-slate-400">Waiting for next camera frame...</span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-[11px] text-slate-400">Vision Engine</div>
                  <div className="font-semibold text-slate-900 truncate">
                    {latest.vision_method === 'qr'
                      ? 'QR Decode'
                      : latest.vision_method === 'ocr'
                        ? 'RapidOCR'
                        : 'Scanning...'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-[11px] text-slate-400">PIN / Zone</div>
                  <div className="font-mono-num font-semibold text-slate-900 truncate">
                    {latest.pin || '—'} {latest.zone ? `• ${latest.zone}` : ''}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-[11px] text-slate-400">Assigned Crate</div>
                  <div className={`font-semibold truncate ${latest.decided_bin === 'X' ? 'text-rose-600' : 'text-emerald-600'}`}>
                    Crate {latest.decided_bin || '—'} ({latest.reason_code || 'OK'})
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-52 rounded-xl border border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-400 text-center p-4">
              Run <code className="mx-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">python run.py</code> to stream live captured parcel labels here
            </div>
          )}
        </div>

        {/* Right 7 Cols: KPIs + Vision Split + Active Warning */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4 flex-1">
            <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col justify-between">
              <div className="text-xs font-medium text-slate-500">Parcels Processed</div>
              <div className="font-mono-num text-3xl font-bold text-slate-900 mt-1">{kpis.parcels_today}</div>
              <div className="text-[11px] text-emerald-700 font-medium mt-1">
                {kpis.sorted_correctly_pct}% sorted automatically
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col justify-between">
              <div className="text-xs font-medium text-slate-500">Open Exceptions</div>
              <div className={`font-mono-num text-3xl font-bold mt-1 ${kpis.open_exceptions > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                {kpis.open_exceptions}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">Exception rate {kpis.exception_rate_pct}%</div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col justify-between">
              <div className="text-xs font-medium text-slate-500">Active Alerts</div>
              <div className={`font-mono-num text-3xl font-bold mt-1 ${open_alerts.length > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
                {open_alerts.length}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">Avg cloud speed {kpis.mean_decision_ms} ms</div>
            </div>

            <button
              onClick={onOpenAlerts}
              className={`text-left rounded-2xl border p-4 flex flex-col justify-between transition ${
                open_alerts.length > 0
                  ? open_alerts[0].severity === 'critical'
                    ? 'bg-rose-50 border-rose-200 hover:bg-rose-100/70'
                    : 'bg-amber-50 border-amber-200 hover:bg-amber-100/70'
                  : 'bg-emerald-50/60 border-emerald-200 hover:bg-emerald-50'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-medium">
                <span className={open_alerts.length > 0 ? 'text-amber-900' : 'text-emerald-800'}>Current Warning</span>
                <AlertTriangle className={`h-3.5 w-3.5 ${open_alerts.length > 0 ? 'text-amber-600' : 'text-emerald-600'}`} />
              </div>
              {open_alerts.length > 0 ? (
                <div className="mt-1">
                  <div className="text-xs font-bold text-slate-900 truncate">
                    {open_alerts[0].code} ({open_alerts[0].part})
                  </div>
                  <div className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">{open_alerts[0].message}</div>
                </div>
              ) : (
                <div className="mt-1">
                  <div className="text-sm font-bold text-emerald-800">All Clear</div>
                  <div className="text-[11px] text-emerald-700">No active warnings</div>
                </div>
              )}
            </button>
          </div>

          {/* Vision Pipeline Split Bar */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-900">Dual-Vision Extraction Breakdown</span>
              <div className="flex items-center gap-3 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> QR {qrPct}%</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-500" /> RapidOCR {ocrPct}%</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" /> Exception {excPct}%</span>
              </div>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
              <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${qrPct}%` }} />
              <div className="h-full bg-sky-500 transition-all duration-500" style={{ width: `${ocrPct}%` }} />
              <div className="h-full bg-rose-500 transition-all duration-500" style={{ width: `${excPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Crate Capacity Cards (A, B, C, D, M, X) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {orderedBins.map((b) => {
          const meta = CRATE_META[b.bin] || { title: `Crate ${b.bin}`, subtitle: '', accent: 'bg-slate-600' };
          const isManual = b.bin === 'M';
          const cap = b.capacity || 25;
          const pct = isManual ? 0 : Math.min(100, Math.round((b.count / cap) * 100));
          const nearFull = !isManual && pct >= 80 && pct < 100;
          const isFull = !isManual && pct >= 100;

          return (
            <div
              key={b.bin}
              className={`rounded-2xl bg-white border p-4 transition ${
                isFull ? 'border-rose-300 ring-2 ring-rose-100' : nearFull ? 'border-amber-300 ring-2 ring-amber-100' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div>
                  <div className="text-xs font-semibold text-slate-900">{meta.title}</div>
                  <div className="text-[11px] text-slate-400">{meta.subtitle}</div>
                </div>
                <span className="font-mono-num text-xs font-semibold text-slate-700">
                  {isManual ? `${b.count} handled` : `${b.count}/${cap}`}
                </span>
              </div>

              {!isManual ? (
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden mb-3">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${isFull ? 'bg-rose-500' : nearFull ? 'bg-amber-500' : meta.accent}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              ) : (
                <div className="h-2.5 w-full rounded-full bg-violet-50 border border-violet-100 mb-3" />
              )}

              <div className="flex items-center justify-between gap-2">
                {isManual ? (
                  <span className="text-[11px] text-violet-700 font-medium">Open Lane (No limit)</span>
                ) : isFull ? (
                  <span className="text-[11px] font-semibold text-rose-600">FULL — Swap Crate</span>
                ) : nearFull ? (
                  <span className="text-[11px] font-semibold text-amber-600">Almost Full ({pct}%)</span>
                ) : (
                  <span className="text-[11px] text-slate-400">{pct}% capacity</span>
                )}
                <button
                  onClick={() => onEmptyBin(b.bin)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 hover:bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition"
                >
                  <Trash2 className="h-3 w-3" /> Empty
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Sortation Decisions Ledger */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-900">Recent Sortation Decisions</h3>
          <span className="text-xs text-slate-400">Click any row to inspect captured label &amp; OCR trace</span>
        </div>

        <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
          {recent_parcels.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">No parcels in current shift yet.</div>
          ) : (
            recent_parcels.slice(0, 15).map((p) => {
              const isExc = p.decided_bin === 'X';
              return (
                <button
                  key={p.event_id}
                  onClick={() => onInspect(p)}
                  className="w-full py-2.5 px-2 hover:bg-slate-50 rounded-xl flex items-center justify-between gap-3 text-left transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`h-8 w-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                        isExc ? 'bg-rose-50 text-rose-600' : p.decided_bin === 'M' ? 'bg-violet-50 text-violet-600' : 'bg-emerald-50 text-emerald-600'
                      }`}
                    >
                      {p.decided_bin || '—'}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate font-mono-num">
                        {p.awb || 'Unidentified'} • PIN {p.pin || '—'} {p.product_name ? `• ${p.product_name}` : ''}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {(p.vision_method || 'pending').toUpperCase()} {p.ocr_confidence ? `(${Math.round(p.ocr_confidence * 100)}%)` : ''} • {p.reason_code || 'Processing'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-num text-[11px] text-slate-400">
                      {p.decision_ms ? `${p.decision_ms} ms` : ''}
                    </span>
                    {isExc ? (
                      <AlertTriangle className="h-4 w-4 text-rose-500" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
