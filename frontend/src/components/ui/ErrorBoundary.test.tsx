import React, { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorBoundary } from './ErrorBoundary';
import { ToastProvider, useToast } from '../../context/ToastContext';

const BrokenChild: React.FC<{ shouldThrow: boolean }> = ({ shouldThrow }) => {
  if (shouldThrow) {
    throw new Error('Simulated render crash');
  }
  return <div>Healthy Content</div>;
};

const ToastTester: React.FC = () => {
  const { showToast } = useToast();
  return (
    <button type="button" onClick={() => showToast('Saved changes successfully', 'success')}>
      Trigger Toast
    </button>
  );
};

describe('ErrorBoundary & ToastProvider', () => {
  it('catches rendering errors and recovers on Try Again', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();

    const Wrapper: React.FC = () => {
      const [broken, setBroken] = useState(true);
      return (
        <ErrorBoundary onReset={() => setBroken(false)}>
          <BrokenChild shouldThrow={broken} />
        </ErrorBoundary>
      );
    };

    render(<Wrapper />);
    expect(screen.getByRole('alert')).toHaveTextContent('Simulated render crash');

    await user.click(screen.getByRole('button', { name: /Try Again/i }));
    expect(screen.getByText('Healthy Content')).toBeInTheDocument();
    spy.mockRestore();
  });

  it('displays and dismisses toast notifications', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <ToastTester />
      </ToastProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Trigger Toast' }));
    expect(screen.getByRole('status')).toHaveTextContent('Saved changes successfully');

    await user.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
