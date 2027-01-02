'use client';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Briefcase, GraduationCap } from 'lucide-react';
import type { UserProfile } from '@/lib/api/entities';
import { fetchCredentials, type Credential } from '@/lib/api/credentials';
import Credentials from '@/components/profile/Credentials';

// Stored as JSON text; anything else (null, bad JSON, not a list) shows nothing.
const jsonList = (raw: unknown): any[] => { try { const v = JSON.parse(String(raw || "[]")); return Array.isArray(v) ? v : []; } catch { return []; } };

/** True when the person wrote anything that PersonAbout shows. */
const hasPersonAbout = (profile: UserProfile) => Boolean(profile.bio || profile.headline || profile.location
  || [profile.skills, profile.experience, profile.education].some((raw) => jsonList(raw).length));

/** What a person wrote about themselves, with their certificates and awards: the About of the Personal profile, and "About me" on the Business one. */
export default function PersonAbout({ profile, signedIn, isOwner, isAdmin = false }: { profile: UserProfile; signedIn: boolean; isOwner: boolean; isAdmin?: boolean }) {
  const { t } = useTranslation();
  const [credentials, setCredentials] = useState<Credential[] | null>(null);
  const [failed, setFailed] = useState(false);
  const personId = profile.user_id;
  useEffect(() => {
    setCredentials(null);
    setFailed(false);
    if (!signedIn) return;
    let current = true;
    fetchCredentials(personId).then((list) => { if (current) setCredentials(list); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [personId, signedIn]);
  const skills = jsonList(profile.skills);
  const experience = jsonList(profile.experience);
  const education = jsonList(profile.education);

  return (
    <div className="space-y-3">
      {profile.bio && (
        <div className="bg-card rounded-2xl border border-border/50 p-5">
          <h3 className="font-semibold text-sm mb-2">{t('profile.about')}</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">{profile.bio}</p>
        </div>
      )}
      {profile.headline && (
        <div className="bg-card rounded-2xl border border-border/50 p-5">
          <h3 className="font-semibold text-sm mb-2">{t('profile.headline')}</h3>
          <p className="text-sm text-muted-foreground">{profile.headline}</p>
        </div>
      )}
      {profile.location && (
        <div className="bg-card rounded-2xl border border-border/50 p-5">
          <h3 className="font-semibold text-sm mb-2">{t('profile.location')}</h3>
          <p className="text-sm text-muted-foreground">{profile.location}</p>
        </div>
      )}
      {skills.length > 0 && (
        <div className="bg-card rounded-2xl border border-border/50 p-5">
          <h3 className="font-semibold text-sm mb-3">{t('profile.skills')}</h3>
          <div className="flex flex-wrap gap-2">
            {skills.map((s, i) => <span key={i} className="px-3 py-1 rounded-full bg-secondary text-xs font-medium">{s}</span>)}
          </div>
        </div>
      )}
      {experience.length > 0 && (
        <div className="bg-card rounded-2xl border border-border/50 p-5">
          <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><Briefcase className="w-4 h-4" />{t('profile.experience')}</h3>
          <div className="space-y-3">
            {experience.map((e, i) => (
              <div key={i} className="flex gap-3">
                <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center shrink-0"><Briefcase className="w-4 h-4 text-muted-foreground" /></div>
                <div>
                  <p className="text-sm font-medium">{e.title}</p>
                  <p className="text-xs text-muted-foreground">{e.org || e.company}</p>
                  <p className="text-xs text-muted-foreground">{e.period}</p>
                  {e.desc && <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground">{e.desc}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {education.length > 0 && (
        <div className="bg-card rounded-2xl border border-border/50 p-5">
          <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><GraduationCap className="w-4 h-4" />{t('profile.education')}</h3>
          <div className="space-y-3">
            {education.map((e, i) => (
              <div key={i} className="flex gap-3">
                <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center shrink-0"><GraduationCap className="w-4 h-4 text-muted-foreground" /></div>
                <div>
                  <p className="text-sm font-medium">{e.title || e.degree}</p>
                  <p className="text-xs text-muted-foreground">{e.org || e.school}</p>
                  <p className="text-xs text-muted-foreground">{e.period}</p>
                  {e.desc && <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground">{e.desc}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {credentials && <Credentials list={credentials} isOwner={isOwner} isAdmin={isAdmin} onChange={setCredentials} />}
      {failed && <p role="alert" className="text-sm text-destructive">{t('credentials.loadFailed')}</p>}
      {!hasPersonAbout(profile) && (isOwner || (credentials?.length === 0)) && (
        <p className="py-8 text-center text-sm text-muted-foreground">{t(isOwner ? 'profile.aboutEmptyOwner' : 'profile.aboutEmpty')}</p>
      )}
    </div>
  );
}
