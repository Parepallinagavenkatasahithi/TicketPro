import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataTable, Column } from './DataTable';

interface SampleRow {
  id: number;
  name: string;
  count: number;
}

const columns: Column<SampleRow>[] = [
  { key: 'name', header: 'Name' },
  { key: 'count', header: 'Count' },
];

const rows: SampleRow[] = [
  { id: 1, name: 'Beta', count: 2 },
  { id: 2, name: 'Alpha', count: 10 },
  { id: 3, name: 'Gamma', count: 5 },
];

describe('DataTable', () => {
  it('sets scope=col headers, aria-sort states, search filtering, and accessible pagination', async () => {
    const user = userEvent.setup();
    render(<DataTable columns={columns} data={rows} pageSize={2} />);

    const headers = screen.getAllByRole('columnheader');
    expect(headers[0]).toHaveAttribute('scope', 'col');
    expect(headers[0]).toHaveAttribute('aria-sort', 'none');

    await user.click(screen.getByRole('button', { name: 'Name' }));
    expect(headers[0]).toHaveAttribute('aria-sort', 'ascending');

    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByText('Gamma')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Search records...'), 'Alpha');
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.queryByText('Gamma')).not.toBeInTheDocument();
  });
});
