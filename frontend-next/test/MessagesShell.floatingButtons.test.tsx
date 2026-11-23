import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';

const nav = vi.hoisted(() => ({ pathname: '/messages' }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));
vi.mock('@/lib/useMediaQuery', () => ({ useSplitMessages: () => true }));
vi.mock('@/components/messaging/Inbox', () => ({ default: () => <ul aria-label="Inbox" /> }));

import MessagesShell from '@/components/messaging/MessagesShell';

// Tablets: the floating assistant and guide buttons covered the chat's Send
// button. An open chat is marked, and the stylesheet hides them below 1024 px.
describe('MessagesShell floating buttons', () => {
  it('marks the chat area only while a chat is open', () => {
    nav.pathname = '/messages';
    const { container, rerender } = render(<MessagesShell><p>Pick a chat</p></MessagesShell>);
    expect(container.querySelector('[data-chat-open]')).toBeNull();
    nav.pathname = '/messages/0f6b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d';
    rerender(<MessagesShell><p>Chat</p></MessagesShell>);
    expect(container.querySelector('[data-chat-open]')).not.toBeNull();
  });

  it('hides the floating buttons over an open chat below 1024 px', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../app/globals.css'), 'utf8');
    expect(css).toMatch(/@media \(max-width: 1023px\) \{\s*body:has\(\[data-chat-open\]\) \[data-floating-launcher\] \{ display: none; \}/);
  });
});
