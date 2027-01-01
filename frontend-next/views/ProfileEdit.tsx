'use client';
/**
 * ProfileEdit — LinkedIn/Facebook-style profile editor.
 *
 * Personal tab: photo, cover, name, headline, bio, location, phone,
 *   website, skills, languages, education, experience, social links, ticker.
 *
 * Business tab: logo, cover, name, category, description, founded year,
 *   team size, contact, address, website, social links, services,
 *   certifications, awards, business type, registration number, template.
 */
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import React, { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useAuth } from '@/lib/AuthContext';
import { entities, type Business, type UserProfile } from '@/lib/api/entities';
import { ArrowLeft, User, Store, Radio, Plus, X, Globe, MapPin, Phone, Mail, GraduationCap, Briefcase, Award, Star, Languages as LangIcon, Building2, ChevronDown, ChevronUp, Camera, CheckCircle, ExternalLink, AtSign, Share2, Rss, Link2 } from 'lucide-react';

// Social platform icon stubs (lucide-react v1 doesn't include brand icons)
const LinkedinIcon   = Link2;
const TwitterIcon    = AtSign;
const InstagramIcon  = Share2;
const FacebookIcon   = Rss;
const YoutubeIcon    = ExternalLink;
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { getTemplateById, type TemplateSection } from '@/lib/businessTemplates';
import WebsiteSectionsPanel from '@/components/profile/WebsiteSectionsPanel';
import ErrorState from '@/components/ui/ErrorState';
import StartBusinessCard from '@/components/profile/StartBusinessCard';
import ImageUpload from '@/components/ui/ImageUpload';
import CoverPositionEditor, { CoverPositionTrigger } from '@/components/ui/CoverPositionEditor';
import TickerBar, { TICKER_TYPES } from '@/components/feed/TickerBar';
import { toast } from 'sonner';
import { Trans, useTranslation } from 'react-i18next';
import VerificationRequest from '@/components/profile/VerificationRequest';
import ErrorBoundary from '@/components/ErrorBoundary';

// ── Section wrapper ────────────────────────────────────────────────────────
function Section({ icon: Icon, title, children, defaultOpen = true }: {
  icon: React.ComponentType<any>; title: string; children: React.ReactNode; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
      <button type="button" aria-expanded={open} onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-secondary/30 transition-colors">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-primary-subtle flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4 text-primary" />
          </div>
          <span className="text-sm font-semibold">{title}</span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>
      {open && <div className="px-4 pb-4 border-t border-border/40 pt-3 space-y-3">{children}</div>}
    </div>
  );
}

