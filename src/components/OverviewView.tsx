import { AlertTriangle, CheckCircle2, Eye, Play, RotateCcw, ScanLine, Square, Trash2 } from 'lucide-react';
import type { BinStatus, ParcelRecord, SummaryResponse, UserRole } from '../types';
import { ConveyorTwin } from './ConveyorTwin';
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

  const totalVision = Math.max(kpis.parcels_today, 1);
  const qrPct = Math.round((kpis.qr_count / totalVision) * 100);
  const ocrPct = Math.round((kpis.ocr_count / totalVision) * 100);
  const excPct = Math.max(0, 100 - qrPct - ocrPct);
  const fullAlerts = open_alerts.filter((a) => a.code === 'BIN_FULL');

  return (
    <div className="space-y-5">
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
              <Trash2 className="h-3.5 w-3.5" /> Empty Crate {binCode} & Resume Belt
            </button>
          </div>
        );
      })}
      {/* Header + Manager Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Station Overview</h1>
          <p className="text-xs text-slate-500">Live conveyor twin, camera capture feed, crate levels, and sortation outcomes</p>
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

      {/* TOP ROW: Full-Width Crystal-Clear Conveyor Twin */}
      <ConveyorTwin
        station={station}
        bins={orderedBins}
        latestParcel={latest}
        recentParcels={recent_parcels}
        meanDecisionMs={kpis.mean_decision_ms}
      />

      {/* SECOND ROW: Live Camera Capture (Left 5 cols) + KPIs & Vision Split (Right 7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ScanLine className="h-4 w-4 text-amber-500" /> Live Camera Capture
            </div>
            {latest && (
              <button
                onClick={() => onInspect(latest)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <Eye className="h-3.5 w-3.5" /> Inspect
              </button>
            )}
          </div>

          {latest ? (
            <div className="space-y-2.5">
              <div
                onClick={() => onInspect(latest)}
                className="cursor-pointer rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/9] flex items-center justify-center group"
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
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                  <div className="text-[11px] text-slate-400">Used Engine</div>
                  <div className="font-semibold text-slate-900">
                    {latest.vision_method === 'qr'
                      ? 'zxing-cpp (QR)'
                      : latest.vision_method === 'ocr'
                        ? 'RapidOCR (Text)'
                        : 'Scanning...'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                  <div className="text-[11px] text-slate-400">Got (AWB / PIN)</div>
                  <div className="font-mono-num font-semibold text-slate-900 truncate">
                    {latest.pin || '—'} {latest.awb ? `• ${latest.awb.slice(-4)}` : ''}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                  <div className="text-[11px] text-slate-400">Result</div>
                  <div className={`font-semibold ${latest.decided_bin === 'X' ? 'text-rose-600' : 'text-emerald-600'}`}>
                    Crate {latest.decided_bin || '—'} ({latest.reason_code || '...'})
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-40 rounded-xl border border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-400 text-center p-4">
              Run <code className="mx-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">py run.py</code> to see live captured parcel labels here
            </div>
          )}
        </div>

        {/* KPI Strip + Vision Summary beside Live Camera */}
        <div className="lg:col-span-7 grid grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col justify-between">
            <div className="text-xs font-medium text-slate-500">Parcels Processed</div>
            <div className="font-mono-num text-3xl font-bold text-slate-900 mt-1">{kpis.parcels_today}</div>
            <div className="text-[11px] text-slate-400 mt-1">Current shift</div>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col justify-between">
            <div className="text-xs font-medium text-slate-500">Open Exceptions</div>
            <div className={`font-mono-num text-3xl font-bold mt-1 ${kpis.open_exceptions > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
              {kpis.open_exceptions}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Rolling {kpis.exception_rate_pct}%</div>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col justify-between">
            <div className="text-xs font-medium text-slate-500">Active Alerts</div>
            <div className={`font-mono-num text-3xl font-bold mt-1 ${open_alerts.length > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
              {open_alerts.length}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Avg {kpis.mean_decision_ms} ms</div>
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
      </div>

      {/* Dynamic Crate Cards */}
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

      {/* Clean Recent Activity Feed */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-900">Recent Sortation Decisions</h3>
          <span className="text-xs text-slate-400">Click any row to inspect captured label & OCR trace</span>
        </div>

        <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
          {recent_parcels.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">No parcels in current shift yet.</div>
          ) : (
            recent_parcels.slice(0, 12).map((p) => {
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
                        {p.awb || 'Unidentified'} • PIN {p.pin || '—'}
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
