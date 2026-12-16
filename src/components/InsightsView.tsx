import { useMemo, useState } from 'react';
import {
  IndianRupee,
  MapPin,
  Package,
  ShieldAlert,
  ShoppingBag,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import type { InsightsResponse } from '../types';

interface Props {
  insights: InsightsResponse | null;
}

const ZONE_META: Record<string, { color: string; stroke: string; badge: string; bar: string; label: string }> = {
  'South-A': {
    color: 'text-sky-700',
    stroke: '#0ea5e9',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    bar: 'bg-sky-500',
    label: 'South Bengaluru',
  },
  'East-B': {
    color: 'text-emerald-700',
    stroke: '#10b981',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    bar: 'bg-emerald-500',
    label: 'East Bengaluru',
  },
  'West-C': {
    color: 'text-amber-700',
    stroke: '#f59e0b',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    bar: 'bg-amber-500',
    label: 'West Bengaluru',
  },
  'North-D': {
    color: 'text-violet-700',
    stroke: '#8b5cf6',
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
    bar: 'bg-violet-500',
    label: 'North Bengaluru',
  },
};

export function InsightsView({ insights }: Props) {
  const [selectedZone, setSelectedZone] = useState<string>('ALL');

  const data = useMemo(() => {
    if (!insights) return null;
    const totalP = Math.max(insights.total_parcels, 1);
    const totalRev = Math.max(insights.total_revenue, 1);
    const avgOrder = Math.round(insights.total_revenue / totalP);

    const totalPay = Math.max(insights.payment_split.PREPAID + insights.payment_split.COD, 1);
    const prepaidPct = Math.round((insights.payment_split.PREPAID / totalPay) * 100);
    const codPct = 100 - prepaidPct;
    const codCash = insights.payment_split.COD_VAL || 0;

    const totalFragile = insights.regions.reduce((s, r) => s + (r.fragile_count || 0), 0);
    const fragilePct = Math.round((totalFragile / totalP) * 100);

    // Aggregate Zones for Donut Chart
    const zoneMap: Record<
      string,
      { zone: string; count: number; revenue: number; fragile: number; topArea: string; topAreaCnt: number }
    > = {};
    for (const r of insights.regions) {
      const z = r.zone || 'Other';
      if (!zoneMap[z]) zoneMap[z] = { zone: z, count: 0, revenue: 0, fragile: 0, topArea: r.locality, topAreaCnt: 0 };
      zoneMap[z].count += r.count;
      zoneMap[z].revenue += r.revenue;
      zoneMap[z].fragile += r.fragile_count || 0;
      if (r.count > zoneMap[z].topAreaCnt) {
        zoneMap[z].topArea = r.locality;
        zoneMap[z].topAreaCnt = r.count;
      }
    }
    const zones = Object.values(zoneMap).sort((a, b) => b.count - a.count);
    const topZone = zones[0];
    const topCategory = insights.categories[0];
    const topSku = insights.top_skus[0];
    const topCarrier = insights.companies[0];

    // Real-World Business Actions (Plain English, Zero Tech Jargon)
    const actions: Array<{ icon: typeof Truck; title: string; detail: string; badge: string; tone: string }> = [];
    if (topZone) {
      const share = Math.round((topZone.count / totalP) * 100);
      actions.push({
        icon: Truck,
        badge: 'Delivery Fleet',
        title: `Send Extra Vans to ${ZONE_META[topZone.zone]?.label || topZone.zone}`,
        detail: `${share}% of all orders (${topZone.count} parcels, ₹${topZone.revenue.toLocaleString()}) are going to ${topZone.zone}, led by ${topZone.topArea}.`,
        tone: 'bg-sky-50 text-sky-700 border-sky-200',
      });
    }
    if (topCategory || totalFragile > 0) {
      actions.push({
        icon: ShieldAlert,
        badge: 'Warehouse Staffing',
        title: `${fragilePct}% Fragile Orders Need Careful Handling`,
        detail: `${totalFragile} delicate items (${topCategory ? `mostly ${topCategory.category}` : 'glassware/electronics'}) require manual pickup so nothing breaks.`,
        tone: 'bg-amber-50 text-amber-700 border-amber-200',
      });
    }
    if (topSku || topCarrier) {
      actions.push({
        icon: ShoppingBag,
        badge: 'Sales & Cash Flow',
        title: topSku ? `Top Seller: ${topSku.product_name}` : 'Cash & Partner Mix',
        detail: `${topSku ? `${topSku.count} units sold (₹${topSku.revenue.toLocaleString()}). ` : ''}${codPct}% of orders are Cash-on-Delivery (₹${codCash.toLocaleString()} to collect).`,
        tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      });
    }

    return {
      totalP,
      totalRev,
      avgOrder,
      prepaidPct,
      codPct,
      codCash,
      totalFragile,
      fragilePct,
      zones,
      topZone,
      topCategory,
      topCarrier,
      actions,
    };
  }, [insights]);

  const visibleRegions = useMemo(() => {
    if (!insights?.regions) return [];
    const list = selectedZone === 'ALL' ? insights.regions : insights.regions.filter((r) => r.zone === selectedZone);
    return list.slice(0, 8);
  }, [insights, selectedZone]);

  if (!insights || !data) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
        Loading customer &amp; sales insights...
      </div>
    );
  }

  // SVG Donut Calculations for Bengaluru Zone Share
  const radius = 44;
  const circ = 2 * Math.PI * radius;
  let offsetAcc = 0;
  const zoneSlices = data.zones.map((z) => {
    const frac = z.count / data.totalP;
    const len = frac * circ;
    const slice = {
      ...z,
      len,
      offset: -offsetAcc,
      pct: Math.round(frac * 100),
      stroke: ZONE_META[z.zone]?.stroke || '#64748b',
    };
    offsetAcc += len;
    return slice;
  });

  const maxCat = Math.max(...(insights.categories.map((c) => c.count) || [1]), 1);
  const maxReg = Math.max(...(visibleRegions.map((r) => r.count) || [1]), 1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Business Insights</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Clear customer demand, top-selling products, and delivery fleet recommendations from scanned parcel labels
        </p>
      </div>

      {/* 4 Clean Visual KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center shrink-0">
            <Package className="h-5 w-5 text-sky-600" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500">Total Orders</div>
            <div className="text-xl font-bold text-slate-900">{insights.total_parcels}</div>
            <div className="text-[11px] text-slate-500 truncate">{insights.regions.length} Bengaluru areas</div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
            <IndianRupee className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500">Total Sales Value</div>
            <div className="text-xl font-bold text-slate-900">₹{insights.total_revenue.toLocaleString()}</div>
            <div className="text-[11px] text-slate-500 truncate">Avg ₹{data.avgOrder.toLocaleString()} per parcel</div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
            <MapPin className="h-5 w-5 text-amber-600" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500">Top Delivery Zone</div>
            <div className="text-lg font-bold text-slate-900 truncate">{data.topZone ? data.topZone.zone : '-'}</div>
            <div className="text-[11px] text-slate-500 truncate">
              {data.topZone ? `Lead: ${data.topZone.topArea}` : 'No orders yet'}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-violet-50 border border-violet-100 flex items-center justify-center shrink-0">
            <Wallet className="h-5 w-5 text-violet-600" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500">Cash to Collect (COD)</div>
            <div className="text-xl font-bold text-slate-900">₹{data.codCash.toLocaleString()}</div>
            <div className="text-[11px] text-slate-500 truncate">{data.prepaidPct}% Prepaid • {data.codPct}% COD</div>
          </div>
        </div>
      </div>

      {/* Real-World Business Recommendations (3 Visual Action Cards) */}
      {data.actions.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.actions.map((act, idx) => {
            const Icon = act.icon;
            return (
              <div key={idx} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${act.tone}`}>
                    <Icon className="h-3 w-3" /> {act.badge}
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900">{act.title}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{act.detail}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Graphical Charts Row: Bengaluru Zone Donut + Category Demand Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Donut: Where Orders Are Going */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Where Orders Are Going</h3>
              <p className="text-[11px] text-slate-500">Parcel share across Bengaluru delivery zones</p>
            </div>
            <Truck className="h-4 w-4 text-slate-400" />
          </div>

          {zoneSlices.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">Run a shift to see zone demand.</p>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <svg viewBox="0 0 120 120" className="w-36 h-36 shrink-0 -rotate-90">
                <circle cx="60" cy="60" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="16" />
                {zoneSlices.map((s) => (
                  <circle
                    key={s.zone}
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke={s.stroke}
                    strokeWidth="16"
                    strokeDasharray={`${s.len} ${circ}`}
                    strokeDashoffset={s.offset}
                  />
                ))}
              </svg>
              <div className="flex-1 w-full space-y-2.5 text-xs">
                {zoneSlices.map((s) => (
                  <div key={s.zone} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: s.stroke }} />
                      <span className="font-semibold text-slate-800">{s.zone}</span>
                      <span className="text-[11px] text-slate-400">({s.topArea})</span>
                    </div>
                    <span className="font-mono font-semibold text-slate-900">
                      {s.pct}% ({s.count})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bars: What Customers Are Buying */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">What Customers Are Buying</h3>
              <p className="text-[11px] text-slate-500">Top product categories &amp; sales value</p>
            </div>
            <ShoppingBag className="h-4 w-4 text-slate-400" />
          </div>

          {insights.categories.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No product categories scanned yet.</p>
          ) : (
            <div className="space-y-3">
              {insights.categories.slice(0, 5).map((c) => {
                const w = Math.round((c.count / maxCat) * 100);
                return (
                  <div key={c.category} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-800">
                        {c.category}
                        {c.fragile_count > 0 && (
                          <span className="ml-2 rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] text-amber-700">
                            {c.fragile_count} fragile
                          </span>
                        )}
                      </span>
                      <span className="text-slate-600 font-medium">
                        {c.count} orders • ₹{c.revenue.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-sky-500 rounded-full" style={{ width: `${w}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Top Neighborhoods & Courier Partners */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Busiest Bengaluru Neighborhoods</h3>
              <p className="text-[11px] text-slate-500">Filter by delivery zone to spot local demand</p>
            </div>
            <div className="flex flex-wrap gap-1">
              {['ALL', 'South-A', 'East-B', 'West-C', 'North-D'].map((zf) => (
                <button
                  key={zf}
                  onClick={() => setSelectedZone(zf)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium border transition ${
                    selectedZone === zf ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {zf}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {visibleRegions.map((r) => {
              const st = ZONE_META[r.zone]?.bar || 'bg-slate-600';
              return (
                <div key={`${r.locality}-${r.pin}`} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">
                      {r.locality} <span className="text-slate-400 font-mono text-[11px]">({r.pin})</span>
                    </span>
                    <span className="text-slate-600 font-semibold">
                      {r.count} orders • ₹{r.revenue.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full ${st}`} style={{ width: `${Math.round((r.count / maxReg) * 100)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Courier Partners &amp; Payment Split</h3>
              <p className="text-[11px] text-slate-500">Which carriers bring the most volume</p>
            </div>
            <Users className="h-4 w-4 text-slate-400" />
          </div>

          {/* Prepaid vs COD Visual Bar */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-emerald-700">Prepaid {data.prepaidPct}%</span>
              <span className="text-amber-700">COD {data.codPct}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-amber-400 overflow-hidden flex">
              <div className="h-full bg-emerald-500" style={{ width: `${data.prepaidPct}%` }} />
            </div>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {insights.companies.slice(0, 5).map((c) => (
              <div key={c.company} className="py-2 flex items-center justify-between">
                <span className="font-medium text-slate-800">{c.company}</span>
                <span className="text-slate-600 font-semibold">
                  {c.count} parcels • ₹{c.revenue.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
