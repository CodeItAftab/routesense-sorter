import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Activity, Cpu, Gauge, UserCheck, Wifi } from 'lucide-react';
import type { BinStatus, ParcelRecord, StationState } from '../types';

interface Props {
  station: StationState;
  bins: BinStatus[];
  latestParcel?: ParcelRecord;
  meanDecisionMs: number;
}

type StageStep = 1 | 2 | 3 | 4 | 5;

const STAGE_LABELS: Record<StageStep, { title: string; desc: string }> = {
  1: { title: 'Step 1: IR1 Entry Sensor', desc: 'Parcel detected entering conveyor belt' },
  2: { title: 'Step 2: Overhead Camera', desc: 'Capturing high-res parcel label frame' },
  3: { title: 'Step 3: Dual QR + RapidOCR', desc: 'Extracting PIN, SKU, Product, Company & ML check' },
  4: { title: 'Step 4: Diverter Actuated', desc: 'Routing parcel into assigned zone chute' },
  5: { title: 'Step 5: Crate Confirmed', desc: 'IR sensor confirmed delivery; worker pickup if M/X' },
};

export function ConveyorTwin({ station, bins, latestParcel, meanDecisionMs }: Props) {
  const running = Boolean(station.online && station.belt?.running && !station.estop);
  const speedMps = running ? Number(latestParcel?.belt_speed_mps ?? 0.12) : 0;
  const speedPct = running ? Number(station.belt?.speed_pct ?? 60) : 0;
  const beltDuration = running ? `${Math.max(0.45, 0.22 / Math.max(speedMps, 0.04)).toFixed(2)}s` : '0s';

  // Dynamic sorted stations: IR1 (85) -> Camera (200) -> Dynamic Automated Crates (A, B, C, D, ...) -> Manual M -> Exception X
  const crateNodes = useMemo(() => {
    const autoBins = bins.filter((b) => b.bin !== 'M' && b.bin !== 'X').map((b) => b.bin);
    const ordered = [...(autoBins.length ? autoBins : ['A', 'B', 'C', 'D']), 'M', 'X'];
    const startX = 330;
    const endX = 1040;
    const stepX = ordered.length > 1 ? (endX - startX) / (ordered.length - 1) : 140;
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

  const targetBin = latestParcel?.decided_bin || '';
  const targetNode = crateNodes.find((n) => n.code === targetBin);

  const [step, setStep] = useState<StageStep>(1);
  const [parcelX, setParcelX] = useState<number>(85);
  const [parcelY, setParcelY] = useState<number>(152);
  const [instantReset, setInstantReset] = useState(false);
  const [workerActive, setWorkerActive] = useState(false);

  useEffect(() => {
    if (!latestParcel?.event_id) return;
    setInstantReset(true);
    setWorkerActive(false);
    setStep(1);
    setParcelX(85);
    setParcelY(152);

    const t1 = setTimeout(() => {
      setInstantReset(false);
      setStep(2);
      setParcelX(200); // Camera
    }, 180);

    const t2 = setTimeout(() => {
      setStep(3); // Dual QR + RapidOCR scanning pause
    }, 1050);

    const t3 = setTimeout(() => {
      setStep(4);
      if (targetNode) {
        setParcelX(targetNode.x);
      }
    }, 1900);

    const t4 = setTimeout(() => {
      setStep(5);
      if (targetNode) {
        setParcelY(216); // Drop into crate chute
        if (targetNode.code === 'M' || targetNode.code === 'X') {
          setWorkerActive(true);
        }
      }
    }, 2950);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [latestParcel?.event_id]);

  useEffect(() => {
    if (step >= 4 && targetNode) {
      setParcelX(targetNode.x);
      if (step === 5) {
        setParcelY(216);
        if (targetNode.code === 'M' || targetNode.code === 'X') {
          setWorkerActive(true);
        }
      }
    }
  }, [targetNode?.x, targetNode?.code, step]);

  const ir = station.ir || {};
  const needsHuman = workerActive && (targetBin === 'M' || targetBin === 'X');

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
          const active = step === s;
          const done = step > s;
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

      {/* Large Dynamic SVG Stage */}
      <div className="w-full overflow-x-auto rounded-xl bg-slate-900/60 border border-slate-800/80 p-2">
        <svg viewBox="0 0 1120 330" className="w-full min-w-[780px] h-72 sm:h-80">
          {/* Overhead Camera Gantry */}
          <rect x="155" y="18" width="90" height="44" rx="10" fill={step === 2 || step === 3 ? '#78350f' : '#1e293b'} stroke={step === 2 || step === 3 ? '#fbbf24' : '#475569'} strokeWidth="2" />
          <text x="200" y="38" textAnchor="middle" fill="#fbbf24" fontSize="11" fontWeight="700">CAMERA</text>
          <text x="200" y="53" textAnchor="middle" fill="#cbd5e1" fontSize="9.5">QR + RapidOCR</text>
          {(step === 2 || step === 3) && (
            <polygon points="182,62 218,62 248,148 152,148" fill="rgba(251, 191, 36, 0.16)" stroke="rgba(251,191,36,0.45)" strokeDasharray="4 4" />
          )}

          {/* IR1 Entry Sensor */}
          <rect x="48" y="88" width="74" height="32" rx="7" fill={step === 1 ? '#064e3b' : '#0f172a'} stroke="#10b981" strokeWidth="1.8" />
          <text x="85" y="108" textAnchor="middle" fill="#34d399" fontSize="11" fontWeight="700">IR1 Entry</text>
          <line x1="85" y1="120" x2="85" y2="148" stroke="#10b981" strokeDasharray="3 3" />

          {/* Main Conveyor Belt Track */}
          <rect x="35" y="148" width="1050" height="44" rx="22" fill="#0f172a" stroke="#334155" strokeWidth="2.5" />
          <line
            x1="55"
            y1="170"
            x2="1065"
            y2="170"
            stroke="#38bdf8"
            strokeWidth="3.5"
            strokeDasharray="16 14"
            className={running ? 'belt-dash-flow' : ''}
            style={{ '--belt-dur': beltDuration } as CSSProperties}
          />

          {/* Dynamic Zone Chutes & Diverters */}
          {crateNodes.map((n) => {
            const isTarget = targetBin === n.code && step >= 4;
            const full = n.count >= n.capacity;
            const nearFull = n.count >= Math.floor(n.capacity * 0.8);
            const crateStroke = full ? '#ef4444' : nearFull ? '#f59e0b' : isTarget ? n.color : '#334155';
            const fillPct = Math.min(1, n.count / Math.max(n.capacity, 1));
            return (
              <g key={n.code}>
                {/* Diverter Gate */}
                <rect x={n.x - 36} y="92" width="72" height="28" rx="6" fill="#0f172a" stroke={isTarget ? n.color : '#475569'} strokeWidth="1.5" />
                <text x={n.x} y="110" textAnchor="middle" fill={isTarget ? n.color : '#94a3b8'} fontSize="10" fontWeight="700">
                  {n.code === 'M' || n.code === 'X' ? 'IR5' : `IR_${n.code}`}
                </text>
                <line x1={n.x} y1="120" x2={n.x} y2="148" stroke={isTarget ? n.color : '#334155'} strokeWidth={isTarget ? 2.5 : 1.5} strokeDasharray="3 3" />

                {/* Chute Drop Arrow */}
                <line x1={n.x} y1="192" x2={n.x} y2="220" stroke={isTarget ? n.color : '#334155'} strokeWidth={isTarget ? 3 : 1.5} />

                {/* Crate Box */}
                <rect x={n.x - 52} y="220" width="104" height="74" rx="10" fill={isTarget ? '#1e293b' : '#0f172a'} stroke={crateStroke} strokeWidth={isTarget || full ? 2.5 : 1.5} />
                {/* Fill bar inside crate */}
                <rect x={n.x - 44} y={286 - Math.round(fillPct * 14)} width="88" height={Math.max(4, Math.round(fillPct * 14))} rx="3" fill={full ? '#ef4444' : nearFull ? '#f59e0b' : n.color} opacity="0.7" />
                <text x={n.x} y="241" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="700">{n.label}</text>
                <text x={n.x} y="256" textAnchor="middle" fill="#94a3b8" fontSize="9.5">{n.sub}</text>
                <text x={n.x} y="272" textAnchor="middle" fill={full ? '#fca5a5' : n.color} fontSize="11" fontWeight="700">
                  {n.count}/{n.capacity}
                </text>
              </g>
            );
          })}

          {/* Animated Human Operator Pickup for Manual M & Exception X */}
          {needsHuman && targetNode && (
            <g
              style={{
                transform: `translate(${targetNode.x + 58}px, 224px)`,
                transition: 'transform 650ms ease-out',
              }}
            >
              {/* Operator Badge */}
              <rect x="-24" y="-26" width="84" height="20" rx="6" fill="#fef3c7" stroke="#f59e0b" />
              <text x="18" y="-12" textAnchor="middle" fill="#92400e" fontSize="9.5" fontWeight="700">
                Operator Pickup
              </text>
              {/* Head */}
              <circle cx="14" cy="12" r="9" fill="#fde68a" stroke="#f59e0b" strokeWidth="1.5" />
              {/* Safety Vest Body */}
              <rect x="4" y="23" width="20" height="26" rx="5" fill="#f97316" />
              {/* Reaching Arm toward crate */}
              <line x1="4" y1="30" x2="-22" y2="20" stroke="#fde68a" strokeWidth="4" strokeLinecap="round" />
              {/* Legs */}
              <line x1="10" y1="49" x2="8" y2="66" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
              <line x1="18" y1="49" x2="20" y2="66" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
            </g>
          )}

          {/* Moving Parcel Box */}
          {latestParcel && (
            <g
              style={{
                transform: `translate(${parcelX - 30}px, ${parcelY}px)`,
                transition: instantReset ? 'none' : 'transform 850ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <rect
                width="60"
                height="36"
                rx="6"
                fill={latestParcel.ml_recovered ? '#8b5cf6' : targetBin === 'X' ? '#f43f5e' : targetBin === 'M' ? '#f59e0b' : '#d97706'}
                stroke="#fef3c7"
                strokeWidth="2"
              />
              <rect x="6" y="6" width="48" height="10" rx="2" fill="#fffbeb" opacity="0.9" />
              <text x="30" y="13.5" textAnchor="middle" fill="#0f172a" fontSize="8" fontWeight="800">
                {latestParcel.pin || 'SCAN'}
              </text>
              <text x="30" y="29" textAnchor="middle" fill="#fffbeb" fontSize="9.5" fontWeight="700">
                #{latestParcel.seq ?? ''} {targetBin ? `→ ${targetBin}` : ''}
              </text>
            </g>
          )}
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
