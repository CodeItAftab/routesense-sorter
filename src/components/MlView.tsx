import { ArrowRight, Brain, CheckCircle2, Download, Sparkles, Wrench } from 'lucide-react';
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
        Loading Smart Label Recovery status...
      </div>
    );
  }

  // Filter out internal 3-gram tokens (tri:xxx) so hub managers only see readable area/brand keywords
  const readableKeywords = mlStatus.top_tokens.filter((t) => !t.token.startsWith('tri:')).slice(0, 8);
  const confusionList = Object.entries(mlStatus.confusion_pairs);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Smart Label Recovery (Self-Learning)</h1>
          <p className="text-xs text-slate-500">
            Reduces manual sorting work by automatically learning how to rescue smudged, torn, or misprinted parcel labels
          </p>
        </div>
        <button
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 px-3.5 py-2 text-xs font-medium hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" /> Export Training Data (.jsonl)
        </button>
      </div>

      {/* Concrete Before -> After Visual Example */}
      <div className="rounded-2xl bg-slate-900 text-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-sky-300">
            Why This Exists: How Damaged Labels Stop Going to Exception Crate X
          </div>
          <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            Active &amp; Learning Live
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center text-xs">
          <div className="rounded-xl bg-rose-500/10 border border-rose-400/30 p-3.5 space-y-1">
            <div className="font-semibold text-rose-300">Problem: Damaged Scan</div>
            <p className="text-slate-300">
              Thermal printer smudges a zero into an &ldquo;O&rdquo;: <code className="text-white font-mono">560O38 • Indir...</code>
            </p>
            <div className="text-[11px] text-rose-200/80">Without learning → Rejected to Crate X</div>
          </div>

          <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1">
            <div className="font-semibold text-sky-300 flex items-center gap-1.5">
              <ArrowRight className="h-3.5 w-3.5" /> What RouteSense Learned
            </div>
            <p className="text-slate-300">
              1. Clean QR scans taught it &ldquo;indiranagar&rdquo; = <b className="text-white">560038</b>.
              <br />
              2. Operator fixes taught it <b className="text-white">O → 0</b> typo repair.
            </p>
          </div>

          <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/30 p-3.5 space-y-1">
            <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" /> Result: Auto-Sorted!
            </div>
            <p className="text-slate-300">
              Automatically repairs <code className="text-white font-mono">560O38 → 560038</code> and routes to{' '}
              <b className="text-white">Zone B</b> with zero human delay.
            </p>
          </div>
        </div>
      </div>

      {/* Plain-English Impact KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-violet-50 border border-violet-200 p-4">
          <div className="flex items-center justify-between text-xs text-violet-700 font-medium">
            <span>Manual Reviews Saved</span>
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="text-2xl font-bold text-violet-900 mt-1">{mlStatus.auto_recovered_count}</div>
          <div className="text-[11px] text-violet-700 mt-0.5">Damaged parcels auto-sorted without human help</div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Learned from Clean Scans</span>
            <Brain className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{mlStatus.teacher_samples}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Automatic examples across {mlStatus.classes} Bengaluru PINs</div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Learned from Your Team</span>
            <Wrench className="h-4 w-4 text-sky-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{mlStatus.human_samples}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Operator exception fixes permanently remembered</div>
        </div>
      </div>

      {/* Human-Readable Learned Patterns & Operator Corrections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">What the System Has Mastered</h3>
            <p className="text-[11px] text-slate-500">Common printer typos and area clues used when a PIN is unreadable</p>
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Printer / OCR Typos Auto-Fixed
            </div>
            {confusionList.length === 0 ? (
              <p className="text-xs text-slate-400">No typo repairs recorded yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {confusionList.map(([pair, cnt]) => (
                  <span key={pair} className="rounded-lg bg-violet-50 border border-violet-200 px-2.5 py-1 text-xs font-mono text-violet-800">
                    {pair} (fixed {cnt}×)
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Top Address Clues Learned
            </div>
            {readableKeywords.length === 0 ? (
              <p className="text-xs text-slate-400">Run a shift to build area keyword associations.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {readableKeywords.map((t, i) => (
                  <div key={`${t.pin}-${t.token}-${i}`} className="py-1.5 flex items-center justify-between">
                    <span className="text-slate-800">
                      Word <span className="font-mono font-semibold">&ldquo;{t.token}&rdquo;</span> → PIN{' '}
                      <span className="font-mono font-semibold text-sky-700">{t.pin}</span>
                    </span>
                    <span className="text-[11px] text-slate-500">Seen {t.weight}×</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Recent Fixes Taught by Your Team</h3>
            <p className="text-[11px] text-slate-500">Every time an operator resolves an exception, it appears here immediately</p>
          </div>
          {mlStatus.recent_feedback.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Resolve any parcel in the <b>Exceptions</b> tab to teach the system a new recovery pattern.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {mlStatus.recent_feedback.slice(0, 8).map((f) => (
                <div key={f.event_id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-slate-900">
                      {f.raw_pin || 'Unreadable'} → <span className="text-emerald-700 font-semibold">{f.corrected_pin}</span> (Crate {f.corrected_bin})
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {f.corrected_locality || '-'} • Taught by {f.resolved_by}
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
