import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import AssistantMarkdown, { isSafeAppHref, parseBlocks } from '@/components/ai/AssistantMarkdown';

describe('AssistantMarkdown', () => {
  it('renders headings, lists, bold and app links', () => {
    render(<AssistantMarkdown text={'### Sales\nYou sold **3** orders.\n\n- [Red onions](/products/abc) — 95 ETB\n- Tea\n\n1. Open Orders\n2. Pick one'} />);
    expect(screen.getByText('Sales')).toBeTruthy();
    expect(screen.getByText('3').tagName).toBe('STRONG');
    const link = screen.getByRole('link', { name: 'Red onions' });
    expect(link.getAttribute('href')).toBe('/products/abc');
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
  });

  it('never links outside the app and never renders HTML', () => {
    const { container } = render(<AssistantMarkdown text={'[click](https://evil.example) [x](//evil.example) <img src=x onerror=alert(1)>'} />);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('classifies safe hrefs', () => {
    expect(isSafeAppHref('/orders')).toBe(true);
    expect(isSafeAppHref('/profile/1?view=business')).toBe(true);
    expect(isSafeAppHref('//evil.example')).toBe(false);
    expect(isSafeAppHref('javascript:alert(1)')).toBe(false);
    expect(isSafeAppHref('https://x.y')).toBe(false);
  });

  it('keeps separate list types apart', () => {
    expect(parseBlocks('- a\n- b\n1. c').map((b) => b.kind === 'list' && b.ordered)).toEqual([false, true]);
  });
});
