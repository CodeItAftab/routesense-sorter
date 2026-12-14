import { useMemo, useState } from 'react';
import { Building2, IndianRupee, MapPin, PackageCheck, Sparkles, TrendingUp } from 'lucide-react';
import type { InsightsResponse } from '../types';

interface Props {
  insights: InsightsResponse | null;
}

const ZONE_STYLE: Record<string, { badge: string; bar: string; crate: string }> = {
  'South-A': { badge: 'bg-sky-50 text-sky-700 border-sky-200', bar: 'bg-sky-500', crate: 'Crate A' },
  'East-B': { badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', bar: 'bg-emerald-500', crate: 'Crate B' },
  'West-C': { badge: 'bg-amber-50 text-amber-700 border-amber-200', bar: 'bg-amber-500', crate: 'Crate C' },
  'North-D': { badge: 'bg-violet-50 text-violet-700 border-violet-200', bar: 'bg-violet-500', crate: 'Crate D' },
};

export function InsightsView({ insights }: Props) {
  const [selectedPin, setSelectedPin] = useState<string | null>(null);

  const selectedRegion = useMemo(() => {
    if (!insights?.regions?.length) return null;
    return insights.regions.find((r) => r.pin === selectedPin) || insights.regions[0];
  }, [insights, selectedPin]);

  const zoneSummary = useMemo(() => {
    const map: Record<string, { zone: string; count: number; revenue: number; fragile: number; topArea: string; topAreaCnt: number }> = {};
    for (const r of insights?.regions || []) {
      const z = r.zone || 'Other';
      if (!map[z]) map[z] = { zone: z, count: 0, revenue: 0, fragile: 0, topArea: r.locality, topAreaCnt: 0 };
      map[z].count += r.count;
      map[z].revenue += r.revenue;
      map[z].fragile += r.fragile_count;
      if (r.count > map[z].topAreaCnt) {
        map[z].topArea = r.locality;
        map[z].topAreaCnt = r.count;
      }
    }
    return Object.values(map).sort((a, b) => b.count - a.count);
  }, [insights]);

  if (!insights) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
        Loading business intelligence &amp; delivery zone insights...
      </div>
    );
  }

  const maxCat = Math.max(...(insights.categories.map((c) => c.count) || [1]), 1);
  const maxReg = Math.max(...(insights.regions.map((r) => r.count) || [1]), 1);
  const totalPay = Math.max(insights.payment_split.PREPAID + insights.payment_split.COD, 1);
  const prepaidPct = Math.round((insights.payment_split.PREPAID / totalPay) * 100);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Business Intelligence &amp; Hub Zone Insights</h1>
        <p className="text-xs text-slate-500">
          Plain-English customer demand, product mix, and revenue insights extracted from scanned parcel labels
        </p>
      </div>

      {/* Top Executive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Shipments Analyzed</span>
            <PackageCheck className="h-4 w-4 text-sky-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{insights.total_parcels}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{insights.regions.length} active Bengaluru PINs</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Gross Order Value</span>
            <IndianRupee className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">₹{insights.total_revenue.toLocaleString()}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Prepaid {prepaidPct}% • COD {100 - prepaidPct}%</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Busiest Delivery Area</span>
            <MapPin className="h-4 w-4 text-amber-500" />
          </div>
          <div className="text-lg font-bold text-slate-900 mt-1 truncate">{insights.regions[0]?.locality || '-'}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {insights.regions[0] ? `${insights.regions[0].count} parcels • ${insights.regions[0].top_category}` : 'No parcels yet'}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>ML Auto-Recovered</span>
            <Sparkles className="h-4 w-4 text-violet-500" />
          </div>
          <div className="text-2xl font-bold text-violet-700 mt-1">{insights.ml_recovered_total}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Saved from Exception Crate X</div>
        </div>
      </div>

      {/* Actionable Business Inferences */}
      {insights.inferences.length > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 text-white p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
            <TrendingUp className="h-4 w-4" /> Key Business Takeaways &amp; Recommendations
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs text-slate-200">
            {insights.inferences.map((inf, idx) => (
              <div key={idx} className="rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5 flex items-start gap-2">
                <span className="rounded bg-sky-500/20 text-sky-300 px-1.5 py-0.5 text-[10px] font-bold shrink-0">INSIGHT {idx + 1}</span>
                <span>{inf}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Zone-by-Zone Hub Summary */}
      {zoneSummary.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {zoneSummary.map((z) => {
            const st = ZONE_STYLE[z.zone] || { badge: 'bg-slate-100 text-slate-700 border-slate-200', bar: 'bg-slate-600', crate: 'Zone' };
            return (
              <div key={z.zone} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${st.badge}`}>{z.zone}</span>
                  <span className="text-xs font-mono font-semibold text-slate-500">{st.crate}</span>
                </div>
                <div className="text-xl font-bold text-slate-900">{z.count} parcels</div>
                <div className="text-xs text-slate-600">
                  Value: <b className="text-emerald-700">₹{z.revenue.toLocaleString()}</b> • Top: <b>{z.topArea}</b>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Clickable Neighborhood Demand Leaderboard + Area Drilldown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Neighborhood Demand Breakdown (Click Any Area to Inspect)</h3>
            <p className="text-[11px] text-slate-500">Ranked by parcel volume across your Bengaluru hub PIN codes</p>
          </div>
          {insights.regions.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">Run the simulator to populate neighborhood demand.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {insights.regions.map((r) => {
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
                        <span className="font-mono text-[11px] text-slate-500">({r.pin})</span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.badge}`}>{r.zone}</span>
                      </div>
                      <span className="font-semibold text-slate-900">{r.count} parcels • ₹{r.revenue.toLocaleString()}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className={`h-full rounded-full ${st.bar}`} style={{ width: `${Math.round((r.count / maxReg) * 100)}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Region Drilldown Panel */}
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
                <p className="text-xs text-slate-500">{selectedRegion.state}</p>

                <div className="grid grid-cols-2 gap-3 mt-4 text-xs">
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                    <div className="text-slate-500">Parcels</div>
                    <div className="text-lg font-bold text-slate-900">{selectedRegion.count}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                    <div className="text-slate-500">Order Value</div>
                    <div className="text-lg font-bold text-emerald-700">₹{selectedRegion.revenue.toLocaleString()}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                    <div className="text-slate-500">Top Category</div>
                    <div className="text-sm font-semibold text-slate-900">{selectedRegion.top_category}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                    <div className="text-slate-500">Top Carrier</div>
                    <div className="text-sm font-semibold text-slate-900 truncate">{selectedRegion.top_company}</div>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-700 mb-2">Products Bought in {selectedRegion.locality}</div>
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
            <p className="text-xs text-slate-500">Select any neighborhood to view its customer demand.</p>
          )}
        </div>
      </div>

      {/* Category Demand & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Product Category Demand</h3>
          <div className="space-y-2.5">
            {insights.categories.map((c) => (
              <div key={c.category} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-800">{c.category}</span>
                  <span className="text-slate-500">
                    {c.count} parcels • ₹{c.revenue.toLocaleString()}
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
            <h3 className="text-sm font-semibold text-slate-900">Top Shipped Products</h3>
            <Building2 className="h-4 w-4 text-slate-400" />
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {insights.top_skus.slice(0, 6).map((s) => (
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
      </div>
    </div>
  );
}
