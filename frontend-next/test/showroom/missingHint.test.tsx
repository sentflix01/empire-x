import { describe, expect, it, vi } from 'vitest';
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
import { render, screen } from '@testing-library/react';
import MissingHint, { missing } from '@/components/ui/MissingHint';

describe('MissingHint (300-type build run: a grey Send button says why)', () => {
  it('keeps only the failed checks, in order', () => {
    expect(missing([[true, 'your name'], [false, 'a phone number'], [true, 'an email address']])).toEqual(['your name', 'an email address']);
  });

  it('reads "To send, add …" and stays in the page empty when nothing is missing', () => {
    const { rerender } = render(<MissingHint items={['your name', 'a date']} />);
    expect(screen.getByTestId('form-missing')).toHaveTextContent('To send, add your name, a date.');
    expect(screen.getByTestId('form-missing')).toHaveAttribute('aria-live', 'polite');
    rerender(<MissingHint items={[]} />);
    expect(screen.getByTestId('form-missing')).toBeEmptyDOMElement();
  });
});
