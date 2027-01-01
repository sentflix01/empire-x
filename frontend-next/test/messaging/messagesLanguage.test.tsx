/** Messages in Amharic, with the real translation files: the list, the chat's parts, groups, last seen, and the API's own sentences. */
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http, getAccessToken: () => 't' }));
vi.mock('@/lib/api/entities', () => ({ entities: { UserProfile: { list: vi.fn().mockResolvedValue([]) } } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'me', full_name: 'Me' } }) }));
vi.mock('@/lib/useChatPresence', () => ({ useChatPresence: () => undefined }));
vi.mock('@/lib/socket', () => ({ getSocket: () => ({ on: vi.fn(), off: vi.fn(), emit: vi.fn() }), connectSocket: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/messages' }));
vi.mock('next/dynamic', () => ({ default: () => function Picker() { return null; } }));

import i18n, { ensureLanguage } from '@/lib/i18n';
import am from '@/locales/am.json';
import en from '@/locales/en.json';
import { inboxPreview, inboxTime } from '@/lib/chatDisplay';
import { formatLastSeen } from '@/lib/presence';
import { apiErrorText } from '@/lib/serverText';
import ChoiceDialog from '@/components/messaging/ChoiceDialog';
import Composer from '@/components/messaging/Composer';
import ContextCard from '@/components/messaging/ContextCard';
import CreateGroupDialog from '@/components/messaging/CreateGroupDialog';
import Inbox from '@/components/messaging/Inbox';
import MessageActions from '@/components/messaging/MessageActions';
import MessageList from '@/components/messaging/MessageList';
import MessageReactions from '@/components/messaging/MessageReactions';
import OrderUpdateBubble from '@/components/messaging/OrderUpdateBubble';
import PinnedBar from '@/components/messaging/PinnedBar';
import QuickReplies from '@/components/messaging/QuickReplies';

const english = () => {
  const labels = [...document.querySelectorAll('[aria-label], [placeholder], [title]')].flatMap((el) => ['aria-label', 'placeholder', 'title'].map((name) => el.getAttribute(name) ?? ''));
  return [document.body.textContent ?? '', ...labels].join(' ').match(/[A-Za-z]{2,}/g);
};
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const noop = () => undefined;

beforeEach(async () => {
  for (const fn of Object.values(http)) fn.mockReset();
  http.get.mockResolvedValue({ data: [] });
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
  HTMLElement.prototype.scrollTo = vi.fn() as unknown as typeof HTMLElement.prototype.scrollTo;
  await i18n.changeLanguage('am');
  await ensureLanguage('am');
});
afterAll(async () => { await i18n.changeLanguage('en'); });

describe('Messages in Amharic', () => {
  it('says "go back" for Cancel, because ሰርዝ also means delete', async () => {
    const onClose = vi.fn();
    const choices = [{ label: am.messages.deleteMe, value: 'me', destructive: true }];
    const { unmount } = render(<ChoiceDialog title={am.messages.room.deleteTitle} choices={choices} onChoose={noop} onClose={onClose} />);
    expect(screen.queryByRole('button', { name: 'ሰርዝ' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'ተመለስ' }));
    expect(onClose).toHaveBeenCalledOnce();
    unmount();
    render(<QuickReplies businessId="b" onPick={noop} />);
    fireEvent.click(await screen.findByRole('button', { name: am.messages.quickAdd }));
    expect(screen.queryByRole('button', { name: 'ሰርዝ' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'ተመለስ' }));
    expect(screen.queryByRole('button', { name: 'ተመለስ' })).toBeNull();
    for (const key of ['cancelChoice', 'cancelReply', 'cancelEdit'] as const) expect(am.messages[key]).not.toContain('ሰርዝ');
  });

  it('has every line, with the same placeholders and tags', () => {
    const flat = (tree: object, at = ''): Array<[string, string]> => Object.entries(tree).flatMap(([key, value]) => (typeof value === 'string' ? [[at + key, value] as [string, string]] : flat(value, `${at}${key}.`)));
    const slots = (text = '') => (text.match(/\{\{\w+\}\}|<\/?\w+>/g) ?? []).sort();
    const words = Object.fromEntries(flat(am.messages));
    for (const [key, text] of flat(en.messages)) {
      expect(words[key], key).toBeTruthy();
      expect(slots(words[key]), key).toEqual(slots(text));
    }
  });

  it('knows sentences the API really sends, and leaves others as sent', () => {
    const read = (file: string) => fs.readFileSync(path.resolve(process.cwd(), '../backend', file), 'utf8');
    const source = ['routes/messages.ts', 'lib/messaging.ts', 'lib/socialGraph.ts', 'lib/moderation.ts', 'lib/chatMedia.ts'].map(read).join('\n').replace(/\\u2019/g, '’');
    expect(Object.values(en.messages.server).filter((sentence) => !source.includes(`'${sentence}'`))).toEqual([]);
    expect(apiErrorText({ error: en.messages.server.editWindow }, 'x')).toBe(am.messages.server.editWindow);
    expect(apiErrorText({ error: 'messages_not_allowed', message: en.messages.server.cannotMessage }, 'x')).toBe(am.messages.server.cannotMessage);
    expect(apiErrorText({ error: 'Something new.' }, 'x')).toBe('Something new.');
  });

  it('lists chats: tabs, last line, and an empty search', async () => {
    http.get.mockResolvedValue({ data: [
      { id: 'c1', type: 'dm', other_name: 'ሳራ', last_message_id: 'x', last_message: '📷 Photo', last_message_at: ago(3), unread_count: 2, muted: true },
      { id: 'c2', type: 'group', name: '', last_message: '', unread_count: 0 },
    ] });
    render(<Inbox />);
    expect(await screen.findByText(`📷 ${am.messages.photo}`)).toBeInTheDocument();
    expect(english()).toBeNull();
    fireEvent.change(screen.getByLabelText(am.messages.searchChats), { target: { value: 'ዘዘዘ' } });
    expect(await screen.findByText('ከ“ዘዘዘ” ጋር የሚመሳሰል ውይይት የለም')).toBeInTheDocument();
  });

  it('translates the API\'s own last lines, never what a person wrote', () => {
    expect(inboxPreview('📦 Order: Blue shirt')).toBe(`📦 ${am.messages.ctx.order}: Blue shirt`);
    expect(inboxPreview('Order: Blue shirt')).toBe('Order: Blue shirt');
    expect(inboxPreview('Photo')).toBe('Photo');
  });

  it('shows the parts of a chat', () => {
    const message = { id: 'm1', sender_id: 'me', content: 'ሰላም', type: 'text', created_at: new Date().toISOString() };
    const actions = { onReact: noop, onReply: noop, onCopy: noop, onForward: noop, onPin: noop, onEdit: noop, onDelete: noop, onReport: noop, onClose: noop };
    render(<>
      <Composer conversationId="c1" replyTo={{ name: 'ሳራ', text: 'ሰላም' }} editing={null} uploading={{ done: 1, total: 3 }} onSend={noop} onSaveEdit={noop} onCancelReply={noop} onCancelEdit={noop} onTyping={noop} onPickPhotos={noop} />
      <MessageList messages={[{ ...message, created_at: ago(40) }, message]} loading={false} hasOlder={false} loadingOlder={false} onLoadOlder={noop} firstUnreadId="m1" typing empty={null} renderMessage={() => null} newFromOthers={0} />
      <PinnedBar pins={[{ id: 'a', text: 'ሀ' }, { id: 'b', text: 'ለ' }]} onJump={() => true} />
      <MessageReactions reactions={{ '🔥': { count: 2, users: ['me'] } }} messageId="m1" currentUserId="me" onToggle={noop} />
      <ContextCard content={JSON.stringify({ kind: 'order', title: 'ሸሚዝ', url: '/orders/1', status: 'awaiting_payment' })} />
      <OrderUpdateBubble metadata={{ order_id: '12345678', status: 'shipped' }} isMe={false} />
      <MessageActions message={message} me="me" pinned={false} reducedMotion {...actions} />
    </>);
    expect(screen.getByText('ለሳራ ምላሽ')).toBeInTheDocument();
    expect(screen.getByText(am.orders.status.shipped)).toBeInTheDocument();
    expect(screen.getByText(`${am.messages.ctx.order} · ${am.orders.status.awaiting_payment}`)).toBeInTheDocument();
    expect(english()).toBeNull();
  });

  it('creates a group and edits quick replies', async () => {
    http.get.mockResolvedValue({ data: { replies: [] } });
    render(<><CreateGroupDialog type="group" onClose={noop} onCreated={noop} /><QuickReplies businessId="b" onPick={noop} /></>);
    fireEvent.click(await screen.findByRole('button', { name: am.messages.quickAdd }));
    expect(screen.getByLabelText('ፈጣን መልስ 1')).toBeInTheDocument();
    expect(english()).toBeNull();
  });

  it('says when someone was last here, in both languages', async () => {
    const cases = [0, 3 / 1440, 1.2 / 24, 5, 15, 65, 800].map((days) => ({ status: 'offline' as const, last_seen: ago(days) }));
    for (const data of cases) expect(formatLastSeen(data)).not.toMatch(/[A-Za-z]/);
    expect(inboxTime(ago(3))).not.toMatch(/[A-Za-z]/);
    await i18n.changeLanguage('en');
    expect(cases.map(formatLastSeen)).toEqual(['last seen just now', 'last seen 3 minutes ago', 'last seen 1 hour ago', expect.stringMatching(/^last seen \w+day at \d\d:\d\d$/), 'last seen 2 weeks ago', 'last seen 2 months ago', 'last seen 2 years ago']);
    expect(inboxTime(ago(3))).toMatch(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/);
  });
});
