'use client';
/**
 * TierGatedSection — wraps any feature and shows UpgradePromptModal on 403
 *
 * Usage — wrap any component that requires a paid tier:
 *   <TierGatedSection feature="bulk_import">
 *     <BulkImportButton />
 *   </TierGatedSection>
 *
 * Or use the hook directly:
 *   const { allowed, currentTier, requiredTier } = useTierGate('bulk_import');
 *   if (!allowed) return <LockedState />;
 *
 * Files touched: frontend-next/components/subscription/TierGatedSection.tsx
 */
import React, { useState, useEffect } from 'react';
import { Lock } from 'lucide-react';
import UpgradePromptModal from './UpgradePromptModal';
import { useLocalizedSections } from '@/lib/useLocalizedSections';
import { fetchPlanLevel, levelMeets, type PlanLevel } from '@/lib/planLevel';

type Tier = PlanLevel;

const FEATURE_REQUIRED_TIER: Record<string, Tier> = {
  bulk_import:              'premium',
  live_location_tracking:   'pro',
  // webhooks and api_keys are not built yet (flag business_integrations, off):
  // no screen offers them, so there is nothing to gate or upsell here.
  analytics:                'premium',
  builder_premium:          'premium',
  builder_pro:              'pro',
};

// ── Hook ──────────────────────────────────────────────────────────────────────
interface TierGateResult {
  allowed: boolean;
  loading: boolean;
  currentTier: Tier;
  requiredTier: Tier;
  tierFeatures: string[];
}

/** `businessId`: whose plan counts. Needed when the owner has several businesses. */
export function useTierGate(feature: string, businessId?: string | null): TierGateResult {
  const { getSection } = useLocalizedSections();
  const [currentTier, setCurrentTier] = useState<Tier>('freemium');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    void fetchPlanLevel(businessId).then((level) => { if (live) { setCurrentTier(level); setLoading(false); } });
    return () => { live = false; };
  }, [businessId]);

  const requiredTier: Tier = FEATURE_REQUIRED_TIER[feature] ?? 'premium';
  const allowed = levelMeets(currentTier, requiredTier);

  // Pull tierFeatures from builderSections if this is a section key
  const sectionDef = getSection(feature);
  const tierFeatures = sectionDef?.tierFeatures ?? [];

  return { allowed, loading, currentTier, requiredTier, tierFeatures };
}

// ── Component ─────────────────────────────────────────────────────────────────
interface TierGatedSectionProps {
  feature: string;
  /** Whose plan counts, when the owner has several businesses. */
  businessId?: string | null;
  children: React.ReactNode;
  /** Custom lock UI — shown instead of default lock overlay when not allowed */
  fallback?: React.ReactNode;
}

export default function TierGatedSection({
  feature,
  businessId,
  children,
  fallback,
}: TierGatedSectionProps) {
  const { allowed, loading, currentTier, requiredTier, tierFeatures } = useTierGate(feature, businessId);
  const [showModal, setShowModal] = useState(false);

  if (loading) {
    return (
      <div className="animate-pulse rounded-xl bg-secondary/40 h-12 w-full" />
    );
  }

  if (!allowed) {
    if (fallback) return <>{fallback}</>;

    return (
      <>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="relative w-full rounded-xl border-2 border-dashed border-primary/30 bg-primary-subtle p-4 text-center hover:bg-primary-subtle transition-colors group"
        >
          <Lock className="w-5 h-5 text-primary mx-auto mb-1.5 group-hover:scale-110 transition-transform" />
          <p className="text-sm font-medium text-primary">
            {feature.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
          </p>
          <p className="text-xs text-primary/70 mt-0.5">
            Requires the {requiredTier === 'pro' ? 'Pro' : 'Premium'} plan. Click to upgrade
          </p>
        </button>

        <UpgradePromptModal
          open={showModal}
          onClose={() => setShowModal(false)}
          feature={feature}
          currentTier={currentTier}
          requiredTier={requiredTier}
          tierFeatures={tierFeatures}
        />
      </>
    );
  }

  return <>{children}</>;
}
