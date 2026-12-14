import { Cpu, Gauge, Radio, Ruler, Wifi } from 'lucide-react';
import type { StationState } from '../types';

interface Props {
  station: StationState | null;
}

export function MachineView({ station }: Props) {
  if (!station) {
    return <div className="rounded-2xl bg-white border border-slate-200 p-8 text-xs text-slate-400">Loading station telemetry...</div>;
  }

  const ir = station.ir || {};
  const distances = station.bin_distances_m || { IR1: 0, CAMERA: 0.3, A: 1.2, B: 2.2, M: 3.2, X: 4.0 };
  const sensors = [
    { key: 'ir1', name: 'IR1 — Entry Trigger', dist: `${distances.IR1}m` },
    { key: 'ir4a', name: 'IR4A — Crate A Diverter', dist: `${distances.A}m` },
    { key: 'ir4b', name: 'IR4B — Crate B Diverter', dist: `${distances.B}m` },
    { key: 'ir5', name: 'IR5 — Manual/Exception Catch', dist: `${distances.X}m` },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Machine & Sensor Diagnostics</h1>
        <p className="text-xs text-slate-500">Live ESP32 hardware health, all 4 IR sensors, power supply, and conveyor geometry</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500"><Gauge className="h-4 w-4 text-amber-500" /> Belt Motor</div>
          <div className="font-mono-num text-xl font-bold text-slate-900 mt-2">
            {station.belt?.running ? `${station.belt?.speed_pct ?? 60}%` : 'STOPPED'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">{station.estop ? 'E-Stop Engaged' : 'E-Stop Released'}</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500"><Cpu className="h-4 w-4 text-emerald-500" /> Supply Voltage</div>
          <div className="font-mono-num text-xl font-bold text-slate-900 mt-2">
            {station.supply_v ? `${Number(station.supply_v).toFixed(2)} V` : '12.00 V'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Min threshold: 10.8 V</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500"><Wifi className="h-4 w-4 text-violet-500" /> Wi-Fi RSSI</div>
          <div className="font-mono-num text-xl font-bold text-slate-900 mt-2">{station.wifi_rssi ?? -60} dBm</div>
          <div className="text-[11px] text-slate-400 mt-1">AWS IoT Core TLS 1.2</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500"><Radio className="h-4 w-4 text-sky-500" /> Heartbeat State</div>
          <div className="font-mono-num text-xl font-bold text-slate-900 mt-2">{station.online ? 'ONLINE' : 'OFFLINE'}</div>
          <div className="text-[11px] text-slate-400 mt-1">State: {station.state}</div>
        </div>
      </div>

      {/* All 4 IR Sensors Grid */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">All 4 IR Optical Sensors</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {sensors.map((s) => {
            const info = ir[s.key] || {};
            const blocked = Number(info.blocked_s || 0);
            const active = Number(info.level || 0) > 0;
            return (
              <div key={s.key} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-slate-900">{s.name}</span>
                  <span className={`h-2.5 w-2.5 rounded-full ${blocked > 5 ? 'bg-rose-500' : active ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                </div>
                <div className="text-[11px] text-slate-500">Position: {s.dist} from IR1</div>
                <div className="font-mono-num text-xs text-slate-700 mt-1">Blocked: {blocked.toFixed(1)}s</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Physical Bin Separation Geometry */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-2">
          <Ruler className="h-4 w-4 text-slate-600" /> Conveyor Bin Separation Geometry
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 text-xs">
          {Object.entries(distances).map(([k, v]) => (
            <div key={k} className="rounded-xl border border-slate-200 p-3 text-center">
              <div className="text-slate-400 font-medium">{k}</div>
              <div className="font-mono-num text-base font-bold text-slate-900 mt-0.5">{v} m</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
