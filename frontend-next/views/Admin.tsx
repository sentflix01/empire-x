'use client';
import { HEX } from '@/lib/colorTokens';
import SafeImage from '@/components/ui/SafeImage';
/**
 * Admin.tsx — Nodbusiness Platform Operations Hub
 *
 * Tabs:
 *  1. Overview      — key platform metrics + revenue chart + quick actions
 *  2. Users         — search, ban, promote, delete users
 *  3. Content       — posts + products moderation
 *  3a. Websites     — take a business website down or restore it (DECISIONS 2026-12-18)
 *  4. Orders        — order list with status overview
 *  5. Reports       — reported content queue
 *  6. Verification  — grant/revoke verified badges
 *  7. Feature Flags — live feature flag toggles (no redeploy)
 *  8. Platform      — live system health + DB pool + queue status
 *  9. Deletions     — owners' requests to delete an active business
 * 10. Appeals       — appeals against moderation decisions (NB-012)
 *
 * Every section pulls from real API endpoints.
 * Feature flags and system health sync with the DevOps page.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/AuthContext';
import client from '@/lib/api/client';
import { apiErrorBody } from '@/lib/apiErrorMessage';
import DeleteUserBlockedDialog, { type BlockedOrder, type DeleteUserBlock } from '@/components/admin/DeleteUserBlockedDialog';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import {
  Activity, AlertTriangle, BadgeCheck, Scale, BarChart3, CheckCircle2, Clock, Code2, Database, FileText, Flag, Globe,
  KanbanSquare, Loader2, Map, Package, RefreshCw, Search, Server,
  ShieldAlert, ShoppingBag, Sparkles, Terminal, Trash2, TrendingUp,
  Users, X, XCircle, Zap,
  Building2,
  Clapperboard,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import VerifiedBadge, { type VerificationType } from '@/components/ui/VerifiedBadge';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell,
} from 'recharts';
import ErrorBoundary from '@/components/ErrorBoundary';
import BusinessDeletionsPanel from '@/components/admin/BusinessDeletionsPanel';
import DeletedAccountsPanel from '@/components/admin/DeletedAccountsPanel';
import ReportsQueue from '@/components/admin/ReportsQueue';
import AppealsQueue from '@/components/admin/AppealsQueue';
import EnterprisePanel from '@/components/admin/EnterprisePanel';
import WebsitesPanel from '@/components/admin/WebsitesPanel';
import BannerSlidesPanel from '@/components/admin/BannerSlidesPanel';
import { fetchReports, removeAsAdmin, type ModerationReport } from '@/lib/api/moderation';

// ── Tab definition ────────────────────────────────────────────────────────────
const TABS = [
  { key: 'overview',   label: 'Overview',      icon: BarChart3,    color: 'text-primary'   },
  { key: 'users',      label: 'Users',         icon: Users,        color: 'text-primary'    },
  { key: 'content',    label: 'Content',       icon: FileText,     color: 'text-brand-secondary'  },
  { key: 'websites',   label: 'Websites',      icon: Globe,        color: 'text-primary'   },
  { key: 'enterprise', label: 'Enterprise',    icon: Building2,    color: 'text-brand-secondary' },
  { key: 'orders',     label: 'Orders',        icon: Package,      color: 'text-success' },
  { key: 'reports',    label: 'Reports',       icon: AlertTriangle,color: 'text-destructive'     },
  { key: 'appeals',    label: 'Appeals',       icon: Scale,        color: 'text-primary'     },
  { key: 'verify',     label: 'Verification',  icon: BadgeCheck,   color: 'text-primary'    },
  { key: 'banner',     label: 'Banner slides', icon: Clapperboard, color: 'text-primary'  },
  { key: 'flags',      label: 'Feature Flags', icon: Flag,         color: 'text-primary'  },
  { key: 'platform',   label: 'Platform',      icon: Server,       color: 'text-success'    },
  { key: 'deletions',  label: 'Deletions',     icon: Trash2,       color: 'text-destructive' },
] as const;
type TabKey = typeof TABS[number]['key'];

// ── Verification badge types ───────────────────────────────────────────────────
const VERIFY_TYPES = [
  { value: 'personal', label: 'Personal', color: HEX.primary, desc: 'Public figure / notable person' },
  { value: 'business', label: 'Business', color: HEX.brandSecondary, desc: 'Verified business or brand'    },
  { value: 'creator',  label: 'Creator',  color: HEX.primary, desc: 'Content creator / influencer'  },
  { value: 'official', label: 'Official', color: HEX.primary, desc: 'Nodbusiness official account'     },
];

// ── Status badge ─────────────────────────────────────────────────────────────
function StatusDot({ status }: { status: string }) {
  const map: Record<string, string> = {
    connected: 'bg-success', ok: 'bg-success',
    error: 'bg-destructive',         disconnected: 'bg-destructive',
    'not configured': 'bg-muted-foreground/30', misconfigured: 'bg-primary',
    local: 'bg-primary',       console: 'bg-muted-foreground/30',
  };
  return <span className={`inline-block w-2 h-2 rounded-full ${map[status] ?? 'bg-muted-foreground/30'}`} />;
}

// ── Metric card ───────────────────────────────────────────────────────────────
function MetricCard({ label, value, icon: Icon, color, bg, trend }: {
  label: string; value: number | string; icon: React.ComponentType<any>;
  color: string; bg: string; trend?: { value: number; up: boolean };
}) {
  return (
    <div className="bg-card rounded-2xl border border-border/50 p-5">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${bg}`}>
        <Icon className={`w-5 h-5 ${color}`} />
      </div>
      <p className="text-2xl font-bold tabular-nums">{typeof value === 'number' ? value.toLocaleString() : value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
      {trend !== undefined && (
        <p className={`text-[10px] font-mono mt-1 ${trend.up ? 'text-success' : 'text-destructive'}`}>
          {trend.up ? '↑' : '↓'} {Math.abs(trend.value)}% vs last month
        </p>
      )}
    </div>
  );
}

// ── Quick links to DevOps ─────────────────────────────────────────────────────
function DevOpsQuickLinks() {
  return (
    <div className="bg-primary border border-primary/20 rounded-2xl p-4 mb-4">
      <div className="flex items-center gap-2 mb-3">
        <KanbanSquare className="w-4 h-4 text-primary" />
        <p className="text-sm font-semibold">Developer Operations</p>
        <Link href="/admin/devops" className="ml-auto text-xs text-primary hover:underline flex items-center gap-1">
          Open DevOps Board <Code2 className="w-3 h-3" />
        </Link>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { label: 'Kanban Board',    href: '/admin/devops',           icon: KanbanSquare, desc: 'Bugs & features'  },
          { label: 'Strategy',        href: '/admin/devops',           icon: Map,          desc: 'Version roadmap'  },
          { label: 'System Health',   href: '/admin/devops',           icon: Server,       desc: 'Live services'    },
          { label: 'Changelog',       href: '/admin/devops',           icon: Activity,     desc: 'Release history'  },
        ].map(({ label, href, icon: Icon, desc }) => (
          <Link key={label} href={href}
            className="flex flex-col gap-1 p-3 rounded-xl bg-card/60 border border-border/40 hover:border-primary/40 hover:bg-secondary/30 transition-all group">
            <Icon className="w-4 h-4 text-primary group-hover:scale-110 transition-transform" />
            <p className="text-xs font-semibold">{label}</p>
            <p className="text-[10px] text-muted-foreground">{desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

// ── Platform Health Panel (synced with DevOps) ───────────────────────────────
function PlatformPanel() {
  const [health, setHealth]   = useState<any>(null);
  const [metrics, setMetrics] = useState<any>(null);
  const [devops,  setDevops]  = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [h, d] = await Promise.all([
        client.get('/api/health').then(r => r.data).catch((e: { services?: unknown }) => (e && typeof e === 'object' && e.services ? e : Promise.reject(e))),
        client.get('/api/devops/stats').then(r => r.data).catch(() => null),
      ]);
      setHealth(h);
      setDevops(d);
      try {
        const m = await client.get('/api/metrics').then(r => r.data);
        setMetrics(m);
      } catch { /* metrics needs admin */ }
    } catch { setHealth(null); }
    setLoading(false);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Platform Health</h2>
        <button onClick={refresh} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : !health ? (
        <div className="bg-destructive/10 border border-destructive/30 rounded-2xl p-4 text-sm text-destructive flex items-center gap-2">
          <XCircle className="w-4 h-4" /> Cannot reach backend. Check Render deployment.
        </div>
      ) : (
        <>
          {/* Service status grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: 'Database', icon: Database, value: health.services?.database ?? 'unknown', hint: 'Neon PostgreSQL' },
              { label: 'Redis',    icon: Zap,      value: health.services?.redis    ?? 'unknown', hint: 'Upstash Redis'  },
              { label: 'AI',       icon: Sparkles, value: health.services?.ai       ?? 'unknown', hint: 'Provider'       },
              { label: 'Email',    icon: Globe,    value: health.services?.email    ?? 'unknown', hint: 'Resend / SMTP'  },
              { label: 'Storage',  icon: Server,   value: health.services?.storage  ?? 'unknown', hint: 'R2 / Supabase'  },
            ].map(({ label, icon: Icon, value, hint }) => (
              <div key={label} className="bg-card border border-border/50 rounded-xl p-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <StatusDot status={value} />
                    <p className="text-xs font-semibold">{label}</p>
                  </div>
                  <p className="text-[10px] text-muted-foreground font-mono truncate">{value}</p>
                  <p className="text-[9px] text-muted-foreground/60">{hint}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Overall status */}
          <div className={`rounded-2xl border p-4 flex items-center gap-3 ${
            health.status === 'ok'
              ? 'border-success/30 bg-success/10'
              : 'border-destructive/30 bg-destructive/10'
          }`}>
            {health.status === 'ok'
              ? <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
              : <AlertTriangle className="w-5 h-5 text-destructive shrink-0" />
            }
            <div>
              <p className={`text-sm font-semibold ${health.status === 'ok' ? 'text-success' : 'text-destructive'}`}>
                Platform {health.status === 'ok' ? 'Operational' : 'Degraded'}
              </p>
              <p className="text-xs text-muted-foreground">
                v{health.version} · Last checked {formatDistanceToNow(new Date(), { addSuffix: true })}
              </p>
            </div>
          </div>

          {/* DB pool metrics */}
          {metrics?.db && (
            <div className="bg-card border border-border/50 rounded-2xl p-4">
              <p className="text-xs font-semibold mb-3 flex items-center gap-2">
                <Database className="w-3.5 h-3.5 text-primary" /> Database Connection Pool
              </p>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Total',   value: metrics.db.totalCount   ?? 0 },
                  { label: 'Idle',    value: metrics.db.idleCount    ?? 0 },
                  { label: 'Waiting', value: metrics.db.waitingCount ?? 0 },
                ].map(({ label, value }) => (
                  <div key={label} className="text-center p-3 bg-secondary/30 rounded-xl">
                    <p className="text-2xl font-bold tabular-nums">{value}</p>
                    <p className="text-[11px] text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* DevOps board stats */}
          {devops && (
            <div className="bg-card border border-border/50 rounded-2xl p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-semibold flex items-center gap-2">
                  <KanbanSquare className="w-3.5 h-3.5 text-brand-secondary" /> DevOps Board
                </p>
                <Link href="/admin/devops" className="text-xs text-primary hover:underline">Open board →</Link>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {[
                  { label: 'Open',        value: devops.open        ?? 0, color: 'text-primary'     },
                  { label: 'In Progress', value: devops.in_progress ?? 0, color: 'text-primary'   },
                  { label: 'Blocked',     value: devops.blocked     ?? 0, color: 'text-destructive'     },
                  { label: 'Planned',     value: devops.planned     ?? 0, color: 'text-brand-secondary'  },
                  { label: 'Done',        value: devops.done        ?? 0, color: 'text-success' },
                  { label: 'Open Bugs',   value: devops.open_bugs   ?? 0, color: 'text-destructive'     },
                ].map(({ label, value, color }) => (
                  <div key={label} className="text-center p-2 bg-secondary/20 rounded-xl">
                    <p className={`text-xl font-bold tabular-nums ${color}`}>{value}</p>
                    <p className="text-[10px] text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
              {devops.urgent > 0 && (
                <div className="mt-3 flex items-center gap-2 text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-xl p-2.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{devops.urgent} urgent item{devops.urgent > 1 ? 's' : ''} need immediate attention</span>
                  <Link href="/admin/devops" className="ml-auto font-semibold hover:underline">View →</Link>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Feature Flags Panel ──────────────────────────────────────────────────────
function FeatureFlagsPanel() {
  const [flags,   setFlags]   = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [saving,  setSaving]  = useState<string | null>(null);

  useEffect(() => {
    client.get('/api/flags').then(r => setFlags(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  async function toggle(name: string, current: boolean) {
    setSaving(name);
    try {
      await client.put(`/api/flags/${name}`, { enabled: !current });
      setFlags(prev => ({ ...prev, [name]: { ...prev[name], effective: !current } }));
      toast.success(`${name} ${!current ? 'enabled' : 'disabled'}`);
    } catch { toast.error('Failed to update flag'); }
    setSaving(null);
  }

  const GROUPS: Record<string, string[]> = {
    'Payments':     ['chapa_payments', 'stripe_payments'],
    'AI':           ['ai_description_gen', 'ai_chat'],
    'Features':     ['delivery_tracking', 'return_requests', 'invoice_generator', 'low_stock_alerts'],
    'Maps':         ['map_clustering', 'nearby_product_search', 'profile_peek'],
    'Experimental': ['personalized_feed', 'video_posts', 'promoted_posts', 'community_groups', 'swipe_feed', 'virtual_gifts', 'live_streaming', 'two_factor_auth', 'appointment_booking', 'appointment_reminders', 'appointment_staff', 'appointment_deposits', 'gift_cards', 'beauty_starter_content', 'food_starter_content', 'menu_ordering', 'order_times', 'catering_requests', 'publish_acknowledgements', 'hospitality_starter_content', 'tour_departures', 'fixed_start_times', 'date_requests', 'rentals_by_day', 'professional_starter_content', 'quote_requests', 'job_applications', 'meeting_modes', 'education_starter_content', 'class_enrolment', 'school_applications', 'learner_details', 'weekly_lessons'],
  };

  const FLAG_COLORS: Record<string, string> = {
    chapa_payments: 'text-success', stripe_payments: 'text-primary',
    ai_description_gen: 'text-brand-secondary', ai_chat: 'text-brand-secondary',
    personalized_feed: 'text-primary', video_posts: 'text-primary',
    live_streaming: 'text-destructive', two_factor_auth: 'text-primary',
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold">Feature Flags</h2>
          <p className="text-xs text-muted-foreground">Toggle features live — no redeployment needed.</p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
      ) : (
        Object.entries(GROUPS).map(([group, names]) => (
          <div key={group} className="bg-card border border-border/50 rounded-2xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-border/30 bg-secondary/30">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{group}</p>
            </div>
            {names.map(name => {
              const flag = flags[name];
              if (!flag) return null;
              const enabled = flag.effective ?? false;
              const isSaving = saving === name;
              return (
                <div key={name} className="flex items-center justify-between px-4 py-3 border-b border-border/20 last:border-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className={`text-sm font-medium font-mono ${FLAG_COLORS[name] ?? 'text-foreground'}`}>{name}</p>
                      {flag.env_override !== null && (
                        <span className="text-[9px] font-mono bg-primary/15 text-primary border border-primary/30 px-1.5 py-0.5 rounded-full">ENV OVERRIDE</span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">{flag.description}</p>
                    {flag.rollout < 100 && flag.rollout > 0 && (
                      <p className="text-[10px] text-muted-foreground mt-0.5 font-mono">{flag.rollout}% rollout</p>
                    )}
                  </div>
                  <button
                    onClick={() => toggle(name, enabled)}
                    disabled={isSaving || flag.env_override !== null}
                    className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ml-4 ${
                      enabled ? 'bg-success' : 'bg-secondary border border-border'
                    } ${flag.env_override !== null ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    {isSaving
                      ? <Loader2 className="w-3 h-3 animate-spin absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white" />
                      : <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />
                    }
                  </button>
                </div>
              );
            })}
          </div>
        ))
      )}
    </div>
  );
}

// ── Main Admin Component ──────────────────────────────────────────────────────
function Admin() {
  const router = useRouter();
  const { user } = useAuth();
  const [tab,          setTab]          = useState<TabKey>('overview');
  const [stats,        setStats]        = useState<any>({});
  const [users,        setUsers]        = useState<any[]>([]);
  const [verifications,setVerifications] = useState<any[]>([]);
  const [posts,        setPosts]        = useState<any[]>([]);
  const [products,     setProducts]     = useState<any[]>([]);
  const [orders,       setOrders]       = useState<any[]>([]);
  const [reports,      setReports]      = useState<ModerationReport[]>([]);
  const [revenueChart, setRevenueChart] = useState<any[]>([]);
  const [topSellers,   setTopSellers]   = useState<any[]>([]);
  const [loading,      setLoading]      = useState(true);

  // Search / filter
  const [userSearch,  setUserSearch]  = useState('');
  const [vSearch,     setVSearch]     = useState('');
  const [vFilter,     setVFilter]     = useState('all');
  const [orderFilter, setOrderFilter] = useState('all');

  // Modal / confirm states
  const [verifyModal,   setVerifyModal]   = useState<any>(null);
  const [verifyType,    setVerifyType]    = useState('personal');
  const [verifyNote,    setVerifyNote]    = useState('');
  const [saving,        setSaving]        = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null);
  const [banTarget,     setBanTarget]     = useState<string | null>(null);
  const [banReason,     setBanReason]     = useState('');
  const [deleteBlock,   setDeleteBlock]   = useState<DeleteUserBlock | null>(null);
  const [overriding,    setOverriding]    = useState(false);
  const [needsMfa,      setNeedsMfa]      = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    // Admin tools need two-factor sign-in (F-017); the other calls would all fail the same way.
    try {
      await client.get('/api/admin/stats');
    } catch (err) {
      if (apiErrorBody(err)?.code === 'MFA_SETUP_REQUIRED') { setNeedsMfa(true); setLoading(false); return; }
    }
    try {
      const [s, u, v, po, pr, o, r, rc] = await Promise.all([
        client.get('/api/admin/stats').then(r => r.data).catch(() => ({})),
        // BE-002: admin users route now returns { users: [...], next_cursor }
        client.get('/api/admin/users').then(r => Array.isArray(r.data) ? r.data : (r.data?.users ?? [])).catch(() => []),
        client.get('/api/admin/verifications').then(r => r.data).catch(() => []),
        // BE-003: admin posts/products/orders also return paginated objects now
        client.get('/api/admin/posts').then(r => Array.isArray(r.data) ? r.data : (r.data?.posts ?? [])).catch(() => []),
        client.get('/api/admin/products').then(r => Array.isArray(r.data) ? r.data : (r.data?.products ?? [])).catch(() => []),
        client.get('/api/admin/orders').then(r => Array.isArray(r.data) ? r.data : (r.data?.orders ?? [])).catch(() => []),
        fetchReports('pending').catch(() => [] as ModerationReport[]),
        client.get('/api/admin/stats/revenue').then(r => r.data).catch(() => ({ daily: [], order_stats: [], top_sellers: [] })),
      ]);
      setStats(s); setUsers(Array.isArray(u) ? u : []); setVerifications(v);
      setPosts(Array.isArray(po) ? po : []); setProducts(Array.isArray(pr) ? pr : []); setOrders(Array.isArray(o) ? o : []); setReports(r);
      setRevenueChart(rc.daily || []);
      setTopSellers(rc.top_sellers || []);
    } catch { toast.error('Failed to load admin data'); }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!user) return;
    if (user.role !== 'admin') { router.push('/'); return; }
    loadAll();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const loadVerifications = useCallback(async () => {
    const url = vFilter === 'all' ? '/api/admin/verifications' : `/api/admin/verifications?status=${vFilter}`;
    const v = await client.get(url).then(r => r.data).catch(() => []);
    setVerifications(v);
  }, [vFilter]);

  useEffect(() => { if (tab === 'verify') loadVerifications(); }, [tab, vFilter, loadVerifications]);

  // ── Actions ────────────────────────────────────────────────────────────────
  const grantVerification = async () => {
    if (!verifyModal) return;
    setSaving(true);
    try {
      await client.post(`/api/admin/verifications/${verifyModal.id}`, { verification_type: verifyType, verification_note: verifyNote });
      toast.success('Verification granted');
      setVerifyModal(null); setVerifyNote('');
      loadVerifications();
    } catch { toast.error('Failed to grant verification'); }
    setSaving(false);
  };

  const revokeVerification = async (userId: string) => {
    if (confirmRevoke !== userId) { setConfirmRevoke(userId); return; }
    setConfirmRevoke(null);
    try {
      await client.delete(`/api/admin/verifications/${userId}`);
      toast.success('Verification revoked');
      loadVerifications();
    } catch { toast.error('Failed to revoke'); }
  };

  const deleteUser = async (id: string) => {
    if (confirmDelete !== id) { setConfirmDelete(id); return; }
    setConfirmDelete(null);
    try {
      // Anonymizes the account like "Delete my account"; the other party's orders stay.
      await client.delete(`/api/admin/users/${id}`);
      setUsers(prev => prev.filter(u => u.id !== id));
      toast.success('User deleted');
    } catch (err) {
      const body = apiErrorBody(err);
      // Open orders or a wallet balance block deletion; the server says whether an override is allowed (decision 7).
      if (body?.code === 'OPEN_ORDERS' || body?.code === 'WALLET_BALANCE') {
        setDeleteBlock({
          userId: id,
          email: users.find(u => u.id === id)?.email,
          code: String(body.code),
          message: String(body.error ?? 'This account has open orders or a wallet balance.'),
          overridable: body.overridable === true,
          orders: Array.isArray(body.open_orders) ? (body.open_orders as BlockedOrder[]) : [],
        });
        return;
      }
      toast.error(String(body?.error ?? 'Failed to delete user'));
    }
  };

  const overrideDelete = async (reason: string) => {
    if (!deleteBlock) return;
    const id = deleteBlock.userId;
    setOverriding(true);
    try {
      const { data } = await client.delete(`/api/admin/users/${id}`, { data: { override: true, reason } });
      setUsers(prev => prev.filter(u => u.id !== id));
      const cancelled = Array.isArray(data?.cancelled_order_ids) ? data.cancelled_order_ids.length : 0;
      toast.success(`User deleted; ${cancelled} unpaid order${cancelled === 1 ? '' : 's'} cancelled`);
      setDeleteBlock(null);
    } catch (err) { toast.error(String(apiErrorBody(err)?.error ?? 'Failed to delete user')); }
    setOverriding(false);
  };

  const banUser = async (id: string, isBanned: boolean) => {
    if (isBanned) {
      try {
        await client.post(`/api/admin/users/${id}/unban`);
        setUsers(prev => prev.map(u => u.id === id ? { ...u, is_banned: false } : u));
        toast.success('User unbanned');
      } catch { toast.error('Failed to unban user'); }
    } else {
      setBanTarget(id); setBanReason('');
    }
  };

  const confirmBan = async () => {
    if (!banTarget) return;
    try {
      await client.post(`/api/admin/users/${banTarget}/ban`, { reason: banReason || null });
      setUsers(prev => prev.map(u => u.id === banTarget ? { ...u, is_banned: true } : u));
      toast.success('User banned');
    } catch { toast.error('Failed to ban user'); }
    setBanTarget(null); setBanReason('');
  };

  const setRole = async (id: string, role: string) => {
    await client.put(`/api/admin/users/${id}/role`, { role });
    setUsers(prev => prev.map(u => u.id === id ? { ...u, role } : u));
    toast.success(`Role updated to ${role}`);
  };

  // Removal hides the post or listing everywhere but keeps it as evidence; the backend needs a reason.
  const removeContent = async (type: 'post' | 'product', id: string) => {
    const reason = window.prompt(`Why are you removing this ${type === 'post' ? 'post' : 'listing'}? The owner is told.`)?.trim();
    if (!reason) return;
    try {
      await removeAsAdmin(type, id, reason);
      const mark = (list: any[]) => list.map(p => p.id === id ? { ...p, removed_at: new Date().toISOString(), status: type === 'product' ? 'archived' : p.status } : p);
      if (type === 'post') setPosts(mark); else setProducts(mark);
      toast.success(type === 'post' ? 'Post removed' : 'Listing removed');
    } catch (err) { toast.error(String(apiErrorBody(err)?.error ?? 'Failed to remove')); }
  };
  const reloadReports = useCallback(async () => {
    setReports(await fetchReports('pending').catch(() => [] as ModerationReport[]));
  }, []);

  // ── Filtered lists ─────────────────────────────────────────────────────────
  const filteredUsers = users.filter(u =>
    !userSearch || u.email?.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.full_name?.toLowerCase().includes(userSearch.toLowerCase())
  );
  const filteredVer = verifications.filter(u =>
    !vSearch || u.email?.toLowerCase().includes(vSearch.toLowerCase()) ||
    u.display_name?.toLowerCase().includes(vSearch.toLowerCase()) ||
    u.full_name?.toLowerCase().includes(vSearch.toLowerCase())
  );
  const filteredOrders = orders.filter(o =>
    orderFilter === 'all' || o.status === orderFilter
  );

  // ── Donut data for order status ────────────────────────────────────────────
  const ORDER_COLORS = { paid: HEX.success, processing: HEX.warning, completed: HEX.primary, cancelled: HEX.destructive, pending: HEX.muted };
  const orderDonut = Object.entries(
    orders.reduce((acc: any, o) => { acc[o.status] = (acc[o.status] || 0) + 1; return acc; }, {})
  ).map(([name, value]) => ({ name, value }));

  if (needsMfa) return (
    <div className="mx-auto max-w-md py-24 text-center">
      <h1 data-page-guide="page-notice" className="text-xl font-bold">Turn on two-factor sign-in</h1>
      <p className="mt-2 text-sm text-muted-foreground">Admin tools need two-factor sign-in with an authenticator app. Turn it on in your account settings, then come back.</p>
      <Link data-page-guide="page-notice-action" href="/account" className="mt-5 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">Open account settings</Link>
    </div>
  );

  if (loading) return (
    <div className="flex justify-center items-center py-32">
      <div className="text-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">Loading platform data...</p>
      </div>
    </div>
  );

  return (
    <>
      <div className="max-w-6xl mx-auto pb-24">

        {/* ══ Header ═══════════════════════════════════════════════════════ */}
        <div className="flex flex-wrap items-center gap-3 mb-5 pt-2">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shadow-lg shadow-primary/20">
            <ShieldAlert className="w-5 h-5 text-white" />
          </div>
          <div data-page-guide="admin-header">
            <h1 className="font-display text-xl md:text-2xl font-bold tracking-tight">Admin Panel</h1>
            <p className="text-xs text-muted-foreground font-mono">
              {users.length} users · {products.length} products · {orders.length} orders · {reports.length} open reports
            </p>
          </div>
          <div className="flex-1" />
          <button data-page-guide="admin-refresh" onClick={loadAll} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border border-border/50 rounded-full px-3 py-1.5 transition-all hover:bg-secondary/30">
            <RefreshCw className="w-3 h-3" /> Refresh
          </button>
          <a href="/admin/devops" className="flex items-center gap-1.5 text-xs font-semibold text-primary border border-primary/30 bg-primary/10 rounded-full px-3 py-1.5 hover:bg-primary/20 transition-all">
            <Terminal className="w-3 h-3" /> DevOps
          </a>
        </div>

        {/* ══ Tab navigation ═══════════════════════════════════════════════ */}
        <div className="flex gap-1.5 overflow-x-auto scrollbar-hide pb-1 mb-5">
          {TABS.map(({ key, label, icon: Icon, color }) => {
            const badge = key === 'reports' ? reports.length : key === 'flags' ? 0 : 0;
            return (
              <button data-page-guide={`admin-tab-${key}`} key={key} onClick={() => setTab(key)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold border transition-all
                  ${tab === key
                    ? 'bg-foreground text-background border-foreground shadow-sm'
                    : 'bg-card border-border/50 text-muted-foreground hover:text-foreground hover:border-border'}`}
              >
                <Icon className={`w-3.5 h-3.5 ${tab === key ? '' : color}`} />
                {label}
                {badge > 0 && (
                  <span className="bg-destructive text-white text-[9px] font-bold rounded-full px-1.5 py-0.5 min-w-[18px] text-center">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ══ Overview ═════════════════════════════════════════════════════ */}
        {tab === 'overview' && (
          <div className="space-y-4">
            <DevOpsQuickLinks />

            {/* Stats grid */}
            <div data-page-guide="admin-stats" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              <MetricCard label="Total Users"    value={stats.users          ?? 0} icon={Users}       color="text-primary"    bg="bg-primary-subtle" />
              <MetricCard label="New Today"      value={stats.new_users_today ?? 0} icon={BadgeCheck}  color="text-success" bg="bg-success-subtle" />
              <MetricCard label="Posts"          value={stats.posts          ?? 0} icon={FileText}    color="text-primary"   bg="bg-primary-subtle" />
              <MetricCard label="Products"       value={stats.products       ?? 0} icon={ShoppingBag} color="text-brand-secondary"  bg="bg-brand-secondary-subtle" />
              <MetricCard label="Orders (Paid)"  value={stats.orders_paid    ?? 0} icon={CheckCircle2} color="text-success" bg="bg-success-subtle" />
              <MetricCard label="Orders Pending" value={stats.orders_pending ?? 0} icon={Clock}       color="text-warning"  bg="bg-warning-subtle" />
              <MetricCard label="Open Reports"   value={reports.length}            icon={AlertTriangle} color="text-destructive"   bg="bg-destructive-subtle" />
              <MetricCard label="Banned Users"   value={stats.banned_users   ?? 0} icon={ShieldAlert} color="text-destructive"    bg="bg-destructive-subtle" />
            </div>

            {/* Revenue cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-primary rounded-2xl p-5 text-white">
                <p className="text-xs text-white/70 font-medium mb-1">Total Revenue</p>
                <p className="text-3xl font-bold tabular-nums">{(stats.revenue_total ?? 0).toLocaleString()}</p>
                <p className="text-xs text-white/70 mt-1">All paid orders</p>
              </div>
              <div className="bg-gradient-to-br from-primary to-primary/80 rounded-2xl p-5 text-white">
                <p className="text-xs text-white/70 font-medium mb-1">Revenue — 30 Days</p>
                <p className="text-3xl font-bold tabular-nums">{(stats.revenue_last_30d ?? 0).toLocaleString()}</p>
                <p className="text-xs text-white/70 mt-1">Last month</p>
              </div>
            </div>

            {/* Revenue chart */}
            {revenueChart.length > 0 && (
              <div className="bg-card border border-border/50 rounded-2xl p-5">
                <p className="text-sm font-semibold mb-4 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-primary" /> Revenue — Last 30 Days
                </p>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={revenueChart} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor={HEX.primary} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={HEX.primary} stopOpacity={0}   />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={HEX.border} />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={d => d?.slice(5)} />
                    <YAxis tick={{ fontSize: 10 }} width={48} tickFormatter={v => v >= 1000 ? (v/1000).toFixed(0)+'k' : v} />
                    <Tooltip formatter={(v, n) => [Number(v).toLocaleString(), n === 'revenue' ? 'Revenue' : 'Orders']} />
                    <Area type="monotone" dataKey="revenue" stroke={HEX.primary} fill="url(#revGrad)" strokeWidth={2} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Orders donut + top sellers */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {orderDonut.length > 0 && (
                <div className="bg-card border border-border/50 rounded-2xl p-5">
                  <p className="text-sm font-semibold mb-3 flex items-center gap-2">
                    <Package className="w-4 h-4 text-success" /> Orders by Status
                  </p>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie data={orderDonut} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`} labelLine={false} fontSize={10}>
                        {orderDonut.map((entry: any) => (
                          <Cell key={entry.name} fill={(ORDER_COLORS as any)[entry.name] ?? HEX.muted} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
              {topSellers.length > 0 && (
                <div className="bg-card border border-border/50 rounded-2xl p-5">
                  <p className="text-sm font-semibold mb-3 flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-brand-secondary" /> Top Sellers — 30 Days
                  </p>
                  <div className="space-y-2.5">
                    {topSellers.slice(0, 5).map((s: any, i: number) => (
                      <div key={s.id} className="flex items-center gap-3">
                        <span className="w-5 h-5 rounded-full bg-primary-subtle text-primary text-[10px] font-bold flex items-center justify-center shrink-0">{i+1}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">{s.full_name || s.email}</p>
                          <p className="text-[10px] text-muted-foreground">{s.order_count} orders</p>
                        </div>
                        <p className="text-xs font-bold text-primary">{Number(s.revenue).toLocaleString()}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ══ Users ════════════════════════════════════════════════════════ */}
        {tab === 'users' && (
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input value={userSearch} onChange={e => setUserSearch(e.target.value)}
                placeholder="Search by email or name..." className="pl-10 rounded-full" />
            </div>
            <p className="text-xs text-muted-foreground">{filteredUsers.length} users</p>
            <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
              {filteredUsers.length === 0 && (
                <p className="text-center text-sm text-muted-foreground py-10">No users found</p>
              )}
              {filteredUsers.map((u: any) => (
                <div key={u.id} className={`flex items-center justify-between p-4 border-b border-border/20 last:border-0 ${u.is_banned ? 'opacity-60 bg-destructive/5' : ''}`}>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium truncate">{u.full_name || 'No name'}</p>
                      {u.is_banned && <span className="text-[10px] bg-destructive/15 text-destructive border border-destructive/30 px-1.5 py-0.5 rounded-full font-mono">BANNED</span>}
                      {u.is_verified && <span className="text-[10px] bg-primary/15 text-primary border border-primary/30 px-1.5 py-0.5 rounded-full">✓</span>}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                    <div className="flex gap-2 mt-1">
                      <Badge variant="outline" className="text-[10px] font-mono">{u.role}</Badge>
                      <span className="text-[10px] text-muted-foreground">{formatDistanceToNow(new Date(u.created_at), { addSuffix: true })}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-2 flex-wrap justify-end">
                    <Button size="sm" variant="outline" className="h-7 text-xs rounded-full" onClick={() => setRole(u.id, u.role === 'admin' ? 'user' : 'admin')}>
                      {u.role === 'admin' ? 'Remove Admin' : 'Make Admin'}
                    </Button>
                    <Button size="sm" variant="ghost"
                      className={`h-7 text-xs rounded-full px-2 ${u.is_banned ? 'text-success hover:bg-success-subtle' : 'text-primary hover:bg-primary-subtle'}`}
                      onClick={() => banUser(u.id, u.is_banned)}>
                      {u.is_banned ? 'Unban' : 'Ban'}
                    </Button>
                    <Button size="sm" variant="ghost"
                      className={`h-7 text-xs rounded-full px-2 ${confirmDelete === u.id ? 'bg-destructive text-white hover:bg-destructive/90' : 'text-destructive hover:bg-destructive-subtle'}`}
                      onClick={() => deleteUser(u.id)} title="Delete user">
                      {confirmDelete === u.id ? 'Confirm?' : <Trash2 className="w-3 h-3" />}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <DeleteUserBlockedDialog block={deleteBlock} busy={overriding} onClose={() => setDeleteBlock(null)} onOverride={overrideDelete} />
            {/* Inline ban reason panel */}
            {banTarget && (
              <div className="bg-card border border-primary/30 rounded-2xl p-4 space-y-3">
                <p className="text-sm font-semibold text-primary">Ban user: {users.find(u => u.id === banTarget)?.email}</p>
                <Input value={banReason} onChange={e => setBanReason(e.target.value)} placeholder="Reason for ban (optional)..." className="h-9" />
                <div className="flex gap-2">
                  <Button onClick={confirmBan} className="flex-1 bg-destructive hover:bg-destructive/90 text-white rounded-full h-9 text-sm">Confirm Ban</Button>
                  <Button onClick={() => { setBanTarget(null); setBanReason(''); }} variant="outline" className="flex-1 rounded-full h-9 text-sm">Cancel</Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══ Content (Posts + Products) ═══════════════════════════════════ */}
        {tab === 'content' && (
          <div className="space-y-4">
            {/* Posts */}
            <div>
              <p className="text-sm font-semibold mb-2 flex items-center gap-2"><FileText className="w-4 h-4 text-primary" /> Recent Posts ({posts.length})</p>
              <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
                {posts.length === 0 && <p className="text-center text-sm text-muted-foreground py-8">No posts</p>}
                {posts.slice(0, 30).map((p: any) => (
                  <div key={p.id} className="flex items-start justify-between p-4 border-b border-border/20 last:border-0 gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm line-clamp-2">{p.content}</p>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        {p.author_name} · {formatDistanceToNow(new Date(p.created_at), { addSuffix: true })} · {p.like_count} likes
                        {p.removed_at && <span className="text-destructive"> · removed</span>}
                      </p>
                    </div>
                    {!p.removed_at && (
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive shrink-0" onClick={() => removeContent('post', p.id)} aria-label="Remove post" title="Remove post">
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
            {/* Products */}
            <div>
              <p className="text-sm font-semibold mb-2 flex items-center gap-2"><ShoppingBag className="w-4 h-4 text-brand-secondary" /> Products ({products.length})</p>
              <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
                {products.length === 0 && <p className="text-center text-sm text-muted-foreground py-8">No products</p>}
                {products.slice(0, 30).map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between p-4 border-b border-border/20 last:border-0 gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{p.title}</p>
                      <p className="text-[11px] text-muted-foreground">{p.price?.toLocaleString()} {p.currency} · <span className={p.status === 'active' ? 'text-success' : 'text-muted-foreground'}>{p.removed_at ? 'removed' : p.status}</span></p>
                    </div>
                    {!p.removed_at && (
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive shrink-0" onClick={() => removeContent('product', p.id)} aria-label="Remove listing" title="Remove listing">
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ══ Orders ═══════════════════════════════════════════════════════ */}
        {tab === 'orders' && (
          <div className="space-y-3">
            <div className="flex gap-1.5 flex-wrap">
              {['all','pending','paid','processing','completed','cancelled'].map(f => (
                <button key={f} onClick={() => setOrderFilter(f)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize transition-all ${
                    orderFilter === f ? 'bg-foreground text-background' : 'bg-card border border-border/50 text-muted-foreground hover:text-foreground'
                  }`}>{f} {f === 'all' ? `(${orders.length})` : `(${orders.filter(o => o.status === f).length})`}
                </button>
              ))}
            </div>
            <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
              {filteredOrders.length === 0 && <p className="text-center text-sm text-muted-foreground py-8">No orders</p>}
              {filteredOrders.map((o: any) => (
                <div key={o.id} className="flex items-center gap-3 p-4 border-b border-border/20 last:border-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{o.product_title}</p>
                    <p className="text-[11px] text-muted-foreground">{o.total_price?.toLocaleString()} {o.currency} · {o.buyer_name || o.buyer_email}</p>
                    <p className="text-[10px] text-muted-foreground">{formatDistanceToNow(new Date(o.created_at), { addSuffix: true })}</p>
                  </div>
                  <span className={`text-[10px] font-semibold font-mono px-2 py-1 rounded-full border shrink-0 ${
                    o.status === 'completed' ? 'text-success bg-success/10 border-success/30' :
                    o.status === 'paid'       ? 'text-primary bg-primary/10 border-primary/30'       :
                    o.status === 'processing' ? 'text-primary bg-primary/10 border-primary/30'   :
                    o.status === 'cancelled'  ? 'text-destructive bg-destructive/10 border-destructive/30'          :
                    'text-muted-foreground bg-secondary border-border/30'
                  }`}>{o.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ══ Reports ══════════════════════════════════════════════════════ */}
        {tab === 'websites' && <WebsitesPanel />}
        {tab === 'enterprise' && <EnterprisePanel />}
        {tab === 'reports' && <ReportsQueue reports={reports} onResolved={reloadReports} />}

        {/* ══ Appeals ══════════════════════════════════════════════════════ */}
        {tab === 'appeals' && <AppealsQueue />}

        {/* ══ Verification ═════════════════════════════════════════════════ */}
        {tab === 'verify' && (
          <div className="space-y-4">
            <div className="flex gap-2 flex-wrap">
              <div className="relative flex-1 min-w-48">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input value={vSearch} onChange={e => setVSearch(e.target.value)} placeholder="Search users..." className="pl-9 rounded-full" />
              </div>
              {['all','verified','unverified'].map(f => (
                <button key={f} onClick={() => setVFilter(f)}
                  className={`px-3 py-2 rounded-full text-xs font-medium capitalize transition-all ${
                    vFilter === f ? 'bg-primary text-white' : 'bg-card border border-border/50 text-muted-foreground'
                  }`}>{f}
                </button>
              ))}
            </div>
            <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
              {filteredVer.length === 0 && <p className="text-center py-10 text-sm text-muted-foreground">No users found</p>}
              {filteredVer.map((u: any) => (
                <div key={u.id} className="flex items-center gap-3 p-4 border-b border-border/20 last:border-0">
                  <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white font-semibold text-sm shrink-0 overflow-hidden">
                    {u.avatar_url ? <SafeImage fill={false} width={800} height={600} loading="lazy" src={u.avatar_url} alt="" className="w-full h-full object-cover" /> : (u.display_name?.[0] ?? u.full_name?.[0] ?? '?')}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold truncate">{u.display_name || u.full_name}</p>
                      {u.is_verified && <VerifiedBadge type={u.verification_type} size="sm" />}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                    {u.follower_count > 0 && <p className="text-[10px] text-muted-foreground">{u.follower_count.toLocaleString()} followers</p>}
                  </div>
                  <div className="shrink-0">
                    {u.is_verified ? (
                      <Button size="sm" variant="outline"
                        className={`h-7 text-xs rounded-full ${confirmRevoke === u.id ? 'bg-destructive text-white border-destructive' : 'text-destructive border-destructive/30 hover:bg-destructive-subtle'}`}
                        onClick={() => revokeVerification(u.id)}>
                        <X className="w-3 h-3 mr-1" /> {confirmRevoke === u.id ? 'Confirm?' : 'Revoke'}
                      </Button>
                    ) : (
                      <Button size="sm" className="h-7 text-xs rounded-full bg-primary hover:bg-primary-hover text-white"
                        onClick={() => { setVerifyModal(u); setVerifyType('personal'); setVerifyNote(''); }}>
                        <BadgeCheck className="w-3 h-3 mr-1" /> Verify
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ══ Feature Flags ════════════════════════════════════════════════ */}
        {tab === 'banner' && <BannerSlidesPanel />}
        {tab === 'flags' && <FeatureFlagsPanel />}

        {/* ══ Platform ═════════════════════════════════════════════════════ */}
        {tab === 'platform' && <PlatformPanel />}

        {/* ══ Business deletion requests ═══════════════════════════════════ */}
        {tab === 'deletions' && (
          <div className="space-y-6">
            <BusinessDeletionsPanel />
            <DeletedAccountsPanel />
          </div>
        )}
      </div>

      {/* ══ Verify Modal ═════════════════════════════════════════════════ */}
      {verifyModal && (
        <div className="fixed inset-0 z-modal bg-black/60 flex items-center justify-center p-4" onClick={() => setVerifyModal(null)}>
          <div className="bg-card rounded-2xl w-full max-w-md p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold">Grant Verification</h3>
              <button onClick={() => setVerifyModal(null)} className="p-1.5 rounded-full hover:bg-secondary" aria-label="Close verification modal"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-secondary/30 mb-4">
              <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white font-bold text-sm shrink-0">
                {verifyModal.display_name?.[0] ?? verifyModal.full_name?.[0] ?? '?'}
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-semibold">{verifyModal.display_name || verifyModal.full_name}</p>
                  <VerifiedBadge type={verifyType as VerificationType} size="sm" />
                </div>
                <p className="text-xs text-muted-foreground">{verifyModal.email}</p>
              </div>
            </div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Badge Type</p>
            <div className="grid grid-cols-2 gap-2 mb-4">
              {VERIFY_TYPES.map(vt => (
                <button key={vt.value} onClick={() => setVerifyType(vt.value)}
                  className={`flex items-center gap-2 p-3 rounded-xl border text-left transition-all ${
                    verifyType === vt.value ? 'border-2 shadow-sm' : 'border-border/60 hover:border-border'
                  }`}
                  style={verifyType === vt.value ? { borderColor: vt.color, backgroundColor: vt.color + '10' } : {}}>
                  <VerifiedBadge type={vt.value as VerificationType} size="sm" />
                  <div>
                    <p className="text-xs font-semibold">{vt.label}</p>
                    <p className="text-[10px] text-muted-foreground">{vt.desc}</p>
                  </div>
                </button>
              ))}
            </div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Internal Note (optional)</p>
            <Input value={verifyNote} onChange={e => setVerifyNote(e.target.value)} placeholder="e.g. Verified business with 10k+ customers" className="mb-4 h-10" />
            <Button onClick={grantVerification} disabled={saving} className="w-full h-11 rounded-full text-white font-semibold"
              style={{ backgroundColor: VERIFY_TYPES.find(v => v.value === verifyType)?.color ?? HEX.primary }}>
              {saving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : `Grant ${VERIFY_TYPES.find(v => v.value === verifyType)?.label} Badge`}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

export default function AdminPage() {
  return (
    <ErrorBoundary>
      <Admin />
    </ErrorBoundary>
  );
}
