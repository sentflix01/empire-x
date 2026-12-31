/**
 * The compact distance control in the Business feed's "Near you" button
 * (owner chose option E, 30 Dec 2026): − distance +, and a popup with the
 * slider and "Anywhere" behind the distance.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import DistanceStepper from '@/components/ui/DistanceStepper';

const label = () => screen.getByTestId('distance-label').textContent;
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const settle = () => act(() => { vi.advanceTimersByTime(400); });

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('DistanceStepper', () => {
  it('steps with + and reports once the viewer stops', () => {
    const onChange = vi.fn();
    render(<DistanceStepper value={10} onChange={onChange} />);
    press('Farther');
    press('Farther');
    expect(label()).toBe('Within 20 km');
    expect(onChange).not.toHaveBeenCalled();
    settle();
    expect(onChange.mock.calls).toEqual([[20]]);
  });

  it('goes from 100 km to Anywhere with +, and back to 10 km with −', () => {
    const onChange = vi.fn();
    render(<DistanceStepper value={100} onChange={onChange} />);
    press('Farther');
    expect(label()).toBe('Anywhere');
    settle();
    expect(onChange).toHaveBeenLastCalledWith(null);
    press('Farther'); // nothing past Anywhere
    expect(label()).toBe('Anywhere');
    expect(screen.getByRole('button', { name: 'Farther' }).getAttribute('aria-disabled')).toBe('true');
    press('Closer');
    settle();
    expect(onChange).toHaveBeenLastCalledWith(10);
  });

  it('stops at 1 km', () => {
    const onChange = vi.fn();
    render(<DistanceStepper value={1} onChange={onChange} />);
    press('Closer');
    settle();
    expect(label()).toBe('Within 1 km');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('opens the slider and Anywhere from the distance', () => {
    const onChange = vi.fn();
    render(<DistanceStepper value={null} onChange={onChange} />);
    expect(screen.queryByRole('slider')).toBeNull();
    press('How far to look: Anywhere');
    // The slider works straight from Anywhere.
    fireEvent.change(screen.getByRole('slider', { name: 'How far to look' }), { target: { value: '37' } });
    settle();
    expect(onChange).toHaveBeenLastCalledWith(37);
    fireEvent.click(screen.getByLabelText('Anywhere (no distance limit)'));
    expect(onChange).toHaveBeenLastCalledWith(null); // at once
  });
});
