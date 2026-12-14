import { Brain, Download, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { MlStatusResponse } from '../types';

interface Props {
  mlStatus: MlStatusResponse | null;
  token: string;
}

export function MlView({ mlStatus, token }: Props) {
  const handleExport = async () => {
    const data = await api.exportMlJsonl(token);
    const blob = new Blob([data], { type: 'application/x-ndjson' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'routesense-v3-ml-training.jsonl';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!mlStatus) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
        Loading self-learning ML model state...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Self-Learning ML Adaptation Engine</h1>
          <p className="text-xs text-slate-500">
            Continuously learns from your team&apos;s exception fixes and clean QR scans to auto-recover damaged labels
          </p>
        </div>
        <button
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 text-white px-3.5 py-2 text-xs font-medium hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" /> Export RapidOCR Training JSONL
        </button>
      </div>

      {/* Plain-English 3-Step Explainer */}
      <div className="rounded-2xl bg-slate-900 text-white p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1">
          <div className="font-semibold text-sky-300">1. Learns Automatically (Zero Extra Work)</div>
          <p className="text-slate-300">
            Every clean QR scan acts as a teacher, and every Exception you resolve feeds a human-verified correction sample into DynamoDB.
          </p>
        </div>
        <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1">
          <div className="font-semibold text-emerald-300">2. Builds Word Weights &amp; Typo Matrix</div>
          <p className="text-slate-300">
            Maps neighborhood/address text tokens (e.g. &ldquo;koramangala&rdquo; &rarr; 560101) and learns OCR character typos (like O&rarr;0, S&rarr;5).
          </p>
        </div>
        <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1">
          <div className="font-semibold text-violet-300">3. Auto-Saves Damaged Labels Next Time</div>
          <p className="text-slate-300">
            When a blurry or scuffed label arrives later, the model recovers its PIN &amp; Crate automatically instead of sending it to Exception Crate X.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Total Training Samples</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{mlStatus.total_samples}</div>
          <div className="text-[11px] text-slate-500">{mlStatus.classes} learned PIN classes</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Operator Corrections (HIL)</div>
          <div className="text-2xl font-bold text-sky-700 mt-1">{mlStatus.human_samples}</div>
          <div className="text-[11px] text-slate-500">From resolved exceptions</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">QR Self-Supervised Teacher</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{mlStatus.teacher_samples}</div>
          <div className="text-[11px] text-slate-500">{mlStatus.vocab_size} learned OCR tokens</div>
        </div>
        <div className="rounded-2xl bg-violet-50 border border-violet-200 p-4">
          <div className="flex items-center justify-between text-xs text-violet-700">
            <span>Auto-Recovered by ML</span>
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="text-2xl font-bold text-violet-900 mt-1">{mlStatus.auto_recovered_count}</div>
          <div className="text-[11px] text-violet-700">Saved from Exception Crate X</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Brain className="h-4 w-4 text-violet-600" /> Learned OCR Token Weights &amp; Confusion Matrix
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(mlStatus.confusion_pairs).map(([pair, cnt]) => (
              <span key={pair} className="rounded-lg bg-violet-50 border border-violet-200 px-2 py-1 text-xs font-mono text-violet-800">
                {pair} (×{cnt})
              </span>
            ))}
          </div>
          <div className="divide-y divide-slate-100 text-xs mt-2">
            {mlStatus.top_tokens.slice(0, 8).map((t, i) => (
              <div key={`${t.pin}-${t.token}-${i}`} className="py-1.5 flex items-center justify-between">
                <span className="font-mono text-slate-800">"{t.token}" → PIN {t.pin}</span>
                <span className="font-semibold text-slate-600">weight {t.weight}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Recent Operator-Verified Feedback Samples</h3>
          {mlStatus.recent_feedback.length === 0 ? (
            <p className="text-xs text-slate-500">Resolve any parcel in the Exceptions tab to feed a live training sample.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {mlStatus.recent_feedback.slice(0, 8).map((f) => (
                <div key={f.event_id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-slate-900">
                      {f.raw_pin || 'Unreadable'} → <span className="text-emerald-700 font-semibold">{f.corrected_pin}</span> (Crate {f.corrected_bin})
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {f.corrected_locality || '-'} • Resolved by {f.resolved_by}
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400">{new Date(f.ts).toLocaleTimeString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
