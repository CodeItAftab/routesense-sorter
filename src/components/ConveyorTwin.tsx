import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Activity, Cpu, Gauge, UserCheck, Wifi } from 'lucide-react';
import type { BinStatus, ParcelRecord, StationState } from '../types';

interface Props {
  station: StationState;
  bins: BinStatus[];
  latestParcel?: ParcelRecord;
  recentParcels?: ParcelRecord[];
  meanDecisionMs: number;
}

type StageStep = 1 | 2 | 3 | 4 | 5;

interface BeltParcel {
  event_id: string;
  seq?: number;
  pin?: string;
  decided_bin?: string;
  ml_recovered?: boolean;
  step: StageStep;
  bornAt: number;
}

const STAGE_LABELS: Record<StageStep, { title: string; desc: string }> = {
  1: { title: 'Step 1: IR1 Entry Sensor', desc: 'Parcel detected entering conveyor belt' },
  2: { title: 'Step 2: Overhead Camera', desc: 'Capturing high-res parcel label frame' },
  3: { title: 'Step 3: Dual QR + RapidOCR', desc: 'Extracting PIN, SKU, Product, Company & ML check' },
  4: { title: 'Step 4: Diverter Actuated', desc: 'Routing parcel into assigned zone chute' },
  5: { title: 'Step 5: Crate Confirmed', desc: 'IR sensor confirmed delivery; worker pickup if M/X' },
};

