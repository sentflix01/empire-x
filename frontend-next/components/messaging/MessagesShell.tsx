'use client';
/**
 * Messages on tablets and computers: the chat list on the left and the open
 * chat on the right, so switching chats keeps your place in the list. Phones
 * show one at a time (the list, or the full-screen chat).
 */
import React, { useLayoutEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Inbox from '@/components/messaging/Inbox';
import { useSplitMessages } from '@/lib/useMediaQuery';
import { useTranslation } from 'react-i18next';
import '@/lib/english/messages';

export default function MessagesShell({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const split = useSplitMessages();
  const pathname = usePathname() ?? '';
  const match = /^\/messages\/([^/]+)/.exec(pathname);
  const selectedId = match ? decodeURIComponent(match[1]) : null;

  // Fill exactly the space below wherever the shell starts. A fixed
  // calc(100dvh - app bar) overflowed when anything sits above it (the Demo
  // practice banner), so the page scrolled and the composer slid off screen.
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!split) return;
    const measure = () => {
      const top = ref.current?.getBoundingClientRect().top ?? 0;
      const viewport = window.visualViewport?.height ?? window.innerHeight;
      setHeight(Math.max(320, Math.round(viewport - Math.max(0, top))));
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' && ref.current?.parentElement
      ? new ResizeObserver(measure) : null;
    if (observer && ref.current?.parentElement) observer.observe(ref.current.parentElement);
    window.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('resize', measure);
    };
  }, [split, selectedId]);

  if (!split) return <>{children}</>;
  // Tablets get a narrower chat list so the open chat keeps room for its
  // input and buttons; computers keep the wider list.
  const columns = 'grid grid-cols-[minmax(220px,280px)_minmax(0,1fr)] lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)]';
  return (
    // The app frame pads its pages; the split view fills the space under the app bar instead.
    <div
      ref={ref}
      className={`${selectedId ? '' : '-mx-4 -my-4 '}${columns} ${height === null ? 'h-[calc(100dvh-3.5rem)]' : ''}`}
      style={height === null ? undefined : { height }}
    >
      <aside aria-label={t('messages.chats')} className="min-h-0 border-e border-border">
        <Inbox selectedId={selectedId} />
      </aside>
      {/* data-chat-open: below 1024 px the floating assistant and guide
          buttons covered the Send button, so globals.css hides them here. */}
      <section aria-label={t('messages.chat')} className="min-h-0 min-w-0" data-chat-open={selectedId ? '' : undefined}>{children}</section>
    </div>
  );
}
