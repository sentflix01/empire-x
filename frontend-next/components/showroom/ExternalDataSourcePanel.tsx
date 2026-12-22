'use client'
import React, { useState, useRef, useEffect } from 'react';
import { ExternalDataSource } from '../../types/externalApi';
import { apiFetch } from '@/lib/api/client';
import { useTranslation } from 'react-i18next';
import { tx } from '@/lib/tx';

interface Props {
  showroomId: string;
  sectionKey: string;
  sectionLabel: string;
  existingSource?: ExternalDataSource;
  onSaved?: (source: ExternalDataSource) => void;
  onDeleted?: () => void;
}

type AuthMethod = 'none' | 'bearer_token' | 'api_key_header' | 'api_key_query';

// Translation keys for each method (English text lives in locales/en.json).
const AUTH_METHOD_LABELS: Record<AuthMethod, string> = {
  none: 'studio.source.auth.none',
  bearer_token: 'studio.source.auth.bearer',
  api_key_header: 'studio.source.auth.header',
  api_key_query: 'studio.source.auth.query',
};

export default function ExternalDataSourcePanel({
  showroomId,
  sectionKey,
  sectionLabel,
  existingSource,
  onSaved,
  onDeleted,
}: Props) {
  const { t } = useTranslation();
  const apiBase = `/api/showrooms/${showroomId}/external-sources`;

  // ── Form state ────────────────────────────────────────────────────────────
  const [isEnabled, setIsEnabled] = useState<boolean>(existingSource?.is_enabled ?? true);
  const [url, setUrl] = useState<string>(existingSource?.url ?? '');
  const [authMethod, setAuthMethod] = useState<AuthMethod>(existingSource?.auth_method ?? 'none');
  const [credential, setCredential] = useState<string>('');
  const [headerName, setHeaderName] = useState<string>(existingSource?.header_name ?? '');
  const [queryParam, setQueryParam] = useState<string>(existingSource?.query_param ?? '');
  // TTL stored in minutes in the UI; default 5 min = 300 s
  const [ttlMinutes, setTtlMinutes] = useState<number>(
    existingSource ? Math.round(existingSource.ttl_seconds / 60) : 5
  );

  // ── UI state ──────────────────────────────────────────────────────────────
  const [urlError, setUrlError] = useState<string>('');
  const [ttlError, setTtlError] = useState<string>('');
  const [credentialError, setCredentialError] = useState<string>('');
  const [serverError, setServerError] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [isTogglingEnabled, setIsTogglingEnabled] = useState<boolean>(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);

  // Track whether the credential input is rendered and accessible
  const credentialRef = useRef<HTMLInputElement | null>(null);
  // Track the previous auth method so we can detect when credential field just appeared
  const prevAuthMethod = useRef<AuthMethod>(authMethod);

  // Sync form state when existingSource changes (e.g. after a successful save returns
  // the server-persisted record, or when the parent swaps which source is being edited).
  useEffect(() => {
    if (existingSource) {
      setIsEnabled(existingSource.is_enabled);
      setUrl(existingSource.url);
      setAuthMethod(existingSource.auth_method);
      setHeaderName(existingSource.header_name ?? '');
      setQueryParam(existingSource.query_param ?? '');
      setTtlMinutes(Math.round(existingSource.ttl_seconds / 60));
      // Never pre-fill the credential — the server never sends it
      setCredential('');
      // Clear any stale errors that belong to the previous state
      setUrlError('');
      setTtlError('');
      setCredentialError('');
      setServerError('');
    }
  }, [existingSource?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // When auth method changes away from 'none', clear any stale credential errors
  useEffect(() => {
    if (prevAuthMethod.current === 'none' && authMethod !== 'none') {
      setCredentialError('');
    }
    prevAuthMethod.current = authMethod;
  }, [authMethod]);

  // ── Helpers ───────────────────────────────────────────────────────────────

  /** Enforce HTTPS prefix client-side. */
  function handleUrlChange(value: string) {
    setUrl(value);
    if (value.trim() && !value.trim().startsWith('https://')) {
      setUrlError(tx('studio.source.urlHttps', 'URL must start with https://'));
    } else {
      setUrlError('');
    }
  }

  function handleTtlChange(raw: string) {
    const parsed = parseInt(raw, 10);
    setTtlMinutes(isNaN(parsed) ? 0 : parsed);
    if (isNaN(parsed) || parsed < 1 || parsed > 1440) {
      setTtlError(tx('studio.source.ttlRange', 'TTL must be between 1 and 1440 minutes'));
    } else {
      setTtlError('');
    }
  }

  /** Returns true if the credential input is currently rendered in the DOM and accessible. */
  function isCredentialFieldRendered(): boolean {
    return credentialRef.current !== null;
  }

  function validate(): boolean {
    let valid = true;

    // URL validation
    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      setUrlError(tx('studio.source.urlRequired', 'URL is required'));
      valid = false;
    } else if (!trimmedUrl.startsWith('https://')) {
      setUrlError(tx('studio.source.urlHttps', 'URL must start with https://'));
      valid = false;
    }

    // TTL validation
    if (!ttlMinutes || ttlMinutes < 1 || ttlMinutes > 1440) {
      setTtlError(tx('studio.source.ttlRange', 'TTL must be between 1 and 1440 minutes'));
      valid = false;
    }

    // Credential validation: required when auth method !== 'none'
    if (authMethod !== 'none') {
      if (!isCredentialFieldRendered()) {
        // Field not yet in the DOM — block save
        setCredentialError(tx('studio.source.credBeforeSave', 'Please enter the credential before saving'));
        valid = false;
      } else if (!credential.trim() && !existingSource) {
        // New source: credential required
        setCredentialError(tx('studio.source.credRequired', 'Credential is required for the selected auth method'));
        valid = false;
      }
    }

    return valid;
  }

  async function handleSave() {
    setServerError('');
    setCredentialError('');
    if (!validate()) return;

    const body: Record<string, unknown> = {
      section_key: sectionKey,
      url: url.trim(),
      auth_method: authMethod,
      ttl_seconds: ttlMinutes * 60,
      is_enabled: isEnabled,
    };

    // Only include credential if user has typed one
    if (authMethod !== 'none' && credential.trim()) {
      body.credential = credential.trim();
    }

    if (authMethod === 'api_key_header' && headerName.trim()) {
      body.header_name = headerName.trim();
    }

    if (authMethod === 'api_key_query' && queryParam.trim()) {
      body.query_param = queryParam.trim();
    }

    setIsSaving(true);
    try {
      const res = await apiFetch(
        existingSource ? `${apiBase}/${existingSource.id}` : apiBase,
        {
          method: existingSource ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      );

      if (res.status === 422) {
        const json = await res.json().catch(() => ({}));
        setServerError(json.detail || json.error || tx('studio.source.validationFailed', 'Validation failed'));
        return;
      }

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setServerError(json.error === 'upgrade_required'
          ? tx('studio.source.needsPro', 'External data sources are coming soon, for Enterprise businesses only. You can still turn off or delete a source you already have.')
          : json.error || `Request failed (${res.status})`);
        return;
      }

      const saved: ExternalDataSource = await res.json();
      // Clear the credential input — server never returns the value anyway
      setCredential('');
      onSaved?.(saved);
    } catch {
      setServerError(tx('studio.source.network', 'Network error — please try again'));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleEnabled() {
    if (!existingSource) return;
    setIsTogglingEnabled(true);
    try {
      const res = await apiFetch(`${apiBase}/${existingSource.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_enabled: !isEnabled }),
      });
      if (res.ok) {
        setIsEnabled(prev => !prev);
      }
    } catch {
      // silent — toggle returns to previous state visually
    } finally {
      setIsTogglingEnabled(false);
    }
  }

  async function handleDelete() {
    if (!existingSource) return;
    setShowDeleteConfirm(false);
    setIsDeleting(true);
    try {
      const res = await apiFetch(`${apiBase}/${existingSource.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        onDeleted?.();
      } else {
        const json = await res.json().catch(() => ({}));
        setServerError(json.error || tx('studio.source.deleteFailed', 'Delete failed ({{status}})', { status: res.status }));
      }
    } catch {
      setServerError(tx('studio.source.network', 'Network error — please try again'));
    } finally {
      setIsDeleting(false);
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  const needsCredential = authMethod !== 'none';
  const isEditMode = !!existingSource;

  // Enterprise only and not live yet (owner, 22 Dec 2026): no new sources, and
  // the server refuses them. A source saved earlier can still be turned off or deleted.
  if (!isEditMode) {
    return (
      <p role="note" className="mt-3 text-xs text-muted-foreground">
        <strong>{t('studio.source.title')}:</strong> {t('studio.source.comingSoon')}
      </p>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-border/60 bg-card dark:bg-background overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-border/30 bg-primary-subtle/50">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold text-primary uppercase tracking-wide">
            {t('studio.source.title')}
          </span>
          <span className="text-[10px] text-muted-foreground">{sectionLabel}</span>
        </div>

        {/* Enable / Disable toggle — only meaningful when source already exists */}
        {isEditMode && (
          <button
            type="button"
            onClick={handleToggleEnabled}
            disabled={isTogglingEnabled}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1 disabled:opacity-50 ${
              isEnabled ? 'bg-primary' : 'bg-muted'
            }`}
            aria-label={isEnabled ? t('studio.source.disable') : t('studio.source.enable')}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                isEnabled ? 'translate-x-[18px]' : 'translate-x-[2px]'
              }`}
            />
          </button>
        )}

        {/* Inline toggle for new (unsaved) sources */}
        {!isEditMode && (
          <label className="flex items-center gap-1.5 cursor-pointer">
            <span className="text-[10px] text-muted-foreground">{t('studio.source.enableOnSave')}</span>
            <button
              type="button"
              onClick={() => setIsEnabled(v => !v)}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1 ${
                isEnabled ? 'bg-primary' : 'bg-muted'
              }`}
              aria-label={isEnabled ? t('studio.source.willEnable') : t('studio.source.willDisable')}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                  isEnabled ? 'translate-x-[18px]' : 'translate-x-[2px]'
                }`}
              />
            </button>
          </label>
        )}
      </div>

      {/* Form body */}
      <div className="p-3 space-y-3">
        {/* Published sites and feed cards do not load this data yet (DECISIONS 2026-12-22). */}
        <p role="note" className="text-xs text-muted-foreground">{t('studio.source.comingSoon')}</p>

        {/* URL input */}
        <div>
          <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
            {t('studio.source.apiUrl')} <span className="text-destructive">*</span>
          </label>
          <input
            type="url"
            value={url}
            onChange={e => handleUrlChange(e.target.value)}
            placeholder="https://api.example.com/data"
            className={`w-full text-xs px-2.5 py-2 rounded-xl border bg-card dark:bg-background focus:outline-none focus:ring-1 focus:ring-primary ${
              urlError ? 'border-destructive' : 'border-border/60'
            }`}
          />
          {urlError && (
            <p className="text-[10px] text-destructive mt-0.5">{urlError}</p>
          )}
        </div>

        {/* Auth method */}
        <div>
          <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
            {t('studio.source.authMethod')}
          </label>
          <select
            value={authMethod}
            onChange={e => setAuthMethod(e.target.value as AuthMethod)}
            className="w-full text-xs px-2.5 py-2 rounded-xl border border-border/60 bg-card dark:bg-background focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {(Object.keys(AUTH_METHOD_LABELS) as AuthMethod[]).map(method => (
              <option key={method} value={method}>
                {t(AUTH_METHOD_LABELS[method])}
              </option>
            ))}
          </select>
        </div>

        {/* Credential input — rendered only when auth method !== 'none' */}
        {needsCredential && (
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
              {authMethod === 'bearer_token' ? t('studio.source.bearerToken') : t('studio.source.apiKey')}{' '}
              {isEditMode && (
                <span className="font-normal text-muted-foreground/70">{t('studio.source.keepExisting')}</span>
              )}
              {!isEditMode && <span className="text-destructive">*</span>}
            </label>
            <input
              ref={credentialRef}
              type="password"
              value={credential}
              onChange={e => {
                setCredential(e.target.value);
                if (credentialError) setCredentialError('');
              }}
              placeholder={isEditMode ? '••••••••' : t('studio.source.enterCredential')}
              autoComplete="new-password"
              className={`w-full text-xs px-2.5 py-2 rounded-xl border bg-card dark:bg-background focus:outline-none focus:ring-1 focus:ring-primary ${
                credentialError ? 'border-destructive' : 'border-border/60'
              }`}
            />
            {credentialError && (
              <p className="text-[10px] text-destructive mt-0.5">{credentialError}</p>
            )}
          </div>
        )}

        {/* Header name — only for api_key_header */}
        {authMethod === 'api_key_header' && (
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
              {t('studio.source.headerName')}
            </label>
            <input
              type="text"
              value={headerName}
              onChange={e => setHeaderName(e.target.value)}
              placeholder="X-API-Key"
              className="w-full text-xs px-2.5 py-2 rounded-xl border border-border/60 bg-card dark:bg-background focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        )}

        {/* Query param name — only for api_key_query */}
        {authMethod === 'api_key_query' && (
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
              {t('studio.source.queryName')}
            </label>
            <input
              type="text"
              value={queryParam}
              onChange={e => setQueryParam(e.target.value)}
              placeholder="api_key"
              className="w-full text-xs px-2.5 py-2 rounded-xl border border-border/60 bg-card dark:bg-background focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        )}

        {/* TTL */}
        <div>
          <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
            {t('studio.source.ttl')}
          </label>
          <input
            type="number"
            value={ttlMinutes}
            min={1}
            max={1440}
            onChange={e => handleTtlChange(e.target.value)}
            className={`w-full text-xs px-2.5 py-2 rounded-xl border bg-card dark:bg-background focus:outline-none focus:ring-1 focus:ring-primary ${
              ttlError ? 'border-destructive' : 'border-border/60'
            }`}
          />
          {ttlError ? (
            <p className="text-[10px] text-destructive mt-0.5">{ttlError}</p>
          ) : (
            <p className="text-[10px] text-muted-foreground/60 mt-0.5">
              {t('studio.source.ttlHint', { seconds: ttlMinutes * 60 })}
            </p>
          )}
        </div>

        {/* Server-side error */}
        {serverError && (
          <div className="px-2.5 py-2 rounded-lg bg-destructive-subtle border border-destructive/30 text-[11px] text-destructive">
            {serverError}
          </div>
        )}

        {/* Action buttons */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="flex-1 text-xs font-semibold px-3 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? t('studio.source.saving') : isEditMode ? t('studio.source.update') : t('studio.source.save')}
          </button>

          {isEditMode && !showDeleteConfirm && (
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isDeleting}
              className="text-xs font-semibold px-3 py-2 rounded-xl border border-destructive/30 text-destructive hover:bg-destructive-subtle transition-colors disabled:opacity-50"
            >
              {t('studio.source.delete')}
            </button>
          )}
        </div>

        {/* Delete confirmation */}
        {showDeleteConfirm && (
          <div className="p-2.5 rounded-xl bg-destructive-subtle border border-destructive/30 space-y-2">
            <p className="text-[11px] text-destructive font-medium">
              {t('studio.source.deleteConfirm')}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-destructive hover:bg-destructive/90 text-white transition-colors disabled:opacity-50"
              >
                {isDeleting ? t('studio.source.deleting') : t('studio.source.yesDelete')}
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-border/60 text-muted-foreground hover:bg-secondary/40 transition-colors"
              >
                {t('studio.source.cancel')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
