/** QA audit D-19: the composer's photo button has a name and is keyboard-reachable. */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/lib/api/entities', () => ({ entities: { Post: { create: vi.fn() } } }));
vi.mock('@/lib/uploadFile', () => ({ uploadFile: vi.fn() }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
// eslint-disable-next-line @next/next/no-img-element -- test stand-in for next/image
vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} /> }));

import CreatePostForm from '@/components/feed/CreatePostForm';

describe('CreatePostForm photo button', () => {
  it('is named and focusable (not display:none)', () => {
    render(<CreatePostForm user={{ id: 'u1', full_name: 'Abebe' } as never} onPostCreated={vi.fn()} />);
    const input = screen.getByLabelText('Add a photo') as HTMLInputElement;
    expect(input.type).toBe('file');
    expect(input.className).not.toContain('hidden');
    input.focus();
    expect(document.activeElement).toBe(input);
  });
});
