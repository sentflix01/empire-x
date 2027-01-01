'use client';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Briefcase, GraduationCap } from 'lucide-react';
import type { UserProfile } from '@/lib/api/entities';

// Stored as JSON text; anything else (null, bad JSON, not a list) shows nothing.
const jsonList = (raw: unknown): any[] => { try { const v = JSON.parse(String(raw || "[]")); return Array.isArray(v) ? v : []; } catch { return []; } };

/** True when the person wrote anything that PersonAbout shows. */
export const hasPersonAbout = (profile: UserProfile) => Boolean(profile.bio || profile.headline || profile.location
  || [profile.skills, profile.experience, profile.education].some((raw) => jsonList(raw).length));

/** What a person wrote about themselves: the About of the Personal profile, and "About me" on the Business one. */
export default function PersonAbout({ profile }: { profile: UserProfile }) {
  const { t } = useTranslation();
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
                  <p className="text-xs text-muted-foreground">{e.company}</p>
                  <p className="text-xs text-muted-foreground">{e.period}</p>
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
                  <p className="text-sm font-medium">{e.degree}</p>
                  <p className="text-xs text-muted-foreground">{e.school}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
