import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Box,
  Brain,
  Cpu,
  Globe,
  Layers,
  LogOut,
  Package,
  Settings,
  ShieldAlert,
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
import { MlView } from './components/MlView';
import { OverviewView } from './components/OverviewView';
import { ParcelsView } from './components/ParcelsView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import type { AlertRecord, AuthSession, InsightsResponse, MlStatusResponse, ParcelRecord, SettingsResponse, SummaryResponse } from './types';

type Tab = 'overview' | 'crates' | 'parcels' | 'exceptions' | 'insights' | 'ml' | 'alerts' | 'machine' | 'reports' | 'settings';

export function App() {
  const [session, setSession] = useState<AuthSession | null>(() => loadSession());
  const [stationId] = useState('SIM1');
  const [tab, setTab] = useState<Tab>('overview');
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [parcels, setParcels] = useState<ParcelRecord[]>([]);
  const [exceptions, setExceptions] = useState<ParcelRecord[]>([]);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [insights, setInsights] = useState<InsightsResponse | null>(null);
  const [mlStatus, setMlStatus] = useState<MlStatusResponse | null>(null);
  const [inspected, setInspected] = useState<ParcelRecord | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cmdBusy, setCmdBusy] = useState(false);
  const failCountRef = useRef(0);

  const refreshAll = useCallback(async () => {
    if (!session) return;
    try {
      const sumRes = await api.getSummary(session.idToken, stationId);
      setSummary(sumRes);
      if (sumRes.open_exceptions_list) {
        setExceptions(sumRes.open_exceptions_list);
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
        setExceptions(excRes.items);
      } else if (tab === 'insights') {
        const insRes = await api.getInsights(session.idToken, stationId);
        setInsights(insRes);
      } else if (tab === 'ml') {
        const mlRes = await api.getMlStatus(session.idToken);
        setMlStatus(mlRes);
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
      const setRes = await api.getSettings(session.idToken, stationId);
      setSettings(setRes);
    } catch {
      // ignore background settings errors
    }
  }, [session, stationId]);

  useEffect(() => {
    if (!session) return;
    refreshAll();
    refreshSettings();
    const timer = setInterval(refreshAll, 3000);
    return () => clearInterval(timer);
  }, [session, refreshAll, refreshSettings]);

  useEffect(() => {
    if (!session || !WS_URL) return;
    const ws = new WebSocket(WS_URL);
    let throttle: ReturnType<typeof setTimeout> | null = null;
    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onerror = () => setWsConnected(false);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg?.type === 'parcel_photo' && msg?.data?.event_id && msg?.data?.image_url) {
          setSummary((prev) =>
            prev
              ? {
                  ...prev,
                  recent_parcels: prev.recent_parcels.map((p) =>
                    p.event_id === msg.data.event_id ? { ...p, image_url: msg.data.image_url } : p
                  ),
                }
              : prev
          );
        }
      } catch {
        // ignore non-JSON WS frames
      }
      if (throttle) return;
      throttle = setTimeout(() => {
        throttle = null;
        refreshAll();
      }, 650);
    };
    return () => {
      if (throttle) clearTimeout(throttle);
      ws.close();
    };
  }, [session, refreshAll]);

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
    if (action === 'reset_counts') {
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
    setExceptions((prev) => prev.filter((e) => e.event_id !== eventId));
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
        { id: 'ml', label: 'Self-Learning ML', icon: Brain },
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
    <div className="min-h-screen bg-slate-50 flex">
      {/* Precision Sidebar */}
      <aside className="w-60 bg-slate-950 text-slate-300 flex flex-col shrink-0 border-r border-slate-800">
        <div className="px-5 py-5 flex items-center gap-3 border-b border-slate-800/80">
          <div className="h-8 w-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold">
            <Box className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-white tracking-tight">RouteSense v3</div>
            <div className="text-[11px] text-slate-400">Dual Vision + Self-Learning ML</div>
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

        <div className="p-4 border-t border-slate-800/80 text-[11px] text-slate-500">
          Station: <span className="text-slate-300 font-semibold">{stationId}</span>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
              Station {stationId}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                wsConnected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${wsConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              {wsConnected ? 'Live Stream' : 'Syncing'}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <button onClick={() => setTab('alerts')} className="relative p-1.5 text-slate-500 hover:text-slate-800">
              <Bell className="h-4 w-4" />
              {openAlertsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-bold">
                  {openAlertsCount}
                </span>
              )}
            </button>

            <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
              <div className="h-7 w-7 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-semibold uppercase">
                {session.username[0]}
              </div>
              <div className="leading-tight hidden sm:block">
                <div className="text-xs font-semibold text-slate-800">{session.username}</div>
                <div className="text-[11px] text-slate-500 capitalize">{session.role}</div>
              </div>
              <button
                onClick={() => {
                  clearSession();
                  setSession(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-700"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="p-6 max-w-7xl w-full mx-auto">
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
              cmdBusy={cmdBusy}
            />
          )}
          {tab === 'crates' && <CratesView bins={summary?.bins || []} onEmptyBin={handleEmptyBin} />}
          {tab === 'parcels' && (
            <ParcelsView
              parcels={parcels}
              role={session.role}
              token={session.idToken}
              stationId={stationId}
              onInspect={setInspected}
            />
          )}
          {tab === 'exceptions' && <ExceptionsView exceptions={exceptions} onResolve={handleResolveException} />}
          {tab === 'insights' && <InsightsView insights={insights} />}
          {tab === 'ml' && <MlView mlStatus={mlStatus} token={session.idToken} />}
          {tab === 'alerts' && <AlertsView alerts={alerts} onAck={handleAckAlert} />}
          {tab === 'machine' && session.role === 'manager' && <MachineView station={summary?.station || null} />}
          {tab === 'reports' && session.role === 'manager' && <ReportsView parcels={parcels} />}
          {tab === 'settings' && session.role === 'manager' && (
            <SettingsView settings={settings} token={session.idToken} stationId={stationId} onRefresh={refreshSettings} />
          )}
        </main>
      </div>

      <LabelInspectorModal parcel={inspected} onClose={() => setInspected(null)} />
    </div>
  );
}

export default App;
