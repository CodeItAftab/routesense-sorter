import { useMemo, useState } from 'react';
import {
  IndianRupee,
  MapPin,
  Package,
  ShoppingBag,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import type { InsightsResponse } from '../types';

interface Props {
  insights: InsightsResponse | null;
}

const ZONE_META: Record<string, { stroke: string; bar: string; badge: string }> = {
  'South-A': { stroke: '#0ea5e9', bar: 'bg-sky-500', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  'East-B': { stroke: '#10b981', bar: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  'West-C': { stroke: '#f59e0b', bar: 'bg-amber-500', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  'North-D': { stroke: '#8b5cf6', bar: 'bg-violet-500', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
};

export function InsightsView({ insights }: Props) {
  const [selectedZone, setSelectedZone] = useState<string>('ALL');

  const data = useMemo(() => {
    if (!insights) return null;
    const totalP = Math.max(insights.total_parcels, 1);
    const avgOrder = Math.round(insights.total_revenue / totalP);

    const totalPay = Math.max(insights.payment_split.PREPAID + insights.payment_split.COD, 1);
    const prepaidPct = Math.round((insights.payment_split.PREPAID / totalPay) * 100);
    const codPct = 100 - prepaidPct;
    const codCash = insights.payment_split.COD_VAL || 0;

    const zoneMap: Record<
      string,
      { zone: string; count: number; revenue: number; topArea: string; topAreaCnt: number }
    > = {};
    for (const r of insights.regions) {
      const z = r.zone || 'Other';
      if (!zoneMap[z]) zoneMap[z] = { zone: z, count: 0, revenue: 0, topArea: r.locality, topAreaCnt: 0 };
      zoneMap[z].count += r.count;
      zoneMap[z].revenue += r.revenue;
      if (r.count > zoneMap[z].topAreaCnt) {
        zoneMap[z].topArea = r.locality;
        zoneMap[z].topAreaCnt = r.count;
      }
    }
    const zones = Object.values(zoneMap).sort((a, b) => b.count - a.count);
    const topZone = zones[0];

    return {
      totalP,
      avgOrder,
      prepaidPct,
      codPct,
      codCash,
      zones,
      topZone,
    };
  }, [insights]);

  const visibleRegions = useMemo(() => {
    if (!insights?.regions) return [];
    const list = selectedZone === 'ALL' ? insights.regions : insights.regions.filter((r) => r.zone === selectedZone);
    return list.slice(0, 8);
  }, [insights, selectedZone]);

  if (!insights || !data) {
    return (
      <div className="rounded-xl bg-white border border-slate-200/80 p-10 text-center text-sm text-slate-500">
        Loading customer &amp; sales data...
      </div>
    );
  }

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
          Real customer demand, top-selling products, area-wise sales value, and courier volume from scanned parcel labels
        </p>
      </div>

      {/* Row 1: 4 Real Business KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-slate-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center shrink-0">
            <Package className="h-5 w-5 text-sky-600" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500">Total Orders</div>
            <div className="text-xl font-bold text-slate-900 font-mono-num">{insights.total_parcels}</div>
            <div className="text-[11px] text-slate-500 truncate">{insights.regions.length} Bengaluru PINs</div>
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
            <IndianRupee className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500">Total Sales Value</div>
            <div className="text-xl font-bold text-slate-900 font-mono-num">₹{insights.total_revenue.toLocaleString()}</div>
            <div className="text-[11px] text-slate-500 truncate">Avg ₹{data.avgOrder.toLocaleString()} per order</div>
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
            <MapPin className="h-5 w-5 text-amber-600" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500">Highest Demand Zone</div>
            <div className="text-lg font-bold text-slate-900 truncate">{data.topZone ? data.topZone.zone : '—'}</div>
            <div className="text-[11px] text-slate-500 truncate">
              {data.topZone ? `Top area: ${data.topZone.topArea}` : 'No orders yet'}
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-violet-50 border border-violet-100 flex items-center justify-center shrink-0">
            <Wallet className="h-5 w-5 text-violet-600" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500">Cash on Delivery (COD)</div>
            <div className="text-xl font-bold text-slate-900 font-mono-num">₹{data.codCash.toLocaleString()}</div>
            <div className="text-[11px] text-slate-500 truncate">{data.prepaidPct}% Prepaid • {data.codPct}% COD</div>
          </div>
        </div>
      </div>

      {/* Row 2: Graphical Zone Share Donut + Category Demand Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Orders by Bengaluru Zone</h3>
              <p className="text-xs text-slate-500">Exact parcel count, share, and sales value per zone</p>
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
                  <div key={s.zone} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: s.stroke }} />
                      <span className="font-semibold text-slate-800">{s.zone}</span>
                      <span className="text-[11px] text-slate-400 truncate">({s.topArea})</span>
                    </div>
                    <span className="font-mono-num font-semibold text-slate-900 shrink-0">
                      {s.count} ({s.pct}%) • ₹{s.revenue.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">What Customers Are Buying</h3>
              <p className="text-xs text-slate-500">Order volume and revenue by product category</p>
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
                      <span className="text-slate-600 font-medium font-mono-num">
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

      {/* Row 3: Real Area Demand + Top Selling Products & Courier Partners */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Top Bengaluru Areas (PIN-Level Demand)</h3>
              <p className="text-xs text-slate-500">Filter by zone to see exact neighborhood order volume</p>
            </div>
            <div className="flex flex-wrap gap-1">
              {['ALL', 'South-A', 'East-B', 'West-C', 'North-D'].map((zf) => (
                <button
                  key={zf}
                  onClick={() => setSelectedZone(zf)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border transition ${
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
                      {r.locality} <span className="text-slate-400 font-mono-num text-[11px]">({r.pin})</span>
                      <span className="text-slate-400 text-[11px] ml-2">• Top: {r.top_category}</span>
                    </span>
                    <span className="text-slate-700 font-semibold font-mono-num">
                      {r.count} • ₹{r.revenue.toLocaleString()}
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

        <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Top Selling Products &amp; Carriers</h3>
              <p className="text-xs text-slate-500">Most frequently shipped SKUs &amp; courier share</p>
            </div>
            <Users className="h-4 w-4 text-slate-400" />
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {insights.top_skus.slice(0, 5).map((s) => (
              <div key={s.sku} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 truncate">{s.product_name}</div>
                  <div className="text-[11px] text-slate-400">{s.category}</div>
                </div>
                <div className="text-right shrink-0 font-mono-num">
                  <div className="font-semibold text-slate-900">{s.count} sold</div>
                  <div className="text-[11px] text-emerald-700">₹{s.revenue.toLocaleString()}</div>
                </div>
              </div>
            ))}
          </div>

          {insights.companies.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Courier Volume</div>
              <div className="flex flex-wrap gap-1.5">
                {insights.companies.slice(0, 5).map((c) => (
                  <span key={c.company} className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1 text-[11px] text-slate-700">
                    <b>{c.company}</b>: {c.count}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
