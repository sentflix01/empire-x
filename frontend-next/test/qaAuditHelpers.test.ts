import { describe, it, expect, beforeEach } from 'vitest';
import { showroomSlugPreview } from '@/lib/showroomSlug';
import { clearUserLocalData } from '@/lib/clearUserLocalData';

// QA audit 2026-11-22: D-05 (preview slug matches the server) and D-12
// (AI history is removed from this browser on logout).
describe('showroomSlugPreview', () => {
  it('matches the backend slugBase rules', () => {
    expect(showroomSlugPreview('Selam Café & Bakery')).toBe('selam-cafe-bakery');
    expect(showroomSlugPreview('ሰላም ካፌ')).toBe('site');
    expect(showroomSlugPreview('ቡና ቤት QA')).toBe('site-qa');
    expect(showroomSlugPreview('')).toBe('your-site');
  });
});

describe('clearUserLocalData', () => {
  beforeEach(() => localStorage.clear());
  it('removes AI history and message drafts for every account and keeps other keys', () => {
    localStorage.setItem('nodbusiness_ai_history:u1:real', '[]');
    localStorage.setItem('nodbusiness_ai_history:guest:demo', '[]');
    localStorage.setItem('nodbusiness:chat-draft:c1', 'secret');
    localStorage.setItem('theme', 'dark');
    localStorage.setItem('nodbusiness_builder_draft:u1:real', '{}');
    clearUserLocalData();
    expect(localStorage.getItem('nodbusiness_ai_history:u1:real')).toBeNull();
    expect(localStorage.getItem('nodbusiness_ai_history:guest:demo')).toBeNull();
    expect(localStorage.getItem('nodbusiness:chat-draft:c1')).toBeNull();
    expect(localStorage.getItem('theme')).toBe('dark');
    expect(localStorage.getItem('nodbusiness_builder_draft:u1:real')).toBe('{}');
  });
});
