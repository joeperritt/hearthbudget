import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { showsAssistant } from '@/lib/floatingButtons';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({}), rpc: () => Promise.resolve({ data: null, error: null }) } }));
import { TransactionsView } from '@/components/keeper/TransactionsView';

afterEach(cleanup);

describe('Budget screens have no floating buttons', () => {
  it('the assistant button is hidden on Budget screens and kept on Home and More', () => {
    for (const tab of ['dashboard', 'variable', 'transactions', 'budget']) expect(showsAssistant(tab)).toBe(false);
    expect(showsAssistant('today')).toBe(false); // Today has no floating button either
    for (const tab of ['home', 'profile']) expect(showsAssistant(tab)).toBe(true);
  });
  it('Activity adds a transaction from its header, not from a floating button', () => {
    const onAdd = vi.fn();
    const { container } = render(<TransactionsView allTransactions={[]} categories={[]} fixedExpenses={[]} initialMonth="2026-12"
      onAddTransaction={onAdd} onDeleteTransaction={() => {}} onEditTransaction={() => {}} />);
    expect(container.querySelector('button.fixed')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add transaction' }));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });
});
