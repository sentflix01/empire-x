'use client'
import Link from 'next/link';
import React, { useState, useRef, useEffect } from "react";
import { useTranslation } from 'react-i18next';
import { businessTypeLabel } from '@/lib/businessTypeLabel';

import { ChevronDown, Plus, Store, Check } from "lucide-react";

interface Business {
  id: string;
  business_name?: string;
  business_category?: string;
  business_type?: string | null;
  business_main_category?: string | null;
  business_theme_color?: string;
}

interface BusinessSwitcherProps {
  businesses: Business[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

export default function BusinessSwitcher({ businesses, selectedId, onSelect }: BusinessSwitcherProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = businesses.find(b => b.id === selectedId);

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  if (businesses.length === 0) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-3 bg-card rounded-2xl border border-border/50 px-4 py-3 w-full hover:shadow-sm transition-shadow"
      >
        <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold shrink-0" style={{ backgroundColor: selected?.business_theme_color || "#2563EB" }}>
          {selected?.business_name?.charAt(0) || "B"}
        </div>
        <div className="flex-1 text-left min-w-0">
          <p className="text-sm font-semibold truncate">{selected?.business_name || "All Businesses"}</p>
          <p className="text-xs text-muted-foreground">{businessTypeLabel(selected, t) || "Overview"}</p>
        </div>
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-card rounded-2xl border border-border/50 shadow-lg z-30 overflow-hidden">
          <button
            onClick={() => { onSelect(null); setOpen(false); }}
            className={`w-full text-left px-4 py-3 hover:bg-secondary/50 flex items-center gap-3 ${!selectedId ? "bg-primary-subtle" : ""}`}
          >
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-white shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <span className="text-sm font-medium flex-1">All Businesses</span>
            {!selectedId && <Check className="w-4 h-4 text-primary" />}
          </button>
          {businesses.map(b => (
            <button
              key={b.id}
              onClick={() => { onSelect(b.id); setOpen(false); }}
              className={`w-full text-left px-4 py-3 hover:bg-secondary/50 flex items-center gap-3 border-t border-border/30 ${b.id === selectedId ? "bg-primary-subtle" : ""}`}
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-sm font-bold shrink-0" style={{ backgroundColor: b.business_theme_color || "#2563EB" }}>
                {b.business_name?.charAt(0) || "B"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{b.business_name}</p>
                <p className="text-xs text-muted-foreground">{businessTypeLabel(b, t)}</p>
              </div>
              {b.id === selectedId && <Check className="w-4 h-4 text-primary" />}
            </button>
          ))}
          <Link href="/business/create" className="flex items-center gap-3 px-4 py-3 text-primary hover:bg-primary-subtle border-t border-border/30">
            <div className="w-8 h-8 rounded-lg bg-primary-subtle flex items-center justify-center shrink-0">
              <Plus className="w-4 h-4" />
            </div>
            <span className="text-sm font-medium">Add New Business</span>
          </Link>
        </div>
      )}
    </div>
  );
}

