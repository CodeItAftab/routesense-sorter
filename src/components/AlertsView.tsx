import { useState } from 'react';
import { AlertTriangle, CheckCircle2, History, ShieldAlert } from 'lucide-react';
import type { AlertRecord } from '../types';

interface Props {
  alerts: AlertRecord[];
  onAck: (alertKey: string, action: 'ack' | 'clear') => Promise<void>;
}

export function AlertsView({ alerts, onAck }: Props) {
  const [tab, setTab] = useState<'active' | 'history'>('active');

  const activeAlerts = alerts.filter((a) => a.status === 'open');
  const historyAlerts = alerts.filter((a) => a.status !== 'open');
  const displayed = tab === 'active' ? activeAlerts : historyAlerts;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Station Alerts &amp; Incident Log</h1>
          <p className="text-sm text-slate-500 mt-0.5">Live active alerts separated from resolved alert history</p>
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200 text-xs font-medium">
          <button
            onClick={() => setTab('active')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
              tab === 'active' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5 text-rose-500" />
            Active Now ({activeAlerts.length})
          </button>
          <button
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
              tab === 'history' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="h-3.5 w-3.5 text-slate-500" />
            History ({historyAlerts.length})
          </button>
        </div>
      </div>

      {displayed.length === 0 ? (
        <div className="rounded-xl bg-white border border-slate-200/80 p-12 text-center shadow-2xs">
          <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-900">
            {tab === 'active' ? 'No active alerts right now' : 'No historical alerts recorded yet'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {tab === 'active'
              ? 'All station sensors, crates, and labels are operating normally.'
              : 'Acknowledged and auto-cleared incidents will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {displayed.map((a) => {
            const isCrit = a.severity === 'critical';
            const isOpen = a.status === 'open';
            return (
              <div
                key={a.alert_key}
                className={`rounded-xl border p-4 shadow-2xs flex flex-wrap items-center justify-between gap-4 ${
                  !isOpen
                    ? 'bg-slate-50 border-slate-200 opacity-85'
                    : isCrit
                      ? 'bg-rose-50 border-rose-200'
                      : 'bg-amber-50 border-amber-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className={`h-5 w-5 mt-0.5 ${!isOpen ? 'text-slate-400' : isCrit ? 'text-rose-600' : 'text-amber-600'}`} />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">{a.code}</span>
                      <span className="rounded-full bg-white/80 border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {a.part}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                          isOpen ? (isCrit ? 'bg-rose-600 text-white' : 'bg-amber-500 text-white') : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {a.status}
                      </span>
                      {(a.count ?? 1) > 1 && <span className="text-[11px] text-slate-500">×{a.count}</span>}
                    </div>
                    <p className="text-xs text-slate-700 mt-1">{a.message}</p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Last seen: {a.last_seen ? new Date(a.last_seen).toLocaleString() : '—'}
                    </p>
                  </div>
                </div>

                {isOpen && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onAck(a.alert_key, 'ack')}
                      className="rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
                    >
                      Acknowledge
                    </button>
                    <button
                      onClick={() => onAck(a.alert_key, 'clear')}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
