import { CheckCircle2, Eye, ScanLine, X, AlertTriangle } from 'lucide-react';
import type { ParcelRecord } from '../types';

interface Props {
  parcel: ParcelRecord | null;
  onClose: () => void;
}

export function LabelInspectorModal({ parcel, onClose }: Props) {
  if (!parcel) return null;
  const isExc = parcel.decided_bin === 'X';
  const confPct = parcel.ocr_confidence ? `${Math.round(parcel.ocr_confidence * 100)}%` : '—';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <Eye className="h-4 w-4 text-slate-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              Parcel Vision & Routing Inspector — {parcel.awb || 'Unidentified Label'}
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
          {/* Actual Label Photo */}
          <div className="space-y-2.5">
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">Captured Camera Frame</div>
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[4/3] flex items-center justify-center">
              {parcel.image_url ? (
                <img src={parcel.image_url} alt="Parcel label" className="w-full h-full object-cover" />
              ) : (
                <div className="text-xs text-slate-400 text-center p-6">No photo captured (camera failure or setup event)</div>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-slate-400">Method</div>
                <div className="font-semibold text-slate-900 uppercase mt-0.5">{parcel.vision_method || 'none'}</div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-slate-400">Confidence</div>
                <div className="font-mono-num font-semibold text-slate-900 mt-0.5">{confPct}</div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-slate-400">Target Crate</div>
                <div className={`font-semibold mt-0.5 ${isExc ? 'text-rose-600' : 'text-emerald-600'}`}>
                  Crate {parcel.decided_bin || '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Pipeline Operations & Extracted Data */}
          <div className="space-y-4">
            <div>
              <div className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">Cloud Vision & Rule Trace</div>
              <div className="space-y-2">
                {(parcel.vision_steps && parcel.vision_steps.length > 0
                  ? parcel.vision_steps
                  : [parcel.matched_rule || `Result: Crate ${parcel.decided_bin || '—'} (${parcel.reason_code || 'Pending'})`]
                ).map((step, i) => (
                  <div key={i} className="flex items-start gap-2.5 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700">
                    {isExc && i === (parcel.vision_steps?.length || 1) - 1 ? (
                      <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                    )}
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>

            {parcel.vision_lines && parcel.vision_lines.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">
                  <ScanLine className="h-3.5 w-3.5" /> Extracted Label Text
                </div>
                <div className="rounded-xl bg-slate-900 text-slate-200 p-3 font-mono-num text-[11px] space-y-1 max-h-32 overflow-y-auto">
                  {parcel.vision_lines.map((line, i) => (
                    <div key={i} className="truncate">{line}</div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              <div className="rounded-lg border border-slate-200 p-2.5">
                <div className="text-slate-400">PIN / Locality</div>
                <div className="font-mono-num font-semibold text-slate-900 mt-0.5">
                  {parcel.pin || '—'} {parcel.locality ? `(${parcel.locality})` : ''}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-2.5">
                <div className="text-slate-400">Decision Time</div>
                <div className="font-mono-num font-semibold text-slate-900 mt-0.5">
                  {parcel.decision_ms ? `${parcel.decision_ms} ms` : '—'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
