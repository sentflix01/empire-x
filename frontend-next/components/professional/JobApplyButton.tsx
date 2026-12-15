'use client';
/**
 * JobApplyButton — "Apply" on a job card (Professional Services audit F-005).
 * With the job_applications flag off it keeps the old "Contact us to apply".
 */
import React, { useState } from 'react';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { fillForWhiteText } from '@/lib/contrast';
import ProSheet from './ProSheet';
import JobApplyForm from './JobApplyForm';

export default function JobApplyButton({ showroomId, jobTitle, businessName, themeColor, preview = false }: { showroomId: string | null; jobTitle: string; businessName?: string; themeColor: string; preview?: boolean }) {
  const on = useFeatureFlag('job-applications', true);
  const [open, setOpen] = useState(false);
  if (!on || !jobTitle.trim() || (!showroomId && !preview)) return <span className="text-xs text-muted-foreground">Contact us to apply</span>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} data-testid="job-apply" aria-label={`Apply for ${jobTitle}`}
        className="min-h-9 rounded-full px-4 text-xs font-semibold text-white hover:opacity-90" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
        Apply
      </button>
      {open && (
        <ProSheet title={`Apply for ${jobTitle}`} subtitle={businessName} onClose={() => setOpen(false)}>
          <JobApplyForm showroomId={showroomId} jobTitle={jobTitle} preview={preview} />
        </ProSheet>
      )}
    </>
  );
}
