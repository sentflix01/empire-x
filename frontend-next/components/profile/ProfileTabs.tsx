'use client';
import React from 'react';

interface ProfileTabsProps<K extends string> {
  tabs: ReadonlyArray<{ key: K; label: string }>;
  value: K;
  onChange: (key: K) => void;
  /** Classes of the chosen button: the Personal or the Business colour. */
  activeClass: string;
  /** The page guide's marker for this row. */
  guide?: string;
}

/** The row of large buttons under the profile header: Posts and About, the same on Personal and Business. */
export default function ProfileTabs<K extends string>({ tabs, value, onChange, activeClass, guide }: ProfileTabsProps<K>) {
  return (
    <div data-page-guide={guide} className="flex gap-1 bg-card rounded-xl border border-border/50 p-1">
      {tabs.map(({ key, label }) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}
          className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${value === key ? activeClass : 'text-muted-foreground hover:bg-secondary'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}
