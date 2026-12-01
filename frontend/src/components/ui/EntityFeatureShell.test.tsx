import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EntityFeatureShell, EntityRecordItem } from './EntityFeatureShell';

const sampleRecords: EntityRecordItem[] = [
  {
    id: 1,
    code: 'AST-001',
    title: 'Primary Database Cluster',
    category: 'INFRASTRUCTURE',
    status: 'ACTIVE',
    priority: 'HIGH',
    owner: 'Alex Rivera',
  },
  {
    id: 2,
    code: 'LIC-002',
    title: 'Monitoring Suite Seats',
    category: 'SOFTWARE',
    status: 'PENDING',
    priority: 'MEDIUM',
    owner: 'Rachel Chen',
  },
];

describe('EntityFeatureShell', () => {
  it('filters records by search query and category and fires row callback', () => {
    const onSelect = vi.fn();
    render(
      <EntityFeatureShell
        title="CMDB Operations"
        subtitle="Unified ITIL inventory view"
        records={sampleRecords}
        onSelectRecord={onSelect}
      />
    );

    expect(screen.getByText('Primary Database Cluster')).toBeInTheDocument();
    expect(screen.getByText('Monitoring Suite Seats')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Category filter'), { target: { value: 'SOFTWARE' } });
    expect(screen.queryByText('Primary Database Cluster')).not.toBeInTheDocument();
    expect(screen.getByText('Monitoring Suite Seats')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Monitoring Suite Seats'));
    expect(onSelect).toHaveBeenCalledWith(sampleRecords[1]);
  });
});
