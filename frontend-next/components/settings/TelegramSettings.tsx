'use client'
import React, { useState, useEffect } from "react";
import { Trans, useTranslation } from 'react-i18next';
import '@/lib/english/telegram';
import client from "@/lib/api/client";
import { MessageCircle, ExternalLink, Unlink, Bell, BellOff, Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

/**
 * GET /api/telegram/status (backend routes/telegram.ts). A chat is linked
 * only through the bot (audit NB-530): POST /api/telegram/link returns a
 * one-time t.me link, and pressing Start in Telegram connects that chat.
 */
interface TelegramStatus {
  connected: boolean;
  notifications_enabled: boolean;
  bot_configured?: boolean;
  linking_available?: boolean;
  needs_relink?: boolean;
  connect_url?: string | null;
  bot_username?: string | null;
}

export default function TelegramSettings() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [linkUrl, setLinkUrl] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);

  useEffect(() => { loadStatus(); }, []);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const { data } = await client.get("/api/telegram/status");
      setStatus(data);
    } catch {}
    setLoading(false);
  };

  const handleGetLink = async () => {
    setLinking(true);
    try {
      const { data } = await client.post("/api/telegram/link", {});
      setLinkUrl(typeof data?.url === "string" ? data.url : null);
    } catch {
      toast.error(t('telegram.linkFailed'));
    }
    setLinking(false);
  };

  const handleToggle = async () => {
    if (!status?.connected) return;
    setToggling(true);
    try {
      const { data } = await client.put("/api/telegram/notifications", { enabled: !status.notifications_enabled });
      setStatus(s => (s ? { ...s, notifications_enabled: data.enabled } : s));
      toast.success(data.enabled ? t('telegram.enabled') : t('telegram.disabled'));
    } catch {
      toast.error(t('telegram.updateFailed'));
    }
    setToggling(false);
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      await client.delete("/api/telegram/disconnect");
      setStatus(s => (s ? { ...s, connected: false, notifications_enabled: false } : s));
      toast.success(t('telegram.disconnected'));
    } catch {
      toast.error(t('telegram.disconnectFailed'));
    }
    setDisconnecting(false);
  };

  const connectUrl = linkUrl ?? status?.connect_url ?? null;

  if (loading) return (
    <div className="flex items-center gap-2 py-4">
      <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
      <span className="text-sm text-muted-foreground">{t('telegram.loading')}</span>
    </div>
  );

  return (
    <div className="bg-card rounded-2xl border border-border/50 p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-[#2CA5E0] flex items-center justify-center shrink-0">
          <MessageCircle className="w-5 h-5 text-white" />
        </div>
        <div>
          <h3 className="font-semibold">{t('telegram.title')}</h3>
          <p className="text-xs text-muted-foreground">{t('telegram.subtitle')}</p>
        </div>
        <div className={`ml-auto px-2.5 py-1 rounded-full text-xs font-medium ${status?.connected ? "bg-success-subtle text-success" : "bg-secondary text-muted-foreground"}`}>
          {status?.connected ? t('telegram.connected') : t('telegram.notConnected')}
        </div>
      </div>

      {!status?.connected ? (
        /* Connect flow */
        <div className="space-y-3">
          {status?.needs_relink && (
            <p className="text-sm text-muted-foreground" role="status">
              {t('telegram.relink')}
            </p>
          )}
          {connectUrl ? (
            <>
              <div className="bg-secondary/40 rounded-xl p-4 space-y-2">
                <p className="text-sm font-medium">{t('telegram.how')}</p>
                <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                  <li><Trans i18nKey="telegram.step1" components={{ b: <strong /> }} /></li>
                  <li><Trans i18nKey="telegram.step2" components={{ b: <strong /> }} /></li>
                  <li>{t('telegram.step3')}</li>
                </ol>
                <p className="text-xs text-muted-foreground">{t('telegram.expires')}</p>
              </div>
              <div className="flex gap-2">
                <a
                  href={connectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1"
                >
                  <Button className="w-full rounded-full bg-[#2CA5E0] hover:bg-[#1A94D2] text-white">
                    <ExternalLink className="w-4 h-4 mr-2" /> {t('telegram.open')}
                  </Button>
                </a>
                <Button variant="outline" className="rounded-full" onClick={loadStatus}>
                  {t('telegram.refresh')}
                </Button>
              </div>
            </>
          ) : status?.linking_available ? (
            <Button
              className="w-full rounded-full bg-[#2CA5E0] hover:bg-[#1A94D2] text-white"
              onClick={handleGetLink}
              disabled={linking}
            >
              {linking ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <MessageCircle className="w-4 h-4 mr-2" />}
              {t('telegram.connect')}
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground" role="status">
              {t('telegram.unavailable')}
            </p>
          )}
        </div>
      ) : (
        /* Connected — settings */
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/30">
            <div className="flex items-center gap-2">
              {status.notifications_enabled ? (
                <Bell className="w-4 h-4 text-primary" />
              ) : (
                <BellOff className="w-4 h-4 text-muted-foreground" />
              )}
              <div>
                <p className="text-sm font-medium">{t('telegram.receive')}</p>
                <p className="text-xs text-muted-foreground">{t('telegram.receiveHelp')}</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={status.notifications_enabled}
              aria-label={t('telegram.receive')}
              onClick={handleToggle}
              disabled={toggling}
              className={`w-12 h-6 rounded-full transition-colors relative ${status.notifications_enabled ? "bg-primary" : "bg-secondary"}`}
            >
              <div className={`w-5 h-5 rounded-full bg-card shadow absolute top-0.5 transition-transform ${status.notifications_enabled ? "translate-x-6" : "translate-x-0.5"}`} />
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-success bg-success-subtle rounded-xl px-3 py-2">
            <Check className="w-3.5 h-3.5" />
            {status.bot_username ? t('telegram.connectedTo', { bot: status.bot_username }) : t('telegram.connectedStop')}
          </div>

          <button
            onClick={handleDisconnect}
            disabled={disconnecting}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-destructive transition-colors"
          >
            <Unlink className="w-3.5 h-3.5" />
            {disconnecting ? t('telegram.disconnecting') : t('telegram.disconnect')}
          </button>
        </div>
      )}
    </div>
  );
}