export function ConveyorTwin({ station, bins, latestParcel, recentParcels = [], meanDecisionMs }: Props) {
  const running = Boolean(station.online && station.belt?.running && !station.estop);
  const speedMps = running ? Number(latestParcel?.belt_speed_mps ?? 0.12) : 0;
  const speedPct = running ? Number(station.belt?.speed_pct ?? 60) : 0;
  const beltDuration = running ? `${Math.max(0.45, 0.22 / Math.max(speedMps, 0.04)).toFixed(2)}s` : '0s';

  const crateNodes = useMemo(() => {
    const autoBins = bins.filter((b) => b.bin !== 'M' && b.bin !== 'X').map((b) => b.bin);
    const ordered = [...(autoBins.length ? autoBins : ['A', 'B', 'C', 'D']), 'M', 'X'];
    const startX = 270;
    const endX = 795;
    const stepX = ordered.length > 1 ? (endX - startX) / (ordered.length - 1) : 105;
    return ordered.map((code, idx) => {
      const bObj = bins.find((b) => b.bin === code);
      const isM = code === 'M';
      const isX = code === 'X';
      return {
        code,
        x: Math.round(startX + idx * stepX),
        label: isM ? 'Manual M' : isX ? 'Except X' : `Zone ${code}`,
        sub: isM ? 'Fragile Pickup' : isX ? 'Human Review' : 'Auto Diverter',
        count: bObj?.count ?? 0,
        capacity: bObj?.capacity ?? 25,
        color: isX ? '#f43f5e' : isM ? '#f59e0b' : '#38bdf8',
      };
    });
  }, [bins]);

  // Independent multi-parcel animation queue so incoming parcels NEVER erase in-flight parcels
  const [activeParcel, setActiveParcel] = useState<BeltParcel | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());

  // Stop smoothly when station goes offline/stopped (after letting current drop finish)
  useEffect(() => {
    if (!running) {
      const t = setTimeout(() => setActiveParcel(null), 2200);
      return () => clearTimeout(t);
    }
  }, [running]);

  // Spawn ONLY when a genuinely new parcel arrives; update its decided_bin in-place without resetting bornAt
  useEffect(() => {
    const incoming = recentParcels.length ? recentParcels : latestParcel ? [latestParcel] : [];
    if (!incoming.length) return;

    if (seenIdsRef.current.size === 0 && !running) {
      for (const item of incoming) {
        if (item?.event_id) seenIdsRef.current.add(item.event_id);
      }
      return;
    }

    const newest = incoming[0];
    if (!newest?.event_id) return;

    setActiveParcel((prev) => {
      // Update existing in-flight parcel when pin / decided_bin arrives from DecideFunction
      if (prev && prev.event_id === newest.event_id) {
        return {
          ...prev,
          pin: newest.pin ?? prev.pin,
          decided_bin: newest.decided_bin ?? prev.decided_bin,
          ml_recovered: newest.ml_recovered ?? prev.ml_recovered,
        };
      }
      // Also check if an older tracked parcel in incoming got updated
      if (prev) {
        const match = incoming.find((x) => x.event_id === prev.event_id);
        if (match && !seenIdsRef.current.has(newest.event_id) === false) {
          return {
            ...prev,
            pin: match.pin ?? prev.pin,
            decided_bin: match.decided_bin ?? prev.decided_bin,
            ml_recovered: match.ml_recovered ?? prev.ml_recovered,
          };
        }
      }
      // Spawn new parcel if unseen
      if (!seenIdsRef.current.has(newest.event_id)) {
        seenIdsRef.current.add(newest.event_id);
        return {
          event_id: newest.event_id,
          seq: newest.seq,
          pin: newest.pin,
          decided_bin: newest.decided_bin,
          ml_recovered: newest.ml_recovered,
          step: 1,
          bornAt: Date.now(),
        };
      }
      return prev;
    });
  }, [recentParcels, latestParcel, running]);

  // State-driven progression: waits at Step 3 (Camera/OCR) until decided_bin arrives, NEVER vanishes mid-air
  useEffect(() => {
    const iv = setInterval(() => {
      setActiveParcel((prev) => {
        if (!prev) return null;
        const age = Date.now() - prev.bornAt;
        if (prev.step === 1 && age >= 180) return { ...prev, step: 2 };
        if (prev.step === 2 && age >= 650) return { ...prev, step: 3 };
        if (prev.step === 3 && prev.decided_bin && age >= 1050) return { ...prev, step: 4 };
        if (prev.step === 4 && age >= 2050) return { ...prev, step: 5 };
        return prev;
      });
    }, 100);
    return () => clearInterval(iv);
  }, []);

  const beltParcels = activeParcel ? [activeParcel] : [];
  const leadStep: StageStep = activeParcel?.step ?? 1;
  const humanTargetNode = crateNodes.find(
    (n) => (n.code === 'M' || n.code === 'X') && activeParcel && activeParcel.step >= 4 && activeParcel.decided_bin === n.code
  );
  const needsHuman = Boolean(humanTargetNode);

  return (
    <div className="rounded-2xl bg-slate-950 text-white border border-slate-800 p-5 shadow-md overflow-hidden flex flex-col gap-4">
      {/* Header Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`h-3 w-3 rounded-full ${
              station.estop ? 'bg-rose-500 animate-ping' : running ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
            }`}
          />
          <div>
            <h2 className="text-base font-semibold tracking-tight">Live Interactive Conveyor Station Twin</h2>
            <p className="text-xs text-slate-400">
              {station.estop
                ? 'Emergency Stop Engaged — Belt Halted'
                : running
                  ? `Conveyor Active • ${speedMps.toFixed(2)} m/s (${speedPct}%) • ${crateNodes.length} Dynamic Chutes`
                  : station.online
                    ? 'Belt Paused (Idle / Crate Full)'
                    : 'Station Offline — Waiting for ESP32 / Simulator'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5">
            <Gauge className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono font-semibold">{speedMps.toFixed(2)} m/s</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5">
            <Activity className="h-3.5 w-3.5 text-sky-400" />
            <span className="font-mono font-semibold">{meanDecisionMs} ms</span>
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

      {/* Step-by-Step Plain-English Explainer Strip */}
      <div className="grid grid-cols-5 gap-2">
        {([1, 2, 3, 4, 5] as StageStep[]).map((s) => {
          const active = leadStep === s;
          const done = leadStep > s;
          return (
            <div
              key={s}
              className={`rounded-xl px-2.5 py-2 border text-[11px] transition-all ${
                active
                  ? 'bg-sky-500/20 border-sky-400 text-sky-100 shadow-sm'
                  : done
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400'
              }`}
            >
              <div className="font-semibold truncate">{STAGE_LABELS[s].title}</div>
              <div className="text-[10px] opacity-80 truncate">{STAGE_LABELS[s].desc}</div>
            </div>
          );
        })}
      </div>

      {/* Spacious Readable Full-Width SVG Stage */}
      <div className="w-full overflow-x-auto rounded-xl bg-slate-900/60 border border-slate-800/80 p-2.5">
        <svg viewBox="0 0 860 275" className="w-full min-w-[620px] h-60 sm:h-64">
          {/* Overhead Camera Gantry */}
          <rect x="122" y="10" width="88" height="40" rx="9" fill={leadStep === 2 || leadStep === 3 ? '#78350f' : '#1e293b'} stroke={leadStep === 2 || leadStep === 3 ? '#fbbf24' : '#475569'} strokeWidth="2" />
          <text x="166" y="28" textAnchor="middle" fill="#fbbf24" fontSize="11.5" fontWeight="700">CAMERA</text>
          <text x="166" y="42" textAnchor="middle" fill="#cbd5e1" fontSize="9.5">QR + OCR</text>
          {(leadStep === 2 || leadStep === 3) && (
            <polygon points="148,50 184,50 206,118 126,118" fill="rgba(251, 191, 36, 0.16)" stroke="rgba(251,191,36,0.45)" strokeDasharray="4 4" />
          )}

          {/* IR1 Entry Sensor */}
          <rect x="26" y="66" width="68" height="28" rx="7" fill={leadStep === 1 ? '#064e3b' : '#0f172a'} stroke="#10b981" strokeWidth="1.8" />
          <text x="60" y="84" textAnchor="middle" fill="#34d399" fontSize="11.5" fontWeight="700">IR1 Entry</text>
          <line x1="60" y1="94" x2="60" y2="118" stroke="#10b981" strokeDasharray="3 3" />

          {/* Main Conveyor Belt Track */}
          <rect x="20" y="118" width="820" height="40" rx="20" fill="#0f172a" stroke="#334155" strokeWidth="2.5" />
          <line
            x1="40"
            y1="138"
            x2="820"
            y2="138"
            stroke="#38bdf8"
            strokeWidth="3.5"
            strokeDasharray="16 14"
            className={running ? 'belt-dash-flow' : ''}
            style={{ '--belt-dur': beltDuration } as CSSProperties}
          />

          {/* Dynamic Zone Chutes & Diverters */}
          {crateNodes.map((n) => {
            const isTarget = beltParcels.some((p) => p.step >= 4 && p.decided_bin === n.code);
            const full = n.count >= n.capacity;
            const nearFull = n.count >= Math.floor(n.capacity * 0.8);
            const crateStroke = full ? '#ef4444' : nearFull ? '#f59e0b' : isTarget ? n.color : '#334155';
            const fillPct = Math.min(1, n.count / Math.max(n.capacity, 1));
            return (
              <g key={n.code}>
                <rect x={n.x - 28} y="68" width="56" height="24" rx="6" fill="#0f172a" stroke={isTarget ? n.color : '#475569'} strokeWidth="1.5" />
                <text x={n.x} y="84" textAnchor="middle" fill={isTarget ? n.color : '#cbd5e1'} fontSize="10.5" fontWeight="700">
                  {n.code === 'M' || n.code === 'X' ? 'IR5' : `IR_${n.code}`}
                </text>
                <line x1={n.x} y1="92" x2={n.x} y2="118" stroke={isTarget ? n.color : '#334155'} strokeWidth={isTarget ? 2.5 : 1.5} strokeDasharray="3 3" />
                <line x1={n.x} y1="158" x2={n.x} y2="182" stroke={isTarget ? n.color : '#334155'} strokeWidth={isTarget ? 3 : 1.5} />
                <rect x={n.x - 42} y="182" width="84" height="70" rx="9" fill={isTarget ? '#1e293b' : '#0f172a'} stroke={crateStroke} strokeWidth={isTarget || full ? 2.5 : 1.5} />
                <rect x={n.x - 36} y={246 - Math.round(fillPct * 12)} width="72" height={Math.max(4, Math.round(fillPct * 12))} rx="3" fill={full ? '#ef4444' : nearFull ? '#f59e0b' : n.color} opacity="0.75" />
                <text x={n.x} y="202" textAnchor="middle" fill="#f8fafc" fontSize="12.5" fontWeight="700">{n.label}</text>
                <text x={n.x} y="217" textAnchor="middle" fill="#94a3b8" fontSize="9.5">{n.sub}</text>
                <text x={n.x} y="233" textAnchor="middle" fill={full ? '#fca5a5' : n.color} fontSize="11.5" fontWeight="700">
                  {n.count}/{n.capacity}
                </text>
              </g>
            );
          })}

          {/* Animated Human Operator Pickup for Manual M & Exception X */}
          {needsHuman && humanTargetNode && (
            <g
              style={{
                transform: `translate(${Math.min(795, humanTargetNode.x + 42)}px, 184px)`,
                transition: 'transform 650ms ease-out',
              }}
            >
              <rect x="-26" y="-24" width="76" height="18" rx="5" fill="#fef3c7" stroke="#f59e0b" />
              <text x="12" y="-11" textAnchor="middle" fill="#92400e" fontSize="9.5" fontWeight="700">
                Pickup
              </text>
              <circle cx="12" cy="10" r="8" fill="#fde68a" stroke="#f59e0b" strokeWidth="1.5" />
              <rect x="3" y="20" width="18" height="22" rx="4" fill="#f97316" />
              <line x1="3" y1="26" x2="-18" y2="18" stroke="#fde68a" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="8" y1="42" x2="6" y2="58" stroke="#94a3b8" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="16" y1="42" x2="18" y2="58" stroke="#94a3b8" strokeWidth="3.5" strokeLinecap="round" />
            </g>
          )}

          {/* Render ALL In-Flight Parcels Simultaneously */}
          {beltParcels.map((p) => {
            const tNode = crateNodes.find((n) => n.code === p.decided_bin);
            const px = p.step === 1 ? 60 : p.step <= 3 ? 166 : tNode ? tNode.x : 166;
            const py = p.step === 5 && tNode ? 176 : 120;
            return (
              <g
                key={p.event_id}
                style={{
                  transform: `translate(${px - 28}px, ${py}px)`,
                  transition: 'transform 820ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <rect
                  width="56"
                  height="34"
                  rx="6"
                  fill={p.ml_recovered ? '#8b5cf6' : p.decided_bin === 'X' ? '#f43f5e' : p.decided_bin === 'M' ? '#f59e0b' : '#d97706'}
                  stroke="#fef3c7"
                  strokeWidth="2"
                />
                <rect x="5" y="5" width="46" height="10" rx="2" fill="#fffbeb" opacity="0.92" />
                <text x="28" y="13" textAnchor="middle" fill="#0f172a" fontSize="8.5" fontWeight="800">
                  {p.pin || 'SCAN'}
                </text>
                <text x="28" y="27" textAnchor="middle" fill="#fffbeb" fontSize="9.5" fontWeight="700">
                  #{p.seq ?? ''} {p.decided_bin ? `→ ${p.decided_bin}` : ''}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Live Parcel Context Footer */}
      {latestParcel && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900/90 border border-slate-800 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-semibold text-sky-400">{latestParcel.awb || latestParcel.event_id}</span>
            <span className="text-slate-400">•</span>
            <span className="text-slate-200 font-medium">{latestParcel.product_name || 'Parcel'}</span>
            {latestParcel.company && (
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">{latestParcel.company}</span>
            )}
            {latestParcel.ml_recovered && (
              <span className="rounded bg-violet-500/20 border border-violet-400/40 px-2 py-0.5 text-[11px] font-semibold text-violet-300">
                ML Self-Recovered
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            {needsHuman && (
              <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                <UserCheck className="h-3.5 w-3.5" /> Manual Operator Intervention
              </span>
            )}
            <span className="text-slate-400">{latestParcel.matched_rule || 'Processing...'}</span>
          </div>
        </div>
      )}
    </div>
  );
}
