import { useEffect, useState } from 'react';
import { Gauge, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../api';
import type { PinZoneEntry, SettingsResponse } from '../types';

interface Props {
  settings: SettingsResponse | null;
  token: string;
  stationId: string;
  onRefresh: () => void;
}

export function SettingsView({ settings, token, stationId, onRefresh }: Props) {
  const [thresholds, setThresholds] = useState<Record<string, any>>({});
  const [newPin, setNewPin] = useState('');
  const [newZone, setNewZone] = useState('South-A');
  const [newBin, setNewBin] = useState('A');
  const [newCity, setNewCity] = useState('');
  const [newLoc, setNewLoc] = useState('');
  const [newState, setNewState] = useState('IN-KA');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (settings?.thresholds) setThresholds(settings.thresholds);
  }, [settings]);

  const saveThresholds = async () => {
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      await api.updateSettings(token, stationId, thresholds);
      setMsg('Live settings applied: Crate capacities synced, belt speed updated, and broadcast to all stations.');
      onRefresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const addPin = async () => {
    if (!newPin.trim()) return;
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      await api.upsertPinZone(token, {
        pin: newPin.trim(),
        zone: newZone.trim() || 'Custom-Z',
        bin: newBin.trim().toUpperCase() || 'A',
        city: newCity.trim(),
        state: newState.trim() || 'IN-KA',
        locality: newLoc.trim(),
      });
      setNewPin('');
      setNewCity('');
      setNewLoc('');
      setMsg(`Dynamic zone & PIN ${newPin.trim()} saved — active routing table updated in real time.`);
      onRefresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to save PIN zone');
    } finally {
      setSaving(false);
    }
  };

  const deletePin = async (entry: PinZoneEntry) => {
    setSaving(true);
    setErr(null);
    try {
      await api.upsertPinZone(token, { ...entry, delete: true });
      setMsg(`Removed PIN ${entry.pin}`);
      onRefresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to delete PIN');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Manager Settings &amp; Zone Routing Map</h1>
        <p className="text-sm text-slate-500 mt-0.5">All changes apply in real time to DynamoDB, MQTT belt control, and live routing</p>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-700 font-medium">{msg}</div>}
      {err && <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 font-medium">{err}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Live Operational & Machine Settings */}
        <div className="rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Real-Time Station &amp; Threshold Controls</h3>
            <button
              disabled={saving}
              onClick={saveThresholds}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 text-white px-3.5 py-1.5 text-xs font-medium hover:bg-slate-800 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" /> Apply Live
            </button>
          </div>

          {/* Live Belt Speed Slider */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <Gauge className="h-3.5 w-3.5 text-sky-600" /> Target Belt Speed (%)
              </span>
              <span className="font-mono font-bold text-slate-900">{thresholds.belt_speed_pct ?? 60}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={Number(thresholds.belt_speed_pct ?? 60)}
              onChange={(e) => setThresholds((prev) => ({ ...prev, belt_speed_pct: Number(e.target.value) }))}
              className="w-full accent-slate-900"
            />
          </div>

          {/* Self-Learning ML Auto-Recovery Toggle */}
          <label className="flex items-center justify-between rounded-xl bg-violet-50 border border-violet-200 p-3 cursor-pointer">
            <div className="flex items-center gap-2 text-xs">
              <Sparkles className="h-4 w-4 text-violet-600" />
              <div>
                <div className="font-semibold text-violet-950">Self-Learning ML Auto-Recovery</div>
                <div className="text-[11px] text-violet-700">Automatically recover noisy/damaged OCR labels using learned weights</div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={thresholds.ml_auto_recover !== false}
              onChange={(e) => setThresholds((prev) => ({ ...prev, ml_auto_recover: e.target.checked }))}
              className="h-4 w-4 accent-violet-600"
            />
          </label>

          <div className="grid grid-cols-2 gap-3 text-xs">
            {[
              { key: 'bin_capacity', label: 'Crate Capacity (parcels)' },
              { key: 'bin_warn_pct', label: 'Near-Full Alert (0.80 = 80%)' },
              { key: 'ocr_min_conf', label: 'Min OCR Confidence (0-1)' },
              { key: 'min_belt_gap_s', label: 'Min Belt Gap (s)' },
              { key: 'max_belt_gap_s', label: 'Max Belt Gap (s)' },
              { key: 'exception_spike_pct', label: 'Exception Spike Alert (0-1)' },
            ].map((f) => (
              <label key={f.key} className="space-y-1">
                <span className="text-slate-500 block">{f.label}</span>
                <input
                  type="number"
                  step="any"
                  value={thresholds[f.key] ?? ''}
                  onChange={(e) => setThresholds((prev) => ({ ...prev, [f.key]: Number(e.target.value) }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Dynamic PIN -> Zone/Crate Manager */}
        <div className="rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Dynamic PIN-to-Zone &amp; Crate Map</h3>
            <p className="text-xs text-slate-500">Add or update Bengaluru PIN codes and their assigned dispatch crates in real time</p>
          </div>

          <div className="grid grid-cols-6 gap-2 text-xs">
            <input
              placeholder="PIN (560115)"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              className="col-span-2 rounded-xl border border-slate-200 px-2.5 py-2 font-mono"
            />
            <input
              placeholder="City"
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              className="col-span-2 rounded-xl border border-slate-200 px-2.5 py-2"
            />
            <input
              placeholder="Zone (South-A)"
              value={newZone}
              onChange={(e) => setNewZone(e.target.value)}
              className="col-span-2 rounded-xl border border-slate-200 px-2.5 py-2"
            />
            <input
              placeholder="Locality"
              value={newLoc}
              onChange={(e) => setNewLoc(e.target.value)}
              className="col-span-2 rounded-xl border border-slate-200 px-2.5 py-2"
            />
            <input
              placeholder="State (IN-KA)"
              value={newState}
              onChange={(e) => setNewState(e.target.value)}
              className="col-span-2 rounded-xl border border-slate-200 px-2.5 py-2"
            />
            <div className="col-span-2 flex gap-1">
              <input
                placeholder="Crate (A-Z)"
                maxLength={2}
                value={newBin}
                onChange={(e) => setNewBin(e.target.value.toUpperCase())}
                className="w-16 rounded-xl border border-slate-200 px-2 py-2 font-mono text-center"
              />
              <button
                disabled={saving}
                onClick={addPin}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 text-white px-2.5 py-2 font-medium hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
            {(settings?.pin_map || []).map((p) => (
              <div key={p.pin} className="py-2 flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold text-slate-900">{p.pin}</span>
                  <span className="text-slate-500 ml-2">
                    {p.city ? `${p.city} • ` : ''}{p.locality || '-'} ({p.zone})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-800">Crate {p.bin}</span>
                  <button onClick={() => deletePin(p)} className="text-slate-400 hover:text-rose-600 p-1">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
