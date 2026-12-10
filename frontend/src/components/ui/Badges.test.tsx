import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TicketStatusBadge } from './TicketStatusBadge';
import { PriorityBadge } from './PriorityBadge';

describe('TicketStatusBadge & PriorityBadge', () => {
  it('renders readable labels and handles null/blank status safely', () => {
    const { rerender } = render(<TicketStatusBadge status="in_progress" />);
    expect(screen.getByLabelText('Ticket status: In Progress')).toHaveTextContent('In Progress');

    rerender(<TicketStatusBadge status="WAITING_FOR_APPROVAL" />);
    expect(screen.getByLabelText('Ticket status: Waiting Approval')).toBeInTheDocument();

    rerender(<TicketStatusBadge status={null} />);
    expect(screen.getByLabelText('Ticket status: Unknown')).toHaveTextContent('Unknown');
  });

  it('renders normalized priority levels and handles missing values safely', () => {
    const { rerender } = render(<PriorityBadge priority="critical" />);
    expect(screen.getByLabelText('Priority: CRITICAL')).toHaveTextContent('CRITICAL');

    rerender(<PriorityBadge priority={undefined} showIcon={false} />);
    expect(screen.getByLabelText('Priority: UNKNOWN')).toHaveTextContent('UNKNOWN');
  });
});
