'use client';
/**
 * ShowroomDoctorPanel.tsx — "Showroom Doctor" scorecard (Phase 1 UI).
 * Fetches GET /api/showrooms/:id/doctor (owner/admin) and renders the
 * deterministic diagnosis: score, sub-grades, prioritized findings with
 * fix deep-links into the builder.
 */
import React, { useState } from 'react';
import { apiFetch } from '@/lib/api/client';
import { useTranslation } from 'react-i18next';
import '@/lib/english/studio';
import { Loader2, Stethoscope, AlertTriangle, CheckCircle2, ExternalLink, Sparkles } from 'lucide-react';

interface Finding { id: string; severity: 'critical'|'high'|'medium'|'low'; area: string; message: string;
  fix?: { type: string; sections?: string[]; sectionKey?: string } }
interface Report { score: number; grades: { completeness: number; health: number; freshness: number };
  sector: string; findings: Finding[]; history?: Array<{ score: string; created_at: string }> }

const SEV: Record<string, string> = {
  critical: 'bg-destructive/10 text-destructive border-destructive/30',
  high: 'bg-primary/10 text-primary border-primary/30',
  medium: 'bg-primary/10 text-primary border-primary/30',
  low: 'bg-primary/10 text-primary border-primary/30',
};

export default function ShowroomDoctorPanel({ showroomId }: { showroomId: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<Report & { narrative?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [narrating, setNarrating] = useState(false);
  const [rechecking, setRechecking] = useState<string | null>(null);

  const recheckSource = async (sectionKey: string) => {
    setRechecking(sectionKey);
    try {
      await apiFetch(`/api/showrooms/${showroomId}/recheck/${sectionKey}`, { method: 'POST', credentials: 'include' });
      const res = await apiFetch(`/api/showrooms/${showroomId}/doctor`, { credentials: 'include' });
      if (res.ok) setReport(await res.json());
    } catch { /* non-fatal */ } finally { setRechecking(null); }
  };

  const narrate = async () => {
    if (!report || narrating) return;
    setNarrating(true);
    try {
      const res = await apiFetch(`/api/showrooms/${showroomId}/doctor?narrate=1`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setReport(data);
      }
    } catch { /* best-effort */ } finally { setNarrating(false); }
  };

  const run = async () => {
    setOpen((v) => !v);
    if (report || loading) return;
    setLoading(true); setError(null);
    try {
      const res = await apiFetch(`/api/showrooms/${showroomId}/doctor`, { credentials: 'include' });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`);
      setReport(await res.json());
    } catch (e) {
      setError((e as Error).message || t('studio.doctor.failed'));
    } finally {
      setLoading(false);
    }
  };

  const hasSectionFix = report?.findings.some((f) => f.fix?.type === 'add_sections');

  return (
    <div className="w-full">
      <button onClick={run}
        className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-success/10 text-success hover:bg-success/20 inline-flex items-center gap-1.5">
        <Stethoscope className="w-3.5 h-3.5" /> {open ? t('studio.doctor.hide') : t('studio.doctor.health')}
      </button>

      {open && (
        <div className="relative mt-2 rounded-xl border border-border/50 bg-card p-3 space-y-3">
          {loading && <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
            <Loader2 className="w-4 h-4 animate-spin" /> {t('studio.doctor.analyzing')}</div>}
          {error && <p className="text-xs text-destructive">{error}</p>}

          {report && (
            <>
              <div className="flex items-center gap-4">
                <div className="text-center shrink-0">
                  <p className={`text-2xl font-bold font-mono ${report.score >= 80 ? 'text-success' : report.score >= 55 ? 'text-primary' : 'text-destructive'}`}>
                    {report.score}
                  </p>
                  <p className="text-xs uppercase text-muted-foreground">{t('studio.doctor.score')}</p>
                </div>
                <div className="flex-1 space-y-1.5">
                  {(['completeness', 'health', 'freshness'] as const).map((k) => (
                    <div key={k} className="flex items-center gap-2">
                      <span className="text-xs w-20 capitalize text-muted-foreground">{t(`studio.doctor.grade.${k}`)}</span>
                      <div className="flex-1 h-1.5 rounded-full bg-secondary overflow-hidden">
                        <div className={`h-full rounded-full ${report.grades[k] >= 80 ? 'bg-success' : report.grades[k] >= 50 ? 'bg-primary' : 'bg-destructive'}`}
                          style={{ width: `${report.grades[k]}%` }} />
                      </div>
                      <span className="text-xs font-mono w-8 text-right">{report.grades[k]}</span>
                    </div>
                  ))}
                </div>
                {report.history && report.history.length > 1 && (
                  <div className="absolute right-4 top-14 flex items-end gap-0.5 h-8" title={t('studio.doctor.history')}>
                    {report.history.slice(0, 10).reverse().map((h, i) => (
                      <div key={i} className="w-1.5 rounded-sm bg-brand-secondary/60"
                        style={{ height: `${Math.max(8, Number(h.score))}%` }} title={`${h.score} · ${new Date(h.created_at).toLocaleDateString()}`} />
                    ))}
                  </div>
                )}
                <div className="shrink-0 flex flex-col items-end gap-1">
                  <span className="text-xs font-mono px-2 py-0.5 rounded-lg bg-secondary/60">{report.sector}</span>
                  <button onClick={narrate} disabled={narrating}
                    className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-lg bg-brand-secondary/10 text-brand-secondary hover:bg-brand-secondary/20 disabled:opacity-50">
                    {narrating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                    {t('studio.doctor.advisor')}
                  </button>
                </div>
              </div>

              {report.narrative && (
                <div className="rounded-xl border border-brand-secondary/20 bg-brand-secondary/5 p-3">
                  <p className="text-xs font-semibold uppercase text-brand-secondary mb-1 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> {t('studio.doctor.advisor')}
                  </p>
                  <p className="text-xs whitespace-pre-wrap leading-relaxed">{report.narrative}</p>
                </div>
              )}

              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {report.findings.length === 0 && (
                  <p className="text-xs text-success flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {t('studio.doctor.noIssues')}</p>
                )}
                {report.findings.map((f) => (
                  <div key={f.id} className={`flex items-start gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${SEV[f.severity]}`}>
                    <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                    <span className="flex-1">{f.message}</span>
                    {f.fix?.type === 'add_sections' && (
                      <a href={`/showroom/create?edit=${showroomId}&add=${(f.fix.sections || []).join(',')}`}
                        className="shrink-0 inline-flex items-center gap-1 font-semibold underline underline-offset-2">
                        {t('studio.doctor.fix')} <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {f.fix?.type === 'recheck_source' && (
                      <button onClick={() => recheckSource(f.fix!.sectionKey!)} disabled={rechecking === f.fix!.sectionKey}
                        className="shrink-0 inline-flex items-center gap-1 font-semibold underline underline-offset-2 disabled:opacity-50">
                        {rechecking === f.fix!.sectionKey ? <Loader2 className="w-3 h-3 animate-spin" /> : null} {t('studio.doctor.recheck')}
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {hasSectionFix && (
                <a href={`/showroom/create?edit=${showroomId}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-primary text-white hover:opacity-90">
                  <ExternalLink className="w-3.5 h-3.5" /> {t('studio.doctor.openBuilder')}
                </a>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
