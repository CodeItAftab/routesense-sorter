import { Cpu, Gauge, Radio, Ruler, Wifi } from 'lucide-react';
import type { StationState } from '../types';

interface Props {
  station: StationState | null;
}

export function MachineView({ station }: Props) {
  if (!station) {
    return (
      <div className="rounded-xl bg-white border border-slate-200/80 p-8 text-xs text-slate-400">
        Loading station telemetry...
      </div>
    );
  }

  const ir = station.ir || {};
  const distances = station.bin_distances_m || { IR1: 0, CAMERA: 0.3, A: 1.2, B: 2.0, C: 2.8, D: 3.6, M: 4.4, X: 5.2 };
  const sensors = [
    { key: 'ir1', name: 'IR1 — Entry Trigger', dist: `${distances.IR1 ?? 0}m` },
    { key: 'ir_a', name: 'IR_A — Zone A Diverter', dist: `${distances.A ?? 1.2}m` },
    { key: 'ir_b', name: 'IR_B — Zone B Diverter', dist: `${distances.B ?? 2.0}m` },
    { key: 'ir_c', name: 'IR_C — Zone C Diverter', dist: `${distances.C ?? 2.8}m` },
    { key: 'ir_d', name: 'IR_D — Zone D Diverter', dist: `${distances.D ?? 3.6}m` },
    { key: 'ir5', name: 'IR5 — Manual / Exception Catch', dist: `${distances.X ?? 5.2}m` },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Machine &amp; Sensor Diagnostics</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Live ESP32 hardware health, optical IR sensors, power supply, and conveyor track geometry
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Belt Motor</span>
            <Gauge className="h-4 w-4 text-amber-500" />
          </div>
          <div className="font-mono-num text-2xl font-semibold text-slate-900 mt-2">
            {station.belt?.running ? `${station.belt?.speed_pct ?? 60}%` : 'STOPPED'}
          </div>
          <div className="text-xs text-slate-400 mt-1">{station.estop ? 'E-Stop Engaged' : 'E-Stop Released'}</div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Supply Voltage</span>
            <Cpu className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="font-mono-num text-2xl font-semibold text-slate-900 mt-2">
            {station.supply_v ? `${Number(station.supply_v).toFixed(2)} V` : '12.00 V'}
          </div>
          <div className="text-xs text-slate-400 mt-1">Min threshold: 10.8 V</div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Wi-Fi Signal</span>
            <Wifi className="h-4 w-4 text-violet-500" />
          </div>
          <div className="font-mono-num text-2xl font-semibold text-slate-900 mt-2">{station.wifi_rssi ?? -60} dBm</div>
          <div className="text-xs text-slate-400 mt-1">AWS IoT Core TLS 1.2</div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Heartbeat State</span>
            <Radio className="h-4 w-4 text-sky-500" />
          </div>
          <div className="font-mono-num text-2xl font-semibold text-slate-900 mt-2">{station.online ? 'ONLINE' : 'OFFLINE'}</div>
          <div className="text-xs text-slate-400 mt-1">Mode: {station.state}</div>
        </div>
      </div>

      <div className="rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Optical IR Track Sensors</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {sensors.map((s) => {
            const info = ir[s.key] || {};
            const blocked = Number(info.blocked_s || 0);
            const active = Number(info.level || 0) > 0;
            return (
              <div key={s.key} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-slate-900">{s.name}</span>
                  <span className={`h-2.5 w-2.5 rounded-full ${blocked > 5 ? 'bg-rose-500' : active ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                </div>
                <div className="text-xs text-slate-500">Position: {s.dist} from IR1</div>
                <div className="font-mono-num text-xs text-slate-700 mt-1">Blocked: {blocked.toFixed(1)}s</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
          <Ruler className="h-4 w-4 text-slate-500" /> Conveyor Bin Separation Geometry
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
          {Object.entries(distances).map(([k, v]) => (
            <div key={k} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-center">
              <div className="text-slate-500 font-medium">{k}</div>
              <div className="font-mono-num text-base font-semibold text-slate-900 mt-0.5">{v} m</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
