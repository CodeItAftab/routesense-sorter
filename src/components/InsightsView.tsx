import { useMemo, useState } from 'react';
import { Building2, IndianRupee, MapPin, PackageCheck, Sparkles, TrendingUp } from 'lucide-react';
import type { InsightsResponse } from '../types';

interface Props {
  insights: InsightsResponse | null;
}

const ZONE_COLOR: Record<string, string> = {
  'South-A': '#0ea5e9',
  'East-B': '#10b981',
  'West-C': '#f59e0b',
  'North-D': '#8b5cf6',
};

// Project India lat (7..34) & lng (68..96) into SVG (420 x 460)
function projectIndia(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - 68) / (96 - 68)) * 340 + 40;
  const y = ((34 - lat) / (34 - 7)) * 380 + 35;
  return { x: Math.max(30, Math.min(390, x)), y: Math.max(25, Math.min(430, y)) };
}

export function InsightsView({ insights }: Props) {
  const [selectedPin, setSelectedPin] = useState<string | null>(null);

  const selectedRegion = useMemo(() => {
    if (!insights?.regions?.length) return null;
    return insights.regions.find((r) => r.pin === selectedPin) || insights.regions[0];
  }, [insights, selectedPin]);

  if (!insights) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
        Loading business intelligence &amp; regional demand insights...
      </div>
    );
  }

  const maxCat = Math.max(...(insights.categories.map((c) => c.count) || [1]), 1);
  const totalPay = Math.max(insights.payment_split.PREPAID + insights.payment_split.COD, 1);
  const prepaidPct = Math.round((insights.payment_split.PREPAID / totalPay) * 100);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Business Intelligence &amp; Regional Demand Map</h1>
        <p className="text-xs text-slate-500">
          Actionable customer, product, courier &amp; geographic insights extracted from live parcel labels (click any city on the map to drill down)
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
          <div className="text-[11px] text-slate-500 mt-0.5">{insights.regions.length} active delivery PINs</div>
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
            <span>Top Demand Region</span>
            <MapPin className="h-4 w-4 text-amber-500" />
          </div>
          <div className="text-lg font-bold text-slate-900 mt-1 truncate">{insights.regions[0]?.city || '-'}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {insights.regions[0] ? `${insights.regions[0].count} parcels • ${insights.regions[0].top_category}` : 'No data yet'}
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

      {/* Plain-English Actionable Inferences */}
      {insights.inferences.length > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 text-white p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
            <TrendingUp className="h-4 w-4" /> Automated Business Inferences
          </div>
          <ul className="space-y-1.5 text-xs text-slate-200">
            {insights.inferences.map((inf, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-sky-400 font-bold">•</span>
                <span>{inf}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Interactive India Map + Region Drilldown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-slate-950 text-white border border-slate-800 p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold">Interactive Pan-India Delivery Demand Map</h3>
              <p className="text-[11px] text-slate-400">Bubble size = parcel volume • Click any city node to inspect products &amp; revenue</p>
            </div>
            <div className="flex flex-wrap gap-2 text-[10px]">
              {Object.entries(ZONE_COLOR).map(([z, clr]) => (
                <span key={z} className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: clr }} /> {z}
                </span>
              ))}
            </div>
          </div>

          <svg viewBox="0 0 420 450" className="w-full h-80 bg-slate-900/60 rounded-xl border border-slate-800">
            {/* Subtle India Outline Polygon */}
            <polygon
              points="160,35 205,45 230,85 265,115 335,140 365,175 330,220 295,220 270,275 215,345 180,415 155,395 135,315 100,260 65,205 95,155 125,100"
              fill="#0f172a"
              stroke="#334155"
              strokeWidth="2"
            />
            {insights.regions.map((r) => {
              const { x, y } = projectIndia(r.lat, r.lng);
              const clr = ZONE_COLOR[r.zone] || '#94a3b8';
              const radius = Math.min(24, Math.max(7, 6 + Math.sqrt(r.count) * 3));
              const isSel = selectedRegion?.pin === r.pin;
              return (
                <g key={`${r.city}-${r.pin}`} onClick={() => setSelectedPin(r.pin)} className="cursor-pointer">
                  {isSel && <circle cx={x} cy={y} r={radius + 6} fill="none" stroke="#ffffff" strokeWidth="2" strokeDasharray="3 3" />}
                  <circle cx={x} cy={y} r={radius} fill={clr} opacity="0.82" stroke="#ffffff" strokeWidth={isSel ? 2 : 1} />
                  <text x={x} y={y - radius - 4} textAnchor="middle" fill="#e2e8f0" fontSize="9.5" fontWeight="600">
                    {r.city} ({r.count})
                  </text>
                </g>
              );
            })}
          </svg>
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
                  {selectedRegion.city} — {selectedRegion.locality}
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
                <div className="text-xs font-semibold text-slate-700 mb-2">What This Region Is Buying</div>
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
            <p className="text-xs text-slate-500">Select a city on the map to view regional demand.</p>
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
            <h3 className="text-sm font-semibold text-slate-900">Top Shipped Products &amp; Carriers</h3>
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