// ── Tag list editor (skills, languages, etc.) ──────────────────────────────
function TagListEditor({ values, onChange, placeholder }: {
  values: string[]; onChange: (v: string[]) => void; placeholder: string;
}) {
  const { t } = useTranslation();
  const [input, setInput] = useState('');
  const add = () => {
    const v = input.trim();
    if (v && !values.includes(v)) onChange([...values, v]);
    setInput('');
  };
  return (
    <div>
      <div className="flex gap-2 mb-2">
        <Input value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          placeholder={placeholder} className="h-9 flex-1" />
        <Button type="button" size="sm" onClick={add} aria-label={t('editProfile.add')} className="h-9 px-3 rounded-xl">
          <Plus className="w-4 h-4" />
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {values.map(v => (
          <span key={v} className="inline-flex items-center gap-1 px-2.5 py-1 bg-primary-subtle text-primary rounded-full text-xs font-medium">
            {v}
            <button onClick={() => onChange(values.filter(x => x !== v))} aria-label={t('editProfile.removeItem', { item: v })} className="text-primary hover:text-primary">
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Experience / Education list editor ─────────────────────────────────────
interface ExpEntry { id: string; title: string; org: string; period: string; desc: string; }
function EntryListEditor({ values, onChange, labels }: {
  values: ExpEntry[]; onChange: (v: ExpEntry[]) => void;
  labels: { title: string; org: string; titlePH: string; orgPH: string };
}) {
  const { t } = useTranslation();
  const blank = (): ExpEntry => ({ id: Date.now().toString(), title: '', org: '', period: '', desc: '' });
  const update = (id: string, field: keyof ExpEntry, val: string) =>
    onChange(values.map(e => e.id === id ? { ...e, [field]: val } : e));
  return (
    <div className="space-y-3">
      {values.map(entry => (
        <div key={entry.id} className="border border-border/50 rounded-xl p-3 space-y-2 bg-secondary/20">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">{labels.title}</span>
            <button onClick={() => onChange(values.filter(e => e.id !== entry.id))}
              aria-label={t('editProfile.removeItem', { item: labels.title })}
              className="text-muted-foreground hover:text-destructive transition-colors">
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <Input value={entry.title} onChange={e => update(entry.id, 'title', e.target.value)} placeholder={labels.titlePH} className="h-9" />
          <Input value={entry.org} onChange={e => update(entry.id, 'org', e.target.value)} placeholder={labels.orgPH} className="h-9" />
          <Input value={entry.period} onChange={e => update(entry.id, 'period', e.target.value)} placeholder={t('editProfile.periodPlaceholder')} className="h-9" />
          <Textarea value={entry.desc} onChange={e => update(entry.id, 'desc', e.target.value)} placeholder={t('editProfile.descPlaceholder')} rows={2} className="text-sm" />
        </div>
      ))}
      <button onClick={() => onChange([...values, blank()])}
        className="w-full flex items-center justify-center gap-2 py-2.5 border border-dashed border-border rounded-xl text-sm text-muted-foreground hover:text-foreground hover:border-primary transition-all">
        <Plus className="w-4 h-4" /> {t('editProfile.addItem', { item: labels.title })}
      </button>
    </div>
  );
}

// ── Certification / Award list editor ──────────────────────────────────────
interface CertEntry { id: string; name: string; issuer: string; year: string; credentialId?: string; }
function CertListEditor({ values, onChange, type }: {
  values: CertEntry[]; onChange: (v: CertEntry[]) => void; type: 'cert' | 'award';
}) {
  const { t } = useTranslation();
  const blank = (): CertEntry => ({ id: Date.now().toString(), name: '', issuer: '', year: '', credentialId: '' });
  const update = (id: string, field: keyof CertEntry, val: string) =>
    onChange(values.map(e => e.id === id ? { ...e, [field]: val } : e));
  const ph = type === 'cert'
    ? { name: t('editProfile.certNamePlaceholder'), issuer: t('editProfile.certIssuerPlaceholder'), id: t('editProfile.credentialPlaceholder') }
    : { name: t('editProfile.awardNamePlaceholder'), issuer: t('editProfile.awardIssuerPlaceholder'), id: '' };
  return (
    <div className="space-y-3">
      {values.map(entry => (
        <div key={entry.id} className="border border-border/50 rounded-xl p-3 space-y-2 bg-secondary/20">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">{type === 'cert' ? t('editProfile.certificate') : t('editProfile.award')}</span>
            <button onClick={() => onChange(values.filter(e => e.id !== entry.id))}
              aria-label={t('editProfile.removeItem', { item: type === 'cert' ? t('editProfile.certificate') : t('editProfile.award') })}
              className="text-muted-foreground hover:text-destructive">
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <Input value={entry.name} onChange={e => update(entry.id, 'name', e.target.value)} placeholder={ph.name} className="h-9" />
          <Input value={entry.issuer} onChange={e => update(entry.id, 'issuer', e.target.value)} placeholder={ph.issuer} className="h-9" />
          <div className="grid grid-cols-2 gap-2">
            <Input value={entry.year} onChange={e => update(entry.id, 'year', e.target.value)} placeholder={t('editProfile.year')} className="h-9" />
            {type === 'cert' && <Input value={entry.credentialId || ''} onChange={e => update(entry.id, 'credentialId', e.target.value)} placeholder={ph.id} className="h-9" />}
          </div>
        </div>
      ))}
      <button onClick={() => onChange([...values, blank()])}
        className="w-full flex items-center justify-center gap-2 py-2.5 border border-dashed border-border rounded-xl text-sm text-muted-foreground hover:text-foreground hover:border-primary transition-all">
        <Plus className="w-4 h-4" /> {t('editProfile.addItem', { item: type === 'cert' ? t('editProfile.certificate') : t('editProfile.award') })}
      </button>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────
function parseJSON(v: any, fallback: any) {
  if (!v) return fallback;
  if (typeof v === 'object') return v;
  try { return JSON.parse(v); } catch { return fallback; }
}

function ProfileEdit() {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  // Edit on the Business view of someone with only the older details: ?tab=business.
  const wantedTab = useSearchParams().get('tab');
  const isBusinessSetup = pathname.includes('setup-business');
  const { user } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'personal' | 'business'>(isBusinessSetup || wantedTab === 'business' ? 'business' : 'personal');

  // This person's business records; null while loading. Each has its own form
  // (/business/edit). The fields below are the older copy on the profile, still
  // the real thing only for someone who has no business record.
  const [records, setRecords] = useState<Business[] | null>(null);
  const [recordsFailed, setRecordsFailed] = useState(false);
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let current = true;
    entities.Business.filter({ owner_id: userId }, '-created_at', 50)
      .then((list) => { if (current) setRecords(list); }, () => { if (current) setRecordsFailed(true); });
    return () => { current = false; };
  }, [userId]);
  // With a business record, everything about the business is in My business.
  const hasRecords = Boolean(records?.length);
  useEffect(() => { if (hasRecords && tab === 'business') router.replace('/business'); }, [hasRecords, tab, router]);
  // Edit Profile is about the person. Only someone whose older business details are still here keeps the Business tab (owner, 1 Jan 2027).
  const onlyPersonal = !isBusinessSetup && records?.length === 0 && Boolean(profile) && !profile.has_business_profile;
  useEffect(() => { if (onlyPersonal && tab === 'business') setTab('personal'); }, [onlyPersonal, tab]);
  const editsOldCopy = records?.length === 0 && Boolean(profile?.has_business_profile);

  // ── Personal state ──────────────────────────────────────────────────────
  const [personal, setPersonal] = useState({
    display_name: '', bio: '', headline: '', location: '', phone: '',
    website: '', ticker_text: '', ticker_type: 'none',
    avatar_url: '' as string | string[],
    cover_url: '' as string | string[],
    cover_position: '',
    // LinkedIn-style extras stored as JSON in profile.extra_json
    skills: [] as string[],
    languages: [] as string[],
    experience: [] as ExpEntry[],
    education: [] as ExpEntry[],
    social_linkedin: '', social_twitter: '', social_instagram: '',
    social_facebook: '', social_youtube: '',
  });

  // ── Business state ──────────────────────────────────────────────────────
  const [business, setBusiness] = useState({
    business_name: '', business_category: '', business_template: '',
    business_description: '', business_contact_email: '', business_contact_phone: '',
    business_address: '', business_theme_color: '#2563EB',
    business_logo_url: '' as string | string[],
    business_cover_url: '' as string | string[],
    business_cover_position: '',
    // Professional extras
    business_website: '', business_founded_year: '', business_team_size: '',
    business_registration_number: '', business_type: '',
    business_social_linkedin: '', business_social_twitter: '', business_social_facebook: '',
    certifications: [] as CertEntry[],
    awards: [] as CertEntry[],
    services: [] as string[],
    service_areas: [] as string[],
  });

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const profiles = await entities.UserProfile.filter({ user_id: user.id }) as UserProfile[];
      if (profiles.length > 0) {
        const p = profiles[0] as any;
        setProfile(p);
        const extra = parseJSON(p.extra_json, {});
        const avatar_url = Array.isArray(p.avatar_url) ? (p.avatar_url[0] ?? '') : (p.avatar_url || '');
        const cover_url  = Array.isArray(p.cover_url)  ? (p.cover_url[0]  ?? '') : (p.cover_url  || '');
        const biz_template   = Array.isArray(p.business_template)   ? (p.business_template[0]   ?? '') : (p.business_template   || '');
        const biz_logo_url   = Array.isArray(p.business_logo_url)   ? (p.business_logo_url[0]   ?? '') : (p.business_logo_url   || '');
        const biz_cover_url  = Array.isArray(p.business_cover_url)  ? (p.business_cover_url[0]  ?? '') : (p.business_cover_url  || '');

        setPersonal({
          display_name: p.display_name || user.full_name || '',
          bio: p.bio || '', headline: p.headline || '',
          location: p.location || '', phone: p.phone || '',
          website: p.website || extra.website || '',
          ticker_text: p.ticker_text || '', ticker_type: p.ticker_type || 'none',
          avatar_url, cover_url,
          cover_position: p.cover_position || '',
          skills:     parseJSON(p.skills,     extra.skills     || []),
          languages:  parseJSON(p.languages,  extra.languages  || []),
          experience: parseJSON(p.experience, extra.experience || []),
          education:  parseJSON(p.education,  extra.education  || []),
          social_linkedin:  p.social_linkedin  || extra.social_linkedin  || '',
          social_twitter:   p.social_twitter   || extra.social_twitter   || '',
          social_instagram: p.social_instagram || extra.social_instagram || '',
          social_facebook:  p.social_facebook  || extra.social_facebook  || '',
          social_youtube:   p.social_youtube   || extra.social_youtube   || '',
        });
        const bizExtra = parseJSON(p.business_extra_json, {});
        setBusiness({
          business_name: p.business_name || '', business_category: p.business_category || '',
          business_template: biz_template, business_description: p.business_description || '',
          business_contact_email: p.business_contact_email || user.email || '',
          business_contact_phone: p.business_contact_phone || p.phone || '',
          business_address: p.business_address || p.location || '',
          business_theme_color: p.business_theme_color || '#2563EB',
          business_logo_url: biz_logo_url, business_cover_url: biz_cover_url,
          business_cover_position: p.business_cover_position || '',
          business_website:             p.business_website            || bizExtra.website || '',
          business_founded_year:        p.business_founded_year       || bizExtra.founded_year || '',
          business_team_size:           p.business_team_size          || bizExtra.team_size || '',
          business_registration_number: p.business_registration_number|| bizExtra.reg_number || '',
          business_type:                p.business_type               || bizExtra.type || '',
          business_social_linkedin:     p.business_social_linkedin    || bizExtra.linkedin || '',
          business_social_twitter:      p.business_social_twitter     || bizExtra.twitter  || '',
          business_social_facebook:     p.business_social_facebook    || bizExtra.facebook || '',
          certifications: parseJSON(p.certifications, bizExtra.certifications || []),
          awards:         parseJSON(p.awards,         bizExtra.awards         || []),
          services:       parseJSON(p.services,       bizExtra.services       || []),
          service_areas:  parseJSON(p.service_areas,  bizExtra.service_areas  || []),
        });
      }
    } catch (err) { console.error('loadData error', err); }
  }, [user]);

  useEffect(() => { if (user) loadData(); }, [user, loadData]);

  const handleSavePersonal = async () => {
    setSaving(true);
    try {
      const payload = {
        ...personal,
        cover_position: personal.cover_position || null,
        skills:     JSON.stringify(personal.skills),
        languages:  JSON.stringify(personal.languages),
        experience: JSON.stringify(personal.experience),
        education:  JSON.stringify(personal.education),
      };
      if (profile) {
        await entities.UserProfile.update(profile.id, payload);
      } else {
        await entities.UserProfile.create({ ...payload, user_id: user?.id, profile_type: 'personal' });
      }
      toast.success(t('editProfile.saved'));
      router.push('/profile');
    } catch (err: any) {
      toast.error(err?.error || err?.message || t('editProfile.saveFailed'));
    } finally { setSaving(false); }
  };

  const handleSaveBusiness = async () => {
    setSaving(true);
    try {
      const templateSections = business.business_category
        ? getTemplateById(business.business_category, business.business_template)?.sections || []
        : [];
      const sections = JSON.stringify(templateSections.map(section => {
        const personalized: TemplateSection = { ...section };
        if (personalized.type === 'hero') {
          personalized.title = business.business_name || personalized.title;
          personalized.subtitle = business.business_description || personalized.subtitle;
        }
        if (personalized.type === 'about' || personalized.type === 'story') {
          personalized.content = business.business_description || personalized.content || '';
        }
        if (personalized.type === 'contact') {
          personalized.email = business.business_contact_email || personalized.email || '';
          personalized.phone = business.business_contact_phone || personalized.phone || '';
          personalized.location = business.business_address || personalized.location || '';
        }
        return personalized;
      }));
      const payload = {
        ...business,
        business_cover_position: business.business_cover_position || null,
        has_business_profile: true,
        // Without a category there is no template to rebuild from; keep what is stored.
        ...(templateSections.length ? { business_sections: sections } : {}),
        certifications: JSON.stringify(business.certifications),
        awards:         JSON.stringify(business.awards),
        services:       JSON.stringify(business.services),
        service_areas:  JSON.stringify(business.service_areas),
      };
      if (profile) {
        await entities.UserProfile.update(profile.id, payload);
      } else {
        await entities.UserProfile.create({ ...payload, user_id: user?.id, display_name: user?.full_name, profile_type: 'business' });
      }
      toast.success(t('editProfile.businessSaved'));
      router.push('/profile');
    } catch (err: any) {
      toast.error(err?.error || err?.message || t('editProfile.businessSaveFailed'));
    } finally { setSaving(false); }
  };

  const p = personal;
  const sp = (field: keyof typeof personal, val: any) => setPersonal(prev => ({ ...prev, [field]: val }));
  const b = business;
  const sb = (field: keyof typeof business, val: any) => setBusiness(prev => ({ ...prev, [field]: val }));
  const [editingPersonalCover, setEditingPersonalCover] = useState(false);
  const [editingBusinessCover, setEditingBusinessCover] = useState(false);

  return (
    <div className="max-w-2xl mx-auto pb-20">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6 pt-2">
        <button type="button" onClick={() => router.back()} aria-label={t('profile.goBack')} className="p-2 rounded-xl hover:bg-secondary transition-colors">
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
        </button>
        <div>
          <h1 className="text-xl font-bold">{isBusinessSetup ? t('editProfile.businessSetupTitle') : t('editProfile.title')}</h1>
          <p className="text-xs text-muted-foreground">{t('editProfile.subtitle')}</p>
        </div>
      </div>

      {/* Tab bar */}
      {hasRecords && (
        <p className="mb-4 rounded-xl border border-border/50 bg-card px-4 py-3 text-sm">
          <Trans i18nKey="myBusiness.editElsewhere" components={{ a: <Link href="/business" className="font-medium text-primary underline underline-offset-2" /> }} />
        </p>
      )}
      {!isBusinessSetup && !hasRecords && !onlyPersonal && (profile?.has_business_profile || tab === 'business') && (
        <div className="flex gap-1 bg-card rounded-xl border border-border/50 p-1 mb-6">
          <button onClick={() => setTab('personal')}
            className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2
              ${tab === 'personal' ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:bg-secondary'}`}>
            <User className="w-4 h-4" /> {t('shell.personal')}
          </button>
          <button onClick={() => setTab('business')}
            className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2
              ${tab === 'business' ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:bg-secondary'}`}>
            <Store className="w-4 h-4" /> {t('nav.business')}
          </button>
        </div>
      )}

      {/* ══════════════ PERSONAL TAB ══════════════ */}
      {tab === 'personal' && (
        <div className="space-y-4">

          {/* Photos — cover + avatar overlay */}
          <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
            <div className="relative">
              {/* Cover photo — personal controls use primary/accent colors only */}
              <div className="h-32 bg-primary relative">
                {editingPersonalCover && typeof p.cover_url === 'string' && p.cover_url ? (
                  <CoverPositionEditor
                    src={p.cover_url}
                    position={p.cover_position}
                    theme="primary"
                    className="absolute inset-0"
                    onConfirm={pos => { sp('cover_position', pos); setEditingPersonalCover(false); }}
                    onCancel={() => setEditingPersonalCover(false)}
                  />
                ) : (
                  <>
                    {p.cover_url && typeof p.cover_url === 'string' && p.cover_url && (
                      <Image src={p.cover_url} alt={t('profile.coverPhoto')} fill className="object-cover" unoptimized
                        style={{ objectPosition: p.cover_position || 'center' }} />
                    )}
                    <div data-page-guide="profile-edit-cover" className="absolute inset-0 flex items-center justify-center">
                      <ImageUpload value={p.cover_url} onChange={url => { sp('cover_url', url); sp('cover_position', ''); }}
                        placeholder="" aspectRatio="aspect-video"
                        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer" />
                      <div className="bg-black/40 backdrop-blur-sm rounded-xl px-3 py-1.5 flex items-center gap-1.5 pointer-events-none">
                        <Camera className="w-3.5 h-3.5 text-white" />
                        <span className="text-white text-xs font-medium">{t('editProfile.editCover')}</span>
                      </div>
                    </div>
                    {typeof p.cover_url === 'string' && p.cover_url && (
                      <CoverPositionTrigger theme="primary" className="absolute bottom-2 right-2"
                        onClick={() => setEditingPersonalCover(true)} />
                    )}
                  </>
                )}
              </div>
              {/* Avatar overlapping cover */}
              <div className="px-4 -mt-10 pb-3 flex items-end justify-between">
                <div className="relative">
                  <div className="w-20 h-20 rounded-2xl ring-4 ring-card overflow-hidden bg-primary flex items-center justify-center text-white text-2xl font-bold shadow-lg">
                    {p.avatar_url && typeof p.avatar_url === 'string' && p.avatar_url
                      ? <Image src={p.avatar_url} alt={t('profile.profilePhoto')} width={80} height={80} className="w-full h-full object-cover" unoptimized />
                      : (p.display_name?.charAt(0) || 'U')}
                  </div>
                  <div data-page-guide="profile-edit-avatar" className="absolute inset-0 rounded-2xl overflow-hidden">
                    <ImageUpload value={p.avatar_url} onChange={url => sp('avatar_url', url)}
                      placeholder="" aspectRatio="aspect-square"
                      className="opacity-0 absolute inset-0 w-full h-full cursor-pointer" />
                    <div className="absolute bottom-0 right-0 w-6 h-6 bg-primary rounded-tl-lg flex items-center justify-center pointer-events-none">
                      <Camera className="w-3 h-3 text-white" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Basic info */}
          <Section icon={User} title={t('editProfile.basicInfo')}>
            <div>
              <Label>{t('editProfile.fullName')}</Label>
              <Input data-page-guide="profile-edit-name" value={p.display_name} onChange={e => sp('display_name', e.target.value)} placeholder={t('editProfile.fullNamePlaceholder')} className="mt-1 h-11" />
            </div>
            <div>
              <Label>{t('profile.headline')}</Label>
              <Input value={p.headline} onChange={e => sp('headline', e.target.value)} placeholder={t('editProfile.headlinePlaceholder')} className="mt-1 h-11" />
              <p className="text-[11px] text-muted-foreground mt-1">{t('editProfile.headlineHint')}</p>
            </div>
            <div>
              <Label>{t('editProfile.bio')}</Label>
              <Textarea data-page-guide="profile-edit-bio" value={p.bio} onChange={e => sp('bio', e.target.value)}
                placeholder={t('editProfile.bioPlaceholder')} rows={4} className="mt-1" />
            </div>
          </Section>

          {/* Contact & Location */}
          <Section icon={MapPin} title={t('editProfile.contactLocation')}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>{t('profile.location')}</Label>
                <Input data-page-guide="profile-edit-location" value={p.location} onChange={e => sp('location', e.target.value)} placeholder={t('editProfile.cityCountry')} className="mt-1 h-11" />
              </div>
              <div>
                <Label>{t('editProfile.phone')}</Label>
                <Input value={p.phone} onChange={e => sp('phone', e.target.value)} placeholder="+1 234 567 8900" className="mt-1 h-11" />
              </div>
            </div>
            <div>
              <Label>{t('editProfile.website')}</Label>
              <Input value={p.website} onChange={e => sp('website', e.target.value)} placeholder="https://yourwebsite.com" className="mt-1 h-11" />
            </div>
          </Section>

          {/* Experience */}
          <Section icon={Briefcase} title={t('editProfile.workExperience')} defaultOpen={false}>
            <EntryListEditor values={p.experience} onChange={v => sp('experience', v)}
              labels={{ title: t('editProfile.jobTitle'), org: t('editProfile.company'), titlePH: t('editProfile.jobTitlePlaceholder'), orgPH: t('editProfile.companyPlaceholder') }} />
          </Section>

          {/* Education */}
          <Section icon={GraduationCap} title={t('profile.education')} defaultOpen={false}>
            <EntryListEditor values={p.education} onChange={v => sp('education', v)}
              labels={{ title: t('editProfile.degree'), org: t('editProfile.institution'), titlePH: t('editProfile.degreePlaceholder'), orgPH: t('editProfile.institutionPlaceholder') }} />
          </Section>

          {/* Skills */}
          <Section icon={Star} title={t('profile.skills')} defaultOpen={false}>
            <p className="text-xs text-muted-foreground">{t('editProfile.skillsHint')}</p>
            <TagListEditor values={p.skills} onChange={v => sp('skills', v)} placeholder={t('editProfile.skillsPlaceholder')} />
          </Section>

          {/* Languages */}
          <Section icon={LangIcon} title={t('editProfile.languages')} defaultOpen={false}>
            <TagListEditor values={p.languages} onChange={v => sp('languages', v)} placeholder={t('editProfile.languagesPlaceholder')} />
          </Section>

          {/* Social links */}
          <Section icon={Globe} title={t('editProfile.socialLinks')} defaultOpen={false}>
            {[
              { field: 'social_linkedin',  icon: LinkedinIcon,  ph: t('editProfile.linkedin') },
              { field: 'social_twitter',   icon: TwitterIcon,   ph: t('editProfile.twitter') },
              { field: 'social_instagram', icon: InstagramIcon, ph: t('editProfile.instagram') },
              { field: 'social_facebook',  icon: FacebookIcon,  ph: t('editProfile.facebook') },
              { field: 'social_youtube',   icon: YoutubeIcon,   ph: t('editProfile.youtube') },
            ].map(({ field, icon: Icon, ph }) => (
              <div key={field} className="relative">
                <Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input value={(p as any)[field]} onChange={e => sp(field as any, e.target.value)}
                  placeholder={ph} className="pl-9 h-11" />
              </div>
            ))}
          </Section>

          {/* Ticker */}
          <Section icon={Radio} title={t('editProfile.ticker')} defaultOpen={false}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-muted-foreground">{t('editProfile.tickerHint')}</p>
              <button data-page-guide="profile-edit-ticker" type="button" role="switch" aria-checked={p.ticker_type !== 'none'}
                onClick={() => sp('ticker_type', p.ticker_type === 'none' ? 'auto' : 'none')}
                className={`relative inline-flex h-6 w-11 rounded-full transition-colors ${p.ticker_type !== 'none' ? 'bg-primary' : 'bg-secondary'}`}>
                <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${p.ticker_type !== 'none' ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
            </div>
            {p.ticker_type !== 'none' && (
              <>
                <div className="grid grid-cols-2 gap-2 mb-3">
                  {TICKER_TYPES.filter(tt => tt.value !== 'none').map(tt => {
                    const TI = tt.Icon;
                    const sel = p.ticker_type === tt.value;
                    return (
                      <button key={tt.value} type="button" onClick={() => sp('ticker_type', tt.value)}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-all text-xs ${sel ? 'border-primary bg-primary-subtle' : 'border-border hover:border-primary/30'}`}>
                        <TI className="w-3.5 h-3.5 shrink-0 text-primary" />
                        <span className="font-medium">{t(`ticker.${tt.value}.label`, tt.label)}</span>
                      </button>
                    );
                  })}
                </div>
                <Input value={p.ticker_text} onChange={e => sp('ticker_text', e.target.value)}
                  placeholder={t(`ticker.${p.ticker_type}.placeholder`, TICKER_TYPES.find(tt => tt.value === p.ticker_type)?.placeholder || t('editProfile.tickerMessage'))} className="h-11 mb-2" />
                {p.ticker_text && <TickerBar text={p.ticker_text} type={p.ticker_type} />}
              </>
            )}
          </Section>

          <VerificationRequest />

          <Button data-page-guide="profile-edit-save" onClick={handleSavePersonal} disabled={saving || !p.display_name}
            className="w-full h-12 rounded-2xl bg-primary hover:bg-primary-hover text-white font-semibold text-base shadow-md shadow-primary/20">
            {saving ? t('editProfile.saving') : t('editProfile.save')}
          </Button>
        </div>
      )}

      {/* ══════════════ BUSINESS TAB ══════════════ */}
      {tab === 'business' && recordsFailed && <ErrorState message={t('myBusiness.loadFailed')} onRetry={() => window.location.reload()} />}
      {isBusinessSetup && tab === 'business' && records?.length === 0 && !editsOldCopy && profile && (
        <div className="space-y-4">
          <StartBusinessCard />
          {/* Also without a business record: a website can exist on its own. */}
          <div className="rounded-2xl border border-border/50 bg-card p-4">
            <h2 className="mb-3 font-semibold">{t('website.yours')}</h2>
            <WebsiteSectionsPanel />
          </div>
        </div>
      )}
      {tab === 'business' && editsOldCopy && (
        <div className="space-y-4">

          {/* Business photos */}
          <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
            <div className="relative">
              {/* Business cover — controls use the gold/amber scheme only */}
              <div className="h-32 bg-primary relative">
                {editingBusinessCover && typeof b.business_cover_url === 'string' && b.business_cover_url ? (
                  <CoverPositionEditor
                    src={b.business_cover_url}
                    position={b.business_cover_position}
                    theme="gold"
                    className="absolute inset-0"
                    onConfirm={pos => { sb('business_cover_position', pos); setEditingBusinessCover(false); }}
                    onCancel={() => setEditingBusinessCover(false)}
                  />
                ) : (
                  <>
                    {b.business_cover_url && typeof b.business_cover_url === 'string' && b.business_cover_url && (
                      <Image src={b.business_cover_url} alt={t('profile.coverPhoto')} fill className="object-cover" unoptimized
                        style={{ objectPosition: b.business_cover_position || 'center' }} />
                    )}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <ImageUpload value={b.business_cover_url} onChange={url => { sb('business_cover_url', url); sb('business_cover_position', ''); }}
                        placeholder="" aspectRatio="aspect-video"
                        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer" />
                      <div className="bg-black/40 backdrop-blur-sm rounded-xl px-3 py-1.5 flex items-center gap-1.5 pointer-events-none">
                        <Camera className="w-3.5 h-3.5 text-white" />
                        <span className="text-white text-xs font-medium">{t('editProfile.editCover')}</span>
                      </div>
                    </div>
                    {typeof b.business_cover_url === 'string' && b.business_cover_url && (
                      <CoverPositionTrigger theme="gold" className="absolute bottom-2 right-2"
                        onClick={() => setEditingBusinessCover(true)} />
                    )}
                  </>
                )}
              </div>
              <div className="px-4 -mt-10 pb-3">
                <div className="relative w-20 h-20">
                  <div className="w-20 h-20 rounded-2xl ring-4 ring-card overflow-hidden bg-primary flex items-center justify-center text-white text-2xl font-bold shadow-lg">
                    {b.business_logo_url && typeof b.business_logo_url === 'string' && b.business_logo_url
                      ? <Image src={b.business_logo_url} alt={t('profile.logo')} width={80} height={80} className="w-full h-full object-cover" unoptimized />
                      : (b.business_name?.charAt(0) || 'B')}
                  </div>
                  <div className="absolute inset-0 rounded-2xl overflow-hidden">
                    <ImageUpload value={b.business_logo_url} onChange={url => sb('business_logo_url', url)}
                      placeholder="" aspectRatio="aspect-square"
                      className="opacity-0 absolute inset-0 w-full h-full cursor-pointer" />
                    <div className="absolute bottom-0 right-0 w-6 h-6 bg-primary rounded-tl-lg flex items-center justify-center pointer-events-none">
                      <Camera className="w-3 h-3 text-white" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Core business info */}
          <Section icon={Building2} title={t('editProfile.businessInfo')}>
            <div>
              <Label htmlFor="business-name">{t('editProfile.businessName')}</Label>
              <Input id="business-name" value={b.business_name} onChange={e => sb('business_name', e.target.value)} placeholder={t('editProfile.businessNamePlaceholder')} className="mt-1 h-11" />
            </div>
            <div>
              <Label htmlFor="business-description">{t('editProfile.businessAbout')}</Label>
              <Textarea id="business-description" value={b.business_description} onChange={e => sb('business_description', e.target.value)}
                placeholder={t('editProfile.businessAboutPlaceholder')} rows={4} className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="business-type">{t('editProfile.businessType')}</Label>
                <select id="business-type" value={b.business_type} onChange={e => sb('business_type', e.target.value)}
                  className="w-full h-11 px-3 mt-1 bg-secondary/50 border border-border/50 rounded-xl text-sm outline-none focus:ring-1 focus:ring-primary/30">
                  <option value="">{t('editProfile.selectType')}</option>
                  <option value="Sole Proprietorship">{t('editProfile.types.soleProprietorship')}</option>
                  <option value="Partnership">{t('editProfile.types.partnership')}</option>
                  <option value="Private Limited Company (PLC)">{t('editProfile.types.plc')}</option>
                  <option value="Public Limited Company (SC)">{t('editProfile.types.sc')}</option>
                  <option value="NGO / Non-Profit">{t('editProfile.types.ngo')}</option>
                  <option value="Government Entity">{t('editProfile.types.government')}</option>
                  <option value="Cooperative">{t('editProfile.types.cooperative')}</option>
                  <option value="Franchise">{t('editProfile.types.franchise')}</option>
                </select>
              </div>
              <div>
                <Label htmlFor="business-team-size">{t('editProfile.teamSize')}</Label>
                <select id="business-team-size" value={b.business_team_size} onChange={e => sb('business_team_size', e.target.value)}
                  className="w-full h-11 px-3 mt-1 bg-secondary/50 border border-border/50 rounded-xl text-sm outline-none focus:ring-1 focus:ring-primary/30">
                  <option value="">{t('editProfile.selectSize')}</option>
                  <option value="1 (Just me)">{t('editProfile.justMe')}</option>
                  <option>2–10</option>
                  <option>11–50</option>
                  <option>51–200</option>
                  <option>201–500</option>
                  <option>500+</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="business-founded-year">{t('editProfile.foundedYear')}</Label>
                <Input id="business-founded-year" inputMode="numeric" value={b.business_founded_year} onChange={e => sb('business_founded_year', e.target.value)} placeholder={t('editProfile.foundedPlaceholder')} className="mt-1 h-11" />
              </div>
              <div>
                <Label htmlFor="business-registration-number">{t('editProfile.registration')}</Label>
                <Input id="business-registration-number" value={b.business_registration_number} onChange={e => sb('business_registration_number', e.target.value)} placeholder="e.g. ETH-123456" className="mt-1 h-11" />
              </div>
            </div>
          </Section>

          {/* The published website's sections, edited in place */}
          <Section icon={Globe} title={t('website.yours')}>
            <WebsiteSectionsPanel businessCategory={b.business_category} />
          </Section>

          {/* Contact */}
          <Section icon={Phone} title={t('editProfile.contactInfo')}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input type="email" aria-label={t('editProfile.businessEmail')} value={b.business_contact_email} onChange={e => sb('business_contact_email', e.target.value)}
                  placeholder="contact@business.com" className="pl-9 mt-0 h-11" />
              </div>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input aria-label={t('editProfile.businessPhone')} value={b.business_contact_phone} onChange={e => sb('business_contact_phone', e.target.value)}
                  placeholder="+1 234 567 8900" className="pl-9 mt-0 h-11" />
              </div>
            </div>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input aria-label={t('editProfile.businessAddress')} value={b.business_address} onChange={e => sb('business_address', e.target.value)}
                placeholder={t('editProfile.addressPlaceholder')} className="pl-9 h-11" />
            </div>
            <div className="relative">
              <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input aria-label={t('editProfile.businessWebsite')} value={b.business_website} onChange={e => sb('business_website', e.target.value)}
                placeholder="https://yourcompany.com" className="pl-9 h-11" />
            </div>
          </Section>

          {/* Services */}
          <Section icon={Star} title={t('editProfile.services')} defaultOpen={false}>
            <TagListEditor values={b.services} onChange={v => sb('services', v)} placeholder={t('editProfile.servicesPlaceholder')} />
          </Section>

          {/* Service areas */}
          <Section icon={MapPin} title={t('editProfile.serviceAreas')} defaultOpen={false}>
            <p className="text-xs text-muted-foreground">{t('editProfile.serviceAreasHint')}</p>
            <TagListEditor values={b.service_areas} onChange={v => sb('service_areas', v)} placeholder={t('editProfile.serviceAreasPlaceholder')} />
          </Section>

          {/* Certifications */}
          <Section icon={CheckCircle} title={t('editProfile.certifications')} defaultOpen={false}>
            <p className="text-xs text-muted-foreground mb-2">{t('editProfile.certificationsHint')}</p>
            <CertListEditor values={b.certifications} onChange={v => sb('certifications', v)} type="cert" />
          </Section>

          {/* Awards */}
          <Section icon={Award} title={t('editProfile.awards')} defaultOpen={false}>
            <p className="text-xs text-muted-foreground mb-2">{t('editProfile.awardsHint')}</p>
            <CertListEditor values={b.awards} onChange={v => sb('awards', v)} type="award" />
          </Section>

          {/* Social links */}
          <Section icon={Globe} title={t('editProfile.socialPresence')} defaultOpen={false}>
            {[
              { field: 'business_social_linkedin', icon: LinkedinIcon, ph: t('editProfile.linkedinCompany') },
              { field: 'business_social_twitter',  icon: TwitterIcon,  ph: t('editProfile.twitterHandle') },
              { field: 'business_social_facebook', icon: FacebookIcon, ph: t('editProfile.facebookPage') },
            ].map(({ field, icon: Icon, ph }) => (
              <div key={field} className="relative">
                <Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input aria-label={ph} value={(b as any)[field]} onChange={e => sb(field as any, e.target.value)}
                  placeholder={ph} className="pl-9 h-11" />
              </div>
            ))}
          </Section>

          {/* Theme color */}
          <div className="bg-card rounded-2xl border border-border/50 p-4">
            <Label className="text-sm font-semibold">{t('editProfile.brandColor')}</Label>
            <div className="flex gap-3 mt-3 flex-wrap">
              {['#2563EB','#D4AF37','#8B5CF6','#06B6D4','#F97316','#EC4899','#10B981','#EF4444','#0F172A','#64748B'].map(color => (
                <button key={color} type="button" aria-label={t('editProfile.brandColorNamed', { color })} aria-pressed={b.business_theme_color === color} onClick={() => sb('business_theme_color', color)}
                  className={`w-9 h-9 rounded-full border-2 transition-all shadow-sm ${b.business_theme_color === color ? 'border-foreground scale-110 shadow-md' : 'border-transparent'}`}
                  style={{ backgroundColor: color }} />
              ))}
            </div>
          </div>

          <Button data-page-guide="profile-edit-save" onClick={handleSaveBusiness} disabled={saving || !b.business_name}
            className="w-full h-12 rounded-2xl bg-primary hover:bg-primary-hover text-white font-semibold text-base shadow-md shadow-primary/20">
            {saving ? t('editProfile.businessSaving') : profile?.has_business_profile ? t('editProfile.businessSave') : t('profile.createBusinessProfile')}
          </Button>
        </div>
      )}
    </div>
  );
}

export default function ProfileEditPage() {
  return <ErrorBoundary><ProfileEdit /></ErrorBoundary>;
}
