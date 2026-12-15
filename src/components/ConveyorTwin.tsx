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

interface ActiveParcelState {
  event_id: string;
  seq?: number;
  pin?: string;
  decided_bin?: string;
  ml_recovered?: boolean;
  step: StageStep;
}

const STAGE_PILLS: Array<{ step: StageStep; label: string }> = [
  { step: 1, label: 'IR1 Entry' },
  { step: 2, label: 'Camera Capture' },
  { step: 3, label: 'QR + OCR + ML' },
  { step: 4, label: 'Belt Travel & Diverter' },
  { step: 5, label: 'Crate Drop' },
];

const ENTRY_X = 58;
const CAMERA_X = 185;
const BELT_Y = 104; // top of parcel sitting on belt (parcel height = 32 -> bottom at 136)
const CHUTE_DROP_Y = 172;

export function ConveyorTwin({ station, bins, latestParcel, recentParcels = [], meanDecisionMs }: Props) {
  const running = Boolean(station.online && station.belt?.running && !station.estop);
  const speedMps = running ? Number(latestParcel?.belt_speed_mps ?? 0.12) : 0;
  const speedPct = running ? Number(station.belt?.speed_pct ?? 60) : 0;
  const beltDuration = running ? `${Math.max(0.45, 0.24 / Math.max(speedMps, 0.04)).toFixed(2)}s` : '0s';

  const crateNodes = useMemo(() => {
    const autoBins = bins.filter((b) => b.bin !== 'M' && b.bin !== 'X').map((b) => b.bin);
    const ordered = [...(autoBins.length ? autoBins : ['A', 'B', 'C', 'D']), 'M', 'X'];
    const startX = 320;
    const endX = 1015;
    const stepX = ordered.length > 1 ? (endX - startX) / (ordered.length - 1) : 140;
    return ordered.map((code, idx) => {
      const bObj = bins.find((b) => b.bin === code);
      const isM = code === 'M';
      const isX = code === 'X';
      return {
        code,
        x: Math.round(startX + idx * stepX),
        label: isM ? 'Manual M' : isX ? 'Except X' : `Zone ${code}`,
        sub: isM ? 'Fragile Pickup' : isX ? 'Human Review' : 'Auto Chute',
        count: bObj?.count ?? 0,
        capacity: bObj?.capacity ?? 25,
        color: isX ? '#f43f5e' : isM ? '#f59e0b' : '#38bdf8',
      };
    });
  }, [bins]);

  const crateNodesRef = useRef(crateNodes);
  crateNodesRef.current = crateNodes;

  const [activeParcel, setActiveParcel] = useState<ActiveParcelState | null>(null);
  const activeMetaRef = useRef<ActiveParcelState | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());

  // Smooth 60fps physics state (mutated in rAF, applied directly to SVG <g> ref)
  const parcelGroupRef = useRef<SVGGElement | null>(null);
  const physRef = useRef<{
    eventId: string | null;
    x: number;
    y: number;
    opacity: number;
    phase: 'IDLE' | 'TO_CAMERA' | 'SCANNING' | 'TO_CHUTE' | 'DROPPING' | 'DONE';
    scanTimerMs: number;
    dropProgress: number;
    lastTs: number;
  }>({
    eventId: null,
    x: ENTRY_X,
    y: BELT_Y,
    opacity: 0,
    phase: 'IDLE',
    scanTimerMs: 0,
    dropProgress: 0,
    lastTs: 0,
  });

  // Reset cleanly when station goes offline/stopped after allowing drop
  useEffect(() => {
    if (!running) {
      const t = setTimeout(() => {
        activeMetaRef.current = null;
        setActiveParcel(null);
        physRef.current.phase = 'IDLE';
        physRef.current.opacity = 0;
        if (parcelGroupRef.current) {
          parcelGroupRef.current.style.opacity = '0';
        }
      }, 2400);
      return () => clearTimeout(t);
    }
  }, [running]);

  // Spawn or update parcel metadata without resetting continuous physics position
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

    const curr = activeMetaRef.current;
    if (curr && curr.event_id === newest.event_id) {
      if (newest.pin !== curr.pin || newest.decided_bin !== curr.decided_bin || newest.ml_recovered !== curr.ml_recovered) {
        const updated: ActiveParcelState = {
          ...curr,
          pin: newest.pin ?? curr.pin,
          decided_bin: newest.decided_bin ?? curr.decided_bin,
          ml_recovered: newest.ml_recovered ?? curr.ml_recovered,
        };
        activeMetaRef.current = updated;
        setActiveParcel(updated);
      }
      return;
    }

    // Check if an older in-flight parcel got updated in recentParcels
    if (curr) {
      const match = incoming.find((x) => x.event_id === curr.event_id);
      if (match && match.decided_bin && !curr.decided_bin) {
        const updated: ActiveParcelState = {
          ...curr,
          pin: match.pin ?? curr.pin,
          decided_bin: match.decided_bin ?? curr.decided_bin,
          ml_recovered: match.ml_recovered ?? curr.ml_recovered,
        };
        activeMetaRef.current = updated;
        setActiveParcel(updated);
      }
    }

    if (!seenIdsRef.current.has(newest.event_id)) {
      seenIdsRef.current.add(newest.event_id);
      const fresh: ActiveParcelState = {
        event_id: newest.event_id,
        seq: newest.seq,
        pin: newest.pin,
        decided_bin: newest.decided_bin,
        ml_recovered: newest.ml_recovered,
        step: 1,
      };
      activeMetaRef.current = fresh;
      setActiveParcel(fresh);

      physRef.current = {
        eventId: newest.event_id,
        x: ENTRY_X,
        y: BELT_Y,
        opacity: 1,
        phase: 'TO_CAMERA',
        scanTimerMs: 0,
        dropProgress: 0,
        lastTs: performance.now(),
      };
    }
  }, [recentParcels, latestParcel, running]);

  // Continuous 60fps conveyor physics loop
  useEffect(() => {
    let rafId = 0;

    const setStepIfChanged = (nextStep: StageStep) => {
      const curr = activeMetaRef.current;
      if (curr && curr.step !== nextStep) {
        const updated = { ...curr, step: nextStep };
        activeMetaRef.current = updated;
        setActiveParcel(updated);
      }
    };

    const tick = (now: number) => {
      const ph = physRef.current;
      const meta = activeMetaRef.current;

      if (meta && ph.eventId === meta.event_id && ph.phase !== 'IDLE' && ph.phase !== 'DONE') {
        const dt = Math.min(0.05, Math.max(0.001, (now - (ph.lastTs || now)) / 1000));
        ph.lastTs = now;

        // Belt visual speed in SVG px/sec (~290 px/s feels crisp and realistic across 1000px)
        const beltPxPerSec = 290;

        if (ph.phase === 'TO_CAMERA') {
          ph.x += beltPxPerSec * dt;
          if (ph.x >= CAMERA_X) {
            ph.x = CAMERA_X;
            ph.phase = 'SCANNING';
            ph.scanTimerMs = 0;
            setStepIfChanged(2);
          }
        } else if (ph.phase === 'SCANNING') {
          ph.scanTimerMs += dt * 1000;
          if (ph.scanTimerMs >= 260) {
            setStepIfChanged(3);
          }
          // Wait smoothly under camera laser until cloud decision arrives (min 520ms scan)
          if (ph.scanTimerMs >= 520 && meta.decided_bin) {
            ph.phase = 'TO_CHUTE';
            setStepIfChanged(4);
          }
        } else if (ph.phase === 'TO_CHUTE') {
          const targetNode = crateNodesRef.current.find((n) => n.code === meta.decided_bin);
          const targetX = targetNode ? targetNode.x : CAMERA_X + 140;
          ph.x += beltPxPerSec * dt;
          if (ph.x >= targetX) {
            ph.x = targetX;
            ph.phase = 'DROPPING';
            ph.dropProgress = 0;
            setStepIfChanged(5);
          }
        } else if (ph.phase === 'DROPPING') {
          ph.dropProgress = Math.min(1, ph.dropProgress + dt * 2.1);
          const ease = 1 - Math.pow(1 - ph.dropProgress, 2);
          ph.y = BELT_Y + (CHUTE_DROP_Y - BELT_Y) * ease;
          ph.opacity = ph.dropProgress > 0.72 ? Math.max(0.15, 1 - (ph.dropProgress - 0.72) * 3.0) : 1;
          if (ph.dropProgress >= 1) {
            ph.phase = 'DONE';
          }
        }

        if (parcelGroupRef.current) {
          parcelGroupRef.current.style.transform = `translate3d(${(ph.x - 28).toFixed(1)}px, ${ph.y.toFixed(1)}px, 0)`;
          parcelGroupRef.current.style.opacity = String(ph.opacity);
        }
      } else {
        ph.lastTs = now;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const leadStep: StageStep = activeParcel?.step ?? 1;
  const humanTargetNode = crateNodes.find(
    (n) => (n.code === 'M' || n.code === 'X') && activeParcel && activeParcel.step >= 4 && activeParcel.decided_bin === n.code
  );
  const needsHuman = Boolean(humanTargetNode);
  const activeTargetBin = activeParcel && activeParcel.step >= 4 ? activeParcel.decided_bin : undefined;

  return (
    <div className="rounded-2xl bg-slate-950 text-white border border-slate-800 p-5 shadow-md overflow-hidden flex flex-col gap-3.5">
      {/* Header Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              station.estop ? 'bg-rose-500 animate-ping' : running ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
            }`}
          />
          <div>
            <h2 className="text-base font-semibold tracking-tight">Live Interactive Conveyor Digital Twin</h2>
            <p className="text-xs text-slate-400">
              {station.estop
                ? 'Emergency Stop Engaged — Belt Halted'
                : running
                  ? `Active Track • ${speedMps.toFixed(2)} m/s (${speedPct}%) • Continuous 5.2m Sortation`
                  : station.online
                    ? 'Belt Paused (Idle or Crate Full)'
                    : 'Station Offline — Start Simulator to Stream Parcels'}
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

      {/* Clean Single-Row Stage Progress Pill Bar (No Clutter) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {STAGE_PILLS.map((st, i) => {
            const active = Boolean(activeParcel) && leadStep === st.step;
            const done = Boolean(activeParcel) && leadStep > st.step;
            return (
              <div key={st.step} className="flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/50'
                      : done
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'text-slate-400 bg-slate-950/60 border border-slate-800'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-sky-400 animate-ping' : done ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                  {st.label}
                </span>
                {i < STAGE_PILLS.length - 1 && <span className="text-slate-600 text-xs">›</span>}
              </div>
            );
          })}
        </div>
        {activeParcel && (
          <div className="text-[11px] font-mono text-slate-300">
            Parcel <span className="text-amber-300 font-semibold">#{activeParcel.seq ?? ''}</span>
            {activeParcel.pin ? ` • PIN ${activeParcel.pin}` : ''}
            {activeParcel.decided_bin ? ` → Crate ${activeParcel.decided_bin}` : ' • Scanning...'}
          </div>
        )}
      </div>

      {/* Uncluttered Industrial SCADA SVG Track */}
      <div className="w-full overflow-x-auto rounded-xl bg-[#070d19] border border-slate-800/90 p-2">
        <svg viewBox="0 0 1100 250" className="w-full min-w-[780px] h-56 sm:h-64">
          <defs>
            <linearGradient id="beltGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="50%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#020617" />
            </linearGradient>
            <linearGradient id="railGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#64748b" />
              <stop offset="50%" stopColor="#334155" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
            <linearGradient id="crateGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#162032" />
              <stop offset="100%" stopColor="#0b1220" />
            </linearGradient>
          </defs>

          {/* Subtle Track Grid Lines */}
          <line x1="20" y1="158" x2="1080" y2="158" stroke="#1e293b" strokeWidth="1" strokeDasharray="4 6" />

          {/* Overhead Camera Gantry Arch */}
          <path d="M 146 112 L 146 30 Q 146 16 160 16 L 210 16 Q 224 16 224 30 L 224 112" fill="none" stroke="#475569" strokeWidth="4" />
          <rect
            x="136"
            y="8"
            width="98"
            height="34"
            rx="8"
            fill={leadStep === 2 || leadStep === 3 ? '#78350f' : '#1e293b'}
            stroke={leadStep === 2 || leadStep === 3 ? '#fbbf24' : '#64748b'}
            strokeWidth="1.8"
          />
          <circle cx="152" cy="25" r="3.5" fill={leadStep === 2 || leadStep === 3 ? '#fbbf24' : '#475569'} />
          <text x="190" y="24" textAnchor="middle" fill="#fbbf24" fontSize="11" fontWeight="700">CAMERA</text>
          <text x="190" y="36" textAnchor="middle" fill="#cbd5e1" fontSize="9">QR + RapidOCR</text>
          {(leadStep === 2 || leadStep === 3) && activeParcel && (
            <polygon points="164,42 206,42 224,112 146,112" fill="rgba(251, 191, 36, 0.16)" stroke="rgba(251,191,36,0.45)" strokeDasharray="3 3" />
          )}

          {/* IR1 Entry Sensor */}
          <rect x="24" y="54" width="68" height="24" rx="6" fill={leadStep === 1 && activeParcel ? '#064e3b' : '#0f172a'} stroke="#10b981" strokeWidth="1.6" />
          <text x="58" y="70" textAnchor="middle" fill="#34d399" fontSize="10.5" fontWeight="700">IR1 Entry</text>
          <line x1="58" y1="78" x2="58" y2="112" stroke="#10b981" strokeWidth="1.5" strokeDasharray="3 3" />

          {/* Main Conveyor Belt Frame & Rollers */}
          <rect x="14" y="110" width="1072" height="44" rx="22" fill="url(#railGrad)" />
          <rect x="20" y="115" width="1060" height="34" rx="17" fill="url(#beltGrad)" stroke="#475569" strokeWidth="1.2" />
          <circle cx="38" cy="132" r="10" fill="#334155" stroke="#94a3b8" strokeWidth="1.8" />
          <circle cx="1062" cy="132" r="10" fill="#334155" stroke="#94a3b8" strokeWidth="1.8" />
          <line
            x1="54"
            y1="132"
            x2="1046"
            y2="132"
            stroke={running ? '#38bdf8' : '#475569'}
            strokeWidth="3.5"
            strokeDasharray="14 14"
            className={running ? 'belt-dash-flow' : ''}
            style={{ '--belt-dur': beltDuration } as CSSProperties}
          />

          {/* Dynamic Zone Chutes & Diverter Arms */}
          {crateNodes.map((n) => {
            const isM = n.code === 'M';
            const isTarget = activeTargetBin === n.code;
            const full = n.count >= n.capacity;
            const nearFull = n.count >= Math.floor(n.capacity * 0.8);
            const crateStroke = full ? '#ef4444' : nearFull ? '#f59e0b' : isTarget ? n.color : '#334155';
            const fillPct = Math.min(1, n.count / Math.max(n.capacity, 1));
            return (
              <g key={n.code}>
                {/* Minimal Zone IR Indicator */}
                <circle cx={n.x} cy="100" r="3.5" fill={isTarget ? n.color : '#475569'} />
                <text x={n.x} y="90" textAnchor="middle" fill={isTarget ? n.color : '#64748b'} fontSize="9.5" fontWeight="600">
                  {n.code === 'M' || n.code === 'X' ? 'IR5' : `IR-${n.code}`}
                </text>

                {/* Animated Diverter Gate */}
                <line
                  x1={n.x - 18}
                  y1="118"
                  x2={isTarget ? n.x + 12 : n.x - 2}
                  y2={isTarget ? 146 : 118}
                  stroke={isTarget ? n.color : '#475569'}
                  strokeWidth={isTarget ? 4.5 : 2.5}
                  strokeLinecap="round"
                  style={{ transition: 'all 260ms ease-out' }}
                />

                {/* Chute Slide */}
                <path
                  d={`M ${n.x - 12} 154 L ${n.x - 20} 174 L ${n.x + 20} 174 L ${n.x + 12} 154 Z`}
                  fill={isTarget ? 'rgba(56,189,248,0.18)' : '#111827'}
                  stroke={isTarget ? n.color : '#334155'}
                  strokeWidth="1.2"
                />

                {/* Clean Crate Card */}
                <rect
                  x={n.x - 50}
                  y="174"
                  width="100"
                  height="66"
                  rx="9"
                  fill={isTarget ? '#1e293b' : 'url(#crateGrad)'}
                  stroke={isM ? (isTarget ? n.color : '#334155') : crateStroke}
                  strokeWidth={isTarget || (!isM && full) ? 2.2 : 1.3}
                />
                {!isM && (
                  <rect
                    x={n.x - 42}
                    y={234 - Math.round(fillPct * 10)}
                    width="84"
                    height={Math.max(4, Math.round(fillPct * 10))}
                    rx="2.5"
                    fill={full ? '#ef4444' : nearFull ? '#f59e0b' : n.color}
                    opacity="0.85"
                  />
                )}
                <text x={n.x} y="193" textAnchor="middle" fill="#f8fafc" fontSize="12.5" fontWeight="700">{n.label}</text>
                <text x={n.x} y="208" textAnchor="middle" fill="#94a3b8" fontSize="9.5">{n.sub}</text>
                <text x={n.x} y="224" textAnchor="middle" fill={!isM && full ? '#fca5a5' : n.color} fontSize="11.5" fontWeight="700">
                  {isM ? `${n.count} handled` : `${n.count}/${n.capacity}`}
                </text>
              </g>
            );
          })}

          {/* Animated Human Operator Pickup for Manual M & Exception X */}
          {needsHuman && humanTargetNode && (
            <g
              style={{
                transform: `translate(${Math.min(1035, humanTargetNode.x + 52)}px, 174px)`,
                transition: 'transform 550ms ease-out',
              }}
            >
              <rect x="-24" y="-22" width="68" height="16" rx="4" fill="#fef3c7" stroke="#f59e0b" />
              <text x="10" y="-10" textAnchor="middle" fill="#92400e" fontSize="9" fontWeight="700">Pickup</text>
              <circle cx="10" cy="10" r="7.5" fill="#fde68a" stroke="#f59e0b" strokeWidth="1.5" />
              <rect x="2" y="19" width="16" height="20" rx="4" fill="#f97316" />
              <line x1="2" y1="25" x2="-16" y2="17" stroke="#fde68a" strokeWidth="3" strokeLinecap="round" />
              <line x1="7" y1="39" x2="5" y2="54" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
              <line x1="13" y1="39" x2="15" y2="54" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
            </g>
          )}

          {/* Continuous 60fps Parcel Group (Driven Directly via requestAnimationFrame Ref) */}
          {activeParcel && (
            <g ref={parcelGroupRef} style={{ transform: `translate3d(${ENTRY_X - 28}px, ${BELT_Y}px, 0)` }}>
              <rect
                width="56"
                height="32"
                rx="6"
                fill={
                  activeParcel.ml_recovered
                    ? '#8b5cf6'
                    : activeParcel.decided_bin === 'X'
                      ? '#f43f5e'
                      : activeParcel.decided_bin === 'M'
                        ? '#f59e0b'
                        : '#d97706'
                }
                stroke="#fef3c7"
                strokeWidth="1.8"
              />
              <rect x="5" y="4" width="46" height="10" rx="2" fill="#fffbeb" opacity="0.94" />
              <text x="28" y="12" textAnchor="middle" fill="#0f172a" fontSize="8.5" fontWeight="800">
                {activeParcel.pin || 'SCAN'}
              </text>
              <text x="28" y="25.5" textAnchor="middle" fill="#fffbeb" fontSize="9" fontWeight="700">
                #{activeParcel.seq ?? ''} {activeParcel.decided_bin ? `→ ${activeParcel.decided_bin}` : ''}
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Live Parcel Context Footer */}
      {latestParcel && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-semibold text-sky-400">{latestParcel.awb || latestParcel.event_id}</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-200 font-medium">{latestParcel.product_name || 'Parcel'}</span>
            {latestParcel.company && (
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">{latestParcel.company}</span>
            )}
            {latestParcel.ml_recovered && (
              <span className="rounded bg-violet-500/20 border border-violet-400/40 px-2 py-0.5 text-[11px] font-semibold text-violet-300">
                Smart Recovery
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            {needsHuman && (
              <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                <UserCheck className="h-3.5 w-3.5" /> Operator Pickup Required
              </span>
            )}
            <span className="text-slate-400">{latestParcel.matched_rule || 'Processing...'}</span>
          </div>
        </div>
      )}
    </div>
  );
}
