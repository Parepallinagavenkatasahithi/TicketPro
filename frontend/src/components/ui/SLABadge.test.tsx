import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SLABadge } from './SLABadge';
import { parseUtcDate, formatTimeRemaining } from '../../lib/utils';

describe('SLABadge & UTC parsing', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('normalizes naive ISO datetime strings as UTC', () => {
    const parsed = parseUtcDate('2026-12-01T13:30:00');
    expect(parsed?.toISOString()).toBe('2026-12-01T13:30:00.000Z');
    const rem = formatTimeRemaining('2026-12-01T13:30:00');
    expect(rem.text).toBe('1h 30m remaining');
    expect(rem.isWarning).toBe(true);
    expect(rem.isBreached).toBe(false);
  });

  it('renders breached and missing SLA states accurately with aria-label', () => {
    const { rerender } = render(
      <SLABadge targetDate="2026-12-01T11:45:00" label="Resolution SLA" />,
    );
    expect(screen.getByLabelText('Resolution SLA: Breached 15m ago')).toBeInTheDocument();

    rerender(<SLABadge />);
    expect(screen.getByText('No SLA')).toBeInTheDocument();
  });
});
