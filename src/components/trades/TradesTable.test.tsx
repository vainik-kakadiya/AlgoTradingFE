import { screen, within } from '@testing-library/react';
import type { Trade } from '../../types/api';
import { renderPage } from '../../test/utils';
import TradesTable from './TradesTable';

function trade(id: number, details: Trade['details']): Trade {
  return {
    id, tradingsymbol: `SYM${id}`, instrument_key: `NFO:SYM${id}`, instrument_type: 'PE', strike: 24000, expiry: '2025-01-14',
    direction: 'LONG', entry_ts: '2025-01-08T05:45:00Z', exit_ts: '2025-01-08T07:19:00Z', entry_price: 100, exit_price: 90,
    entry_ref_price: 100, exit_ref_price: 90, quantity: 65, lots: 1, lot_size: 65, gross_pnl: -650, entry_charges: 20,
    exit_charges: 20, slippage_cost: 0, net_pnl: -690, exit_reason: 'STOP_LOSS', flags: [], details,
  } as unknown as Trade;
}

describe('TradesTable signal-candle columns', () => {
  it('shows range and |body| from the signal explanation, flagging a failed rule', () => {
    renderPage(
      <TradesTable
        trades={[
          trade(1, {
            signal_explanation: {
              range: 175.69, body: -166.69,
              conditions: [
                { rule: 'range > 100', left: 175.69, right: 100, result: true },
                { rule: 'abs_body > 80', left: 166.69, right: 80, result: true },
              ],
            },
          }),
          trade(2, { signal_explanation: { conditions: [{ rule: 'range > 100', left: 95.5, right: 100, result: false }] } }),
          trade(3, { signal_explanation: { conditions: [{ rule: 'ema_fast > ema_slow', left: 1, right: 0, result: true }] } }),
        ]}
      />,
    );
    expect(screen.getByRole('columnheader', { name: 'Range' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: '|Body|' })).toBeInTheDocument();

    const [, row1, row2, row3] = screen.getAllByRole('row');
    expect(within(row1).getByText('175.69')).toBeInTheDocument();
    expect(within(row1).getByText('166.69')).toBeInTheDocument(); // absolute value of the bearish body
    expect(within(row2).getByText('95.5')).toHaveStyle({ fontWeight: '700' }); // failed rule is highlighted
    expect(within(row3).getAllByText('—').length).toBeGreaterThanOrEqual(2); // no candle rules → dashes
  });
});
