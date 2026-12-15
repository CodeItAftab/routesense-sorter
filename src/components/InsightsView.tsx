import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  IndianRupee,
  Layers,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Truck,
} from 'lucide-react';
import type { InsightsResponse } from '../types';

interface Props {
  insights: InsightsResponse | null;
}

type InsightTab = 'strategy' | 'zones' | 'catalog';

const ZONE_STYLE: Record<string, { badge: string; bar: string; crate: string }> = {
  'South-A': { badge: 'bg-sky-50 text-sky-700 border-sky-200', bar: 'bg-sky-500', crate: 'Crate A' },
  'East-B': { badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', bar: 'bg-emerald-500', crate: 'Crate B' },
  'West-C': { badge: 'bg-amber-50 text-amber-700 border-amber-200', bar: 'bg-amber-500', crate: 'Crate C' },
  'North-D': { badge: 'bg-violet-50 text-violet-700 border-violet-200', bar: 'bg-violet-500', crate: 'Crate D' },
};

export function InsightsView({ insights }: Props) {
  const [subTab, setSubTab] = useState<InsightTab>('strategy');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [selectedPin, setSelectedPin] = useState<string | null>(null);

  const analytics = useMemo(() => {
    if (!insights) return null;
    const totalP = Math.max(insights.total_parcels, 1);
    const totalRev = Math.max(insights.total_revenue, 1);
    const aov = Math.round(insights.total_revenue / totalP);

    const totalPay = Math.max(insights.payment_split.PREPAID + insights.payment_split.COD, 1);
    const prepaidPct = Math.round((insights.payment_split.PREPAID / totalPay) * 100);
    const codVal = insights.payment_split.COD_VAL || 0;

    const totalFragile = insights.regions.reduce((s, r) => s + (r.fragile_count || 0), 0);
    const totalExceptions = insights.regions.reduce((s, r) => s + (r.exception_count || 0), 0);
    const autoSortPct = Math.max(0, Math.round(((insights.total_parcels - totalExceptions) / totalP) * 100));

    const zoneMap: Record<
      string,
      { zone: string; count: number; revenue: number; fragile: number; exceptions: number; topArea: string; topAreaCnt: number }
    > = {};
    for (const r of insights.regions) {
      const z = r.zone || 'Other';
      if (!zoneMap[z]) {
        zoneMap[z] = { zone: z, count: 0, revenue: 0, fragile: 0, exceptions: 0, topArea: r.locality, topAreaCnt: 0 };
      }
      zoneMap[z].count += r.count;
      zoneMap[z].revenue += r.revenue;
      zoneMap[z].fragile += r.fragile_count || 0;
      zoneMap[z].exceptions += r.exception_count || 0;
      if (r.count > zoneMap[z].topAreaCnt) {
        zoneMap[z].topArea = r.locality;
        zoneMap[z].topAreaCnt = r.count;
      }
    }
    const zones = Object.values(zoneMap).sort((a, b) => b.revenue - a.revenue);
    const topZone = zones[0];
    const topZoneRevShare = topZone ? Math.round((topZone.revenue / totalRev) * 100) : 0;

    // Build concrete, data-backed executive recommendations
    const recommendations: Array<{ tag: string; title: string; detail: string; tone: 'sky' | 'amber' | 'emerald' | 'violet' }> = [];
    if (topZone) {
      recommendations.push({
        tag: 'FLEET & DISPATCH',
        title: `Prioritize ${topZone.zone} (${topZoneRevShare}% of Hub GMV)`,
        detail: `${topZone.topArea} leads ${topZone.zone} with ₹${topZone.revenue.toLocaleString()} across ${topZone.count} parcels. Assign an extra express van to ${ZONE_STYLE[topZone.zone]?.crate || topZone.zone} during peak dispatch.`,
        tone: 'sky',
      });
    }
    if (totalFragile > 0) {
      const fragilePct = Math.round((totalFragile / totalP) * 100);
      recommendations.push({
        tag: 'FRAGILE STAFFING',
        title: `${fragilePct}% Fragile Load Routed to Manual Lane M`,
        detail: `${totalFragile} delicate parcels (Glassware, Electronics, Serums) bypassed high-speed diverters. Keep ${fragilePct >= 15 ? '2 handlers' : '1 dedicated handler'} stationed at Manual Lane M.`,
        tone: 'amber',
      });
    }
    if (insights.companies.length > 0) {
      const topCarrier = insights.companies[0];
      const share = Math.round((topCarrier.count / totalP) * 100);
      recommendations.push({
        tag: 'CARRIER MIX',
        title: `${topCarrier.company} Drives ${share}% of Shift Volume`,
        detail: `₹${topCarrier.revenue.toLocaleString()} shipped via ${topCarrier.company}. ${100 - prepaidPct}% of overall hub orders are COD (₹${codVal.toLocaleString()} cash reconciliation required).`,
        tone: 'emerald',
      });
    }
    if (insights.ml_recovered_total > 0 || totalExceptions > 0) {
      recommendations.push({
        tag: 'AUTOMATION ROI',
        title: `${insights.ml_recovered_total} Damaged Labels Auto-Rescued`,
        detail: `Self-learning OCR kept ${insights.ml_recovered_total} scuffed labels out of Exception Crate X, maintaining a ${autoSortPct}% automated sortation rate.`,
        tone: 'violet',
      });
    }

    return {
      aov,
      prepaidPct,
      codVal,
      totalFragile,
      totalExceptions,
      autoSortPct,
      zones,
      topZone,
      topZoneRevShare,
      recommendations,
    };
  }, [insights]);

  const filteredRegions = useMemo(() => {
    if (!insights?.regions) return [];
    if (zoneFilter === 'ALL') return insights.regions;
    return insights.regions.filter((r) => r.zone === zoneFilter);
  }, [insights, zoneFilter]);

  const selectedRegion = useMemo(() => {
    if (!filteredRegions.length) return null;
    return filteredRegions.find((r) => r.pin === selectedPin) || filteredRegions[0];
  }, [filteredRegions, selectedPin]);

  if (!insights || !analytics) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
        Loading business intelligence &amp; delivery zone insights...
      </div>
    );
  }

  const maxCat = Math.max(...(insights.categories.map((c) => c.count) || [1]), 1);
  const maxReg = Math.max(...(filteredRegions.map((r) => r.count) || [1]), 1);
  const maxComp = Math.max(...(insights.companies.map((c) => c.count) || [1]), 1);

  return (
    <div className="space-y-5">
      {/* Header + Clean Sub-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Business Intelligence</h1>
          <p className="text-xs text-slate-500">
            Actionable hub demand, revenue concentration, fragile staffing, and carrier mix extracted from scanned labels
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-medium">
          {[
            { id: 'strategy' as const, label: 'Strategic Insights' },
            { id: 'zones' as const, label: 'Zone & PIN Explorer' },
            { id: 'catalog' as const, label: 'Products & Carriers' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`rounded-lg px-3 py-1.5 transition ${
                subTab === t.id ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Clean Executive KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Gross Value &amp; AOV</span>
            <IndianRupee className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">₹{insights.total_revenue.toLocaleString()}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Avg ₹{analytics.aov.toLocaleString()}/parcel • {analytics.prepaidPct}% Prepaid
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Top Revenue Corridor</span>
            <MapPin className="h-4 w-4 text-sky-500" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1 truncate">
            {analytics.topZone ? analytics.topZone.zone : '-'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {analytics.topZone
              ? `${analytics.topZoneRevShare}% of GMV • Lead: ${analytics.topZone.topArea}`
              : 'Waiting for shift data'}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Automated Sort Rate</span>
            <PackageCheck className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{analytics.autoSortPct}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {insights.total_parcels} total • {analytics.totalFragile} fragile (Lane M)
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>ML Cost Avoidance</span>
            <Sparkles className="h-4 w-4 text-violet-500" />
          </div>
          <div className="text-2xl font-bold text-violet-700 mt-1">{insights.ml_recovered_total}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Damaged labels saved from Crate X</div>
        </div>
      </div>

      {/* SUB-TAB 1: STRATEGIC INSIGHTS & ZONE COMPARISON */}
      {subTab === 'strategy' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Actionable Recommendations */}
          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <TrendingUp className="h-4 w-4 text-sky-600" /> Actionable Hub Recommendations
            </div>
            {analytics.recommendations.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">Run the simulator to generate live strategic insights.</p>
            ) : (
              <div className="space-y-3">
                {analytics.recommendations.map((rec, i) => {
                  const tagCls =
                    rec.tone === 'sky'
                      ? 'bg-sky-50 text-sky-700 border-sky-200'
                      : rec.tone === 'amber'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : rec.tone === 'emerald'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-violet-50 text-violet-700 border-violet-200';
                  return (
                    <div key={i} className="rounded-xl border border-slate-200 p-3.5 space-y-1 bg-slate-50/50">
                      <span className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-bold ${tagCls}`}>
                        {rec.tag}
                      </span>
                      <div className="text-sm font-semibold text-slate-900">{rec.title}</div>
                      <p className="text-xs text-slate-600 leading-relaxed">{rec.detail}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Zone-by-Zone Revenue & Risk Matrix */}
          <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Zone Performance Comparison</h3>
              <Layers className="h-4 w-4 text-slate-400" />
            </div>
            {analytics.zones.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No zone data yet.</p>
            ) : (
              <div className="space-y-3.5">
                {analytics.zones.map((z) => {
                  const st = ZONE_STYLE[z.zone] || { badge: 'bg-slate-100 text-slate-700 border-slate-200', bar: 'bg-slate-600', crate: 'Zone' };
                  const revPct = Math.round((z.revenue / Math.max(insights.total_revenue, 1)) * 100);
                  return (
                    <div key={z.zone} className="rounded-xl border border-slate-200 p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${st.badge}`}>{z.zone}</span>
                          <span className="text-slate-500 font-mono">{st.crate}</span>
                        </div>
                        <span className="font-semibold text-slate-900">₹{z.revenue.toLocaleString()} ({revPct}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full rounded-full ${st.bar}`} style={{ width: `${revPct}%` }} />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{z.count} parcels • Top: <b className="text-slate-700">{z.topArea}</b></span>
                        <span>{z.fragile} fragile • {z.exceptions} exc</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: CLICKABLE ZONE & PIN EXPLORER */}
      {subTab === 'zones' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Bengaluru PIN Demand (Click to Inspect)</h3>
              <div className="flex flex-wrap gap-1">
                {['ALL', 'South-A', 'East-B', 'West-C', 'North-D'].map((zf) => (
                  <button
                    key={zf}
                    onClick={() => setZoneFilter(zf)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border transition ${
                      zoneFilter === zf ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {zf}
                  </button>
                ))}
              </div>
            </div>

            {filteredRegions.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No parcels in this zone yet.</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {filteredRegions.map((r) => {
                  const st = ZONE_STYLE[r.zone] || { badge: 'bg-slate-100 text-slate-700 border-slate-200', bar: 'bg-slate-600', crate: '' };
                  const isSel = selectedRegion?.pin === r.pin;
                  return (
                    <button
                      key={`${r.locality}-${r.pin}`}
                      onClick={() => setSelectedPin(r.pin)}
                      className={`w-full text-left rounded-xl p-3 border transition ${
                        isSel ? 'bg-slate-50 border-slate-900 shadow-xs' : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{r.locality}</span>
                          <span className="font-mono text-[11px] text-slate-500">{r.pin}</span>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.badge}`}>{r.zone}</span>
                        </div>
                        <span className="font-semibold text-slate-900">{r.count} parcels • ₹{r.revenue.toLocaleString()}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full rounded-full ${st.bar}`} style={{ width: `${Math.round((r.count / maxReg) * 100)}%` }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between space-y-4">
            {selectedRegion ? (
              <>
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                      {selectedRegion.zone} (Crate {selectedRegion.bin})
                    </span>
                    <span className="font-mono text-xs text-slate-500">PIN {selectedRegion.pin}</span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-2">
                    {selectedRegion.locality} — {selectedRegion.city}
                  </h3>
                  <div className="grid grid-cols-2 gap-3 mt-4 text-xs">
                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                      <div className="text-slate-500">Parcels &amp; AOV</div>
                      <div className="text-base font-bold text-slate-900">
                        {selectedRegion.count} • ₹{Math.round(selectedRegion.revenue / Math.max(selectedRegion.count, 1)).toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                      <div className="text-slate-500">Order Value</div>
                      <div className="text-base font-bold text-emerald-700">₹{selectedRegion.revenue.toLocaleString()}</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                      <div className="text-slate-500">Top Category</div>
                      <div className="text-sm font-semibold text-slate-900">{selectedRegion.top_category}</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                      <div className="text-slate-500">Fragile / Exceptions</div>
                      <div className="text-sm font-semibold text-slate-900">
                        {selectedRegion.fragile_count} fragile • {selectedRegion.exception_count} exc
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-2">Category Mix in {selectedRegion.locality}</div>
                  <div className="space-y-1.5">
                    {Object.entries(selectedRegion.categories).map(([cat, cnt]) => (
                      <div key={cat} className="flex items-center justify-between text-xs">
                        <span className="text-slate-600">{cat}</span>
                        <span className="font-semibold text-slate-900">{cnt} orders</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-500">Select any PIN to inspect local demand.</p>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: PRODUCTS, CATEGORIES & CARRIER MIX */}
      {subTab === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Category Demand</h3>
              <ShieldCheck className="h-4 w-4 text-slate-400" />
            </div>
            <div className="space-y-2.5">
              {insights.categories.map((c) => (
                <div key={c.category} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-800">{c.category}</span>
                    <span className="text-slate-500">
                      {c.count} • ₹{c.revenue.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-sky-500 rounded-full" style={{ width: `${Math.round((c.count / maxCat) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Top Shipped SKUs</h3>
              <Building2 className="h-4 w-4 text-slate-400" />
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {insights.top_skus.slice(0, 7).map((s) => (
                <div key={s.sku} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 truncate">{s.product_name}</div>
                    <div className="text-[11px] text-slate-500">{s.sku} • {s.category}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-semibold text-slate-900">{s.count}×</div>
                    <div className="text-[11px] text-emerald-700">₹{s.revenue.toLocaleString()}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Carrier Volume &amp; Value</h3>
              <Truck className="h-4 w-4 text-slate-400" />
            </div>
            {insights.companies.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-slate-400 py-6">
                <AlertCircle className="h-4 w-4" /> No carrier data yet.
              </div>
            ) : (
              <div className="space-y-3">
                {insights.companies.map((c) => (
                  <div key={c.company} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-800">{c.company}</span>
                      <span className="text-slate-600">{c.count} • ₹{c.revenue.toLocaleString()}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round((c.count / maxComp) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
