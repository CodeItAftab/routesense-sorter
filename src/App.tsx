import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Box,
  Cpu,
  Globe,
  Layers,
  LogOut,
  Package,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import { api, WS_URL } from './api';
import { clearSession, loadSession } from './auth';
import { AlertsView } from './components/AlertsView';
import { CratesView } from './components/CratesView';
import { ExceptionsView } from './components/ExceptionsView';
import { InsightsView } from './components/InsightsView';
import { LabelInspectorModal } from './components/LabelInspectorModal';
import { LoginView } from './components/LoginView';
import { MachineView } from './components/MachineView';
import { OverviewView } from './components/OverviewView';
import { ParcelsView } from './components/ParcelsView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import type { AlertRecord, AuthSession, InsightsResponse, ParcelRecord, SettingsResponse, SummaryResponse } from './types';

type Tab = 'overview' | 'crates' | 'parcels' | 'exceptions' | 'insights' | 'alerts' | 'machine' | 'reports' | 'settings';

export function App() {
  const [session, setSession] = useState<AuthSession | null>(() => loadSession());
  const [stationId] = useState('SIM1');
  const [tab, setTab] = useState<Tab>('overview');
  const [parcelBinFilter, setParcelBinFilter] = useState<string>('');
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [parcels, setParcels] = useState<ParcelRecord[]>([]);
  const [exceptions, setExceptions] = useState<ParcelRecord[]>([]);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [insights, setInsights] = useState<InsightsResponse | null>(null);
  const [inspected, setInspected] = useState<ParcelRecord | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cmdBusy, setCmdBusy] = useState(false);
  const [toasts, setToasts] = useState<Array<AlertRecord & { toastId: string }>>([]);
  const seenAlertKeysRef = useRef<Set<string>>(new Set());
  const resolvedIdsRef = useRef<Set<string>>(new Set());
  const failCountRef = useRef(0);

  const pushToast = useCallback((a: AlertRecord) => {
    const toastId = `${a.alert_key}-${Date.now()}`;
    setToasts((prev) => [...prev.slice(-2), { ...a, toastId }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.toastId !== toastId));
    }, 7000);
  }, []);

  const refreshAll = useCallback(async () => {
    if (!session) return;
    try {
      const sumRes = await api.getSummary(session.idToken, stationId);
      setSummary((prev) => {
        if (!prev) return sumRes;
        // Preserve any fresher WS-delivered image_url or decided fields that REST hasn't returned yet
        const prevMap = new Map(prev.recent_parcels.map((p) => [p.event_id, p]));
        const mergedRecent = sumRes.recent_parcels.map((p) => {
          const old = prevMap.get(p.event_id);
          return old ? { ...p, image_url: p.image_url || old.image_url } : p;
        });
        return { ...sumRes, recent_parcels: mergedRecent };
      });
      for (const a of sumRes.open_alerts || []) {
        const keyStamp = `${a.alert_key}#${a.last_seen || ''}`;
        if (!seenAlertKeysRef.current.has(keyStamp)) {
          seenAlertKeysRef.current.add(keyStamp);
          if (seenAlertKeysRef.current.size > 1) pushToast(a);
        }
      }
      if (sumRes.open_exceptions_list) {
        setExceptions(sumRes.open_exceptions_list.filter((e) => !resolvedIdsRef.current.has(e.event_id)));
      }
      if (tab === 'alerts') {
        const alRes = await api.getAlerts(session.idToken, stationId);
        setAlerts(alRes.items);
      } else {
        setAlerts(sumRes.open_alerts);
      }
      if (tab === 'parcels' || tab === 'reports') {
        const parRes = await api.getParcels(session.idToken, stationId);
        setParcels(parRes.items);
      } else if (tab === 'exceptions') {
        const excRes = await api.getExceptions(session.idToken, stationId);
        setExceptions(excRes.items.filter((e) => !resolvedIdsRef.current.has(e.event_id)));
      } else if (tab === 'insights') {
        const insRes = await api.getInsights(session.idToken, stationId);
        setInsights(insRes);
      }
      failCountRef.current = 0;
      setError(null);
    } catch (err) {
      failCountRef.current += 1;
      if (failCountRef.current >= 2) {
        setError(err instanceof Error ? err.message : 'Unable to reach station API');
      }
    }
  }, [session, stationId, tab]);

  const refreshSettings = useCallback(async () => {
    if (!session || session.role !== 'manager') return;
    try {
      const [setRes, insRes] = await Promise.all([
        api.getSettings(session.idToken, stationId),
        api.getInsights(session.idToken, stationId),
      ]);
      setSettings(setRes);
      setInsights(insRes);
    } catch {
      // ignore background settings errors
    }
  }, [session, stationId]);

  useEffect(() => {
    if (!session) return;
    refreshAll();
    refreshSettings();
    const timer = setInterval(refreshAll, 2000);
    return () => clearInterval(timer);
  }, [session, refreshAll, refreshSettings]);

  const refreshAllRef = useRef(refreshAll);
  refreshAllRef.current = refreshAll;

  useEffect(() => {
    if (!session || !WS_URL) return;
    let ws: WebSocket | null = null;
    let throttle: ReturnType<typeof setTimeout> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      ws = new WebSocket(WS_URL);
      ws.onopen = () => {
        setWsConnected(true);
        if (pingTimer) clearInterval(pingTimer);
        pingTimer = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send('ping');
          }
        }, 240000);
      };
      ws.onclose = () => {
        setWsConnected(false);
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
        if (!disposed) {
          reconnectTimer = setTimeout(connect, 3000);
        }
      };
      ws.onerror = () => {
        setWsConnected(false);
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg?.type === 'alert' && msg?.data?.code) {
            const al = msg.data as AlertRecord;
            seenAlertKeysRef.current.add(`${al.alert_key}#${al.last_seen || ''}`);
            pushToast(al);
          }
          if ((msg?.type === 'parcel_arrived' || msg?.type === 'parcel_decided' || msg?.type === 'parcel_photo') && msg?.data?.event_id) {
            const incoming = msg.data as Partial<ParcelRecord> & { event_id: string };
            setSummary((prev) => {
              if (!prev) return prev;
              const exists = prev.recent_parcels.some((p) => p.event_id === incoming.event_id);
              const updatedRecent = exists
                ? prev.recent_parcels.map((p) => (p.event_id === incoming.event_id ? { ...p, ...incoming } : p))
                : [incoming as ParcelRecord, ...prev.recent_parcels].slice(0, 20);
              const nextCount = !exists && msg?.type === 'parcel_arrived'
                ? (prev.kpis.parcels_today || 0) + 1
                : prev.kpis.parcels_today;
              return {
                ...prev,
                kpis: { ...prev.kpis, parcels_today: nextCount },
                recent_parcels: updatedRecent,
              };
            });
          }
        } catch {
          // ignore non-JSON WS frames
        }
        if (throttle) return;
        throttle = setTimeout(() => {
          throttle = null;
          refreshAllRef.current();
        }, 150);
      };
    };

    connect();

    return () => {
      disposed = true;
      if (throttle) clearTimeout(throttle);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingTimer) clearInterval(pingTimer);
      ws?.close();
    };
  }, [session, pushToast]);

  // Optimistic Empty Crate
  const handleEmptyBin = async (binCode: string) => {
    if (!session) return;
    setSummary((prev) =>
      prev
        ? {
            ...prev,
            bins: prev.bins.map((b) => (b.bin === binCode ? { ...b, count: 0 } : b)),
            open_alerts: prev.open_alerts.filter(
              (a) => !(a.part === `bin_${binCode}` && (a.code === 'BIN_FULL' || a.code === 'BIN_NEAR_FULL'))
            ),
          }
        : prev
    );
    try {
      await api.emptyBin(session.idToken, stationId, binCode);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to empty crate');
      await refreshAll();
    }
  };

  // Optimistic Belt / Shift Command
  const handleCmd = async (action: 'start' | 'stop' | 'reset_counts') => {
    if (!session) return;
    setCmdBusy(true);
    if (action === 'start' || action === 'stop') {
      setSummary((prev) =>
        prev
          ? {
              ...prev,
              station: {
                ...prev.station,
                state: action === 'start' ? 'RUNNING' : 'STOPPED',
                belt: {
                  ...(prev.station.belt || {}),
                  running: action === 'start',
                },
              },
            }
          : prev
      );
    } else if (action === 'reset_counts') {
      setSummary((prev) =>
        prev
          ? {
              ...prev,
              bins: prev.bins.map((b) => ({ ...b, count: 0 })),
              kpis: { ...prev.kpis, parcels_today: 0, open_exceptions: 0 },
              recent_parcels: [],
              open_alerts: [],
            }
          : prev
      );
    }
    try {
      await api.sendCmd(session.idToken, stationId, action);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Command failed');
    } finally {
      setCmdBusy(false);
    }
  };

  // Optimistic Exception Resolve
  const handleResolveException = async (eventId: string, pin: string, bin: string) => {
    if (!session) return;
    resolvedIdsRef.current.add(eventId);
    setExceptions((prev) => prev.filter((e) => e.event_id !== eventId));
    setSummary((prev) =>
      prev
        ? {
            ...prev,
            kpis: {
              ...prev.kpis,
              open_exceptions: Math.max(0, (prev.kpis.open_exceptions || 0) - 1),
            },
            bins: prev.bins.map((b) => {
              if (b.bin === 'X') return { ...b, count: Math.max(0, b.count - 1) };
              if (b.bin === bin) return { ...b, count: b.count + 1 };
              return b;
            }),
          }
        : prev
    );
    try {
      await api.resolveException(session.idToken, eventId, pin, bin);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resolve exception');
      await refreshAll();
    }
  };

  // Optimistic Alert Ack/Clear
  const handleAckAlert = async (alertKey: string, action: 'ack' | 'clear') => {
    if (!session) return;
    const nextStatus = action === 'clear' ? 'cleared' : 'acknowledged';
    setAlerts((prev) => prev.map((a) => (a.alert_key === alertKey ? { ...a, status: nextStatus } : a)));
    try {
      await api.ackAlert(session.idToken, stationId, alertKey, action);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Alert update failed');
      await refreshAll();
    }
  };

  if (!session) {
    return <LoginView onLogin={setSession} />;
  }

  const openAlertsCount = summary?.kpis.open_alerts ?? 0;
  const openExcCount = summary?.kpis.open_exceptions ?? exceptions.length;

  const navGroups: {
    group: string;
    items: { id: Tab; label: string; icon: typeof Activity; managerOnly?: boolean; badge?: number }[];
  }[] = [
    {
      group: 'Station',
      items: [
        { id: 'overview', label: 'Live Station', icon: Activity },
        { id: 'crates', label: 'Crate Ops', icon: Layers },
        { id: 'parcels', label: 'Parcels', icon: Package },
        { id: 'exceptions', label: 'Exceptions', icon: AlertTriangle, badge: openExcCount || undefined },
      ],
    },
    {
      group: 'Operations',
      items: [
        { id: 'insights', label: 'Business Insights', icon: Globe },
        { id: 'alerts', label: 'Alerts', icon: ShieldAlert, badge: openAlertsCount || undefined },
        { id: 'machine', label: 'Machine Health', icon: Cpu, managerOnly: true },
        { id: 'reports', label: 'Reports', icon: BarChart3, managerOnly: true },
      ],
    },
    {
      group: 'Administration',
      items: [{ id: 'settings', label: 'Settings', icon: Settings, managerOnly: true }],
    },
  ];

  return (
    <div className="h-screen overflow-hidden bg-[#F8FAFC] flex text-slate-900">
      {/* Precision Fixed Sidebar */}
      <aside className="w-60 h-screen overflow-y-auto bg-[#0B1120] text-slate-300 flex flex-col shrink-0 border-r border-slate-800/80">
        <div className="px-5 py-4 flex items-center gap-3 border-b border-slate-800/80">
          <div className="h-8 w-8 rounded-lg bg-sky-500 text-white flex items-center justify-center font-bold shadow-sm">
            <Box className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-white tracking-tight">RouteSense</div>
            <div className="text-[11px] text-slate-400">Hub Sortation OS • v3</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-6">
          {navGroups.map((grp) => {
            const visible = grp.items.filter((it) => !it.managerOnly || session.role === 'manager');
            if (!visible.length) return null;
            return (
              <div key={grp.group}>
                <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {grp.group}
                </div>
                <div className="space-y-1">
                  {visible.map((it) => {
                    const Icon = it.icon;
                    const active = tab === it.id;
                    return (
                      <button
                        key={it.id}
                        onClick={() => setTab(it.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition ${
                          active ? 'bg-slate-800 text-white shadow-xs' : 'text-slate-400 hover:text-white hover:bg-slate-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4" />
                          {it.label}
                        </span>
                        {it.badge !== undefined && (
                          <span className="font-mono-num rounded-full bg-rose-500/20 text-rose-300 px-2 py-0.5 text-[10px] font-semibold">
                            {it.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Station {stationId}</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                wsConnected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${wsConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              {wsConnected ? 'Live' : 'Sync'}
            </span>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-7 w-7 rounded-full bg-slate-800 text-white flex items-center justify-center text-xs font-semibold uppercase shrink-0">
                {session.username[0]}
              </div>
              <div className="leading-tight truncate">
                <div className="text-xs font-semibold text-white truncate">{session.username}</div>
                <div className="text-[10px] text-slate-400 capitalize">{session.role}</div>
              </div>
            </div>
            <button
              onClick={() => {
                clearSession();
                setSession(null);
              }}
              className="p-1.5 text-slate-400 hover:text-white"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content (Independent Scroll Container + Sticky Top Bar) */}
      <div className="flex-1 h-screen overflow-y-auto flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-14 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="font-semibold text-slate-900">Station {stationId}</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-500 capitalize">{tab === 'overview' ? 'Live Station' : tab}</span>
          </div>
          <div className="flex items-center gap-2.5 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                summary?.station.online && summary?.station.belt?.running
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : summary?.station.online
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  summary?.station.online && summary?.station.belt?.running
                    ? 'bg-emerald-500 animate-pulse'
                    : summary?.station.online
                      ? 'bg-amber-500'
                      : 'bg-slate-400'
                }`}
              />
              {summary?.station.online && summary?.station.belt?.running
                ? 'Belt Running'
                : summary?.station.online
                  ? 'Belt Paused'
                  : 'Hardware Offline'}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                wsConnected ? 'bg-sky-50 text-sky-700 border-sky-200' : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {wsConnected ? 'Real-Time Sync' : 'Polling'}
            </span>
          </div>
        </header>
        <main className="p-5 max-w-[1400px] w-full mx-auto">
          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {tab === 'overview' && (
            <OverviewView
              summary={summary}
              role={session.role}
              onCmd={handleCmd}
              onEmptyBin={handleEmptyBin}
              onInspect={setInspected}
              onOpenAlerts={() => setTab('alerts')}
              onOpenExceptions={() => setTab('exceptions')}
              onSelectBin={(bin) => {
                setParcelBinFilter(bin);
                setTab('parcels');
              }}
              cmdBusy={cmdBusy}
            />
          )}
          {tab === 'crates' && (
            <CratesView
              bins={summary?.bins || []}
              onEmptyBin={handleEmptyBin}
              onSelectBin={(bin) => {
                setParcelBinFilter(bin);
                setTab('parcels');
              }}
            />
          )}
          {tab === 'parcels' && (
            <ParcelsView
              parcels={parcels}
              role={session.role}
              token={session.idToken}
              stationId={stationId}
              binFilter={parcelBinFilter}
              onBinFilterChange={setParcelBinFilter}
              onInspect={setInspected}
            />
          )}
          {tab === 'exceptions' && <ExceptionsView exceptions={exceptions} onResolve={handleResolveException} />}
          {tab === 'insights' && <InsightsView insights={insights} />}
          {tab === 'alerts' && <AlertsView alerts={alerts} onAck={handleAckAlert} />}
          {tab === 'machine' && session.role === 'manager' && <MachineView station={summary?.station || null} />}
          {tab === 'reports' && session.role === 'manager' && <ReportsView parcels={parcels} />}
          {tab === 'settings' && session.role === 'manager' && (
            <SettingsView settings={settings} token={session.idToken} stationId={stationId} onRefresh={refreshSettings} />
          )}
        </main>
      </div>

      <LabelInspectorModal parcel={inspected} onClose={() => setInspected(null)} />

      {/* Live Alert Toasts */}
      {toasts.length > 0 && (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
          {toasts.map((t) => {
            const crit = t.severity === 'critical';
            return (
              <div
                key={t.toastId}
                className={`pointer-events-auto rounded-2xl border p-3.5 shadow-lg flex items-start gap-3 transition-all ${
                  crit ? 'bg-rose-950 text-white border-rose-700' : 'bg-amber-950 text-white border-amber-700'
                }`}
              >
                <AlertTriangle className={`h-4 w-4 mt-0.5 shrink-0 ${crit ? 'text-rose-400' : 'text-amber-400'}`} />
                <div className="flex-1 min-w-0 text-xs">
                  <div className="font-semibold flex items-center gap-1.5">
                    <span>{t.code}</span>
                    <span className="opacity-70 font-normal">({t.part})</span>
                  </div>
                  <p className="opacity-90 mt-0.5 line-clamp-2">{t.message}</p>
                  <button
                    onClick={() => {
                      setTab('alerts');
                      setToasts((prev) => prev.filter((x) => x.toastId !== t.toastId));
                    }}
                    className="mt-1.5 text-[11px] font-semibold underline underline-offset-2 text-sky-300 hover:text-sky-200"
                  >
                    Open Alerts →
                  </button>
                </div>
                <button
                  onClick={() => setToasts((prev) => prev.filter((x) => x.toastId !== t.toastId))}
                  className="p-0.5 opacity-70 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default App;
