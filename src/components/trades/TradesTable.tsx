import { useState } from 'react';
import { Box, Chip, Dialog, DialogContent, DialogTitle, Stack, Tooltip, Typography } from '@mui/material';
import type { Trade } from '../../types/api';
import { dateOnly, dateTime, humanize, money, number } from '../../utils/format';
import DataTable, { type Column } from '../common/DataTable';
import { JsonBlock, Pnl } from '../common/Layout';

type SignalCondition = { rule?: string; left?: number; right?: number; result?: boolean };
type SignalExplanation = { range?: number; body?: number; conditions?: SignalCondition[] };

/**
 * Signal-candle measurement recorded with the trade (details.signal_explanation), for checking entries:
 * `range` = high − low, `abs_body` = |close − open|. Also returns the rule it was tested against.
 * Strategies without these rules (e.g. rule-based) have neither, giving null.
 */
function signalMetric(t: Trade, key: 'range' | 'abs_body'): { value: number | null; condition?: SignalCondition } {
  const exp = (t.details?.signal_explanation ?? null) as SignalExplanation | null;
  const condition = exp?.conditions?.find((c) => c.rule?.startsWith(`${key} `));
  const direct = key === 'range' ? exp?.range : typeof exp?.body === 'number' ? Math.abs(exp.body) : undefined;
  const value = typeof direct === 'number' ? direct : typeof condition?.left === 'number' ? condition.left : null;
  return { value, condition };
}

function SignalMetric({ trade, metric }: { trade: Trade; metric: 'range' | 'abs_body' }) {
  const { value, condition } = signalMetric(trade, metric);
  if (value === null) return <>—</>;
  const failed = condition?.result === false;
  const text = (
    <Box component="span" sx={{ color: failed ? 'error.main' : undefined, fontWeight: failed ? 700 : undefined }}>
      {number(value)}
    </Box>
  );
  return condition?.rule ? <Tooltip title={`${condition.rule} · ${failed ? 'failed' : 'passed'}`}>{text}</Tooltip> : text;
}

function contractLabel(t: Trade) {
  if (t.instrument_type === 'CE' || t.instrument_type === 'PE') return `${number(t.strike, 0)} ${t.instrument_type === 'CE' ? 'CALL' : 'PUT'}`;
  return t.instrument_type;
}

export default function TradesTable({ trades, showStrategy, maxHeight, pageSize = 50 }: { trades: Trade[]; showStrategy?: boolean; maxHeight?: number; pageSize?: number }) {
  const [selected, setSelected] = useState<Trade | null>(null);
  const columns: Column<Trade>[] = [
    { key: 'id', label: 'ID', mobile: 'hide', render: (t) => `#${t.id}` },
    ...(showStrategy
      ? [
          { key: 'strategy', label: 'Strategy', render: (t: Trade) => `${t.strategy_name ?? '—'} v${t.version_number ?? '?'}` },
          { key: 'source', label: 'Source', render: (t: Trade) => (t.paper_session_id ? `${t.trading_mode === 'LIVE' ? 'Live' : 'Paper'} #${t.paper_session_id}` : `Backtest #${t.backtest_run_id}`) },
        ]
      : []),
    { key: 'symbol', label: 'Contract', mobile: 'title', render: (t) => <Tooltip title={t.instrument_key}><span>{t.tradingsymbol}</span></Tooltip> },
    { key: 'type', label: 'Strike / type', render: contractLabel },
    { key: 'expiry', label: 'Expiry', mobile: 'hide', render: (t) => dateOnly(t.expiry) },
    { key: 'direction', label: 'Dir', render: (t) => t.direction },
    { key: 'range', label: 'Range', align: 'right', render: (t) => <SignalMetric trade={t} metric="range" /> },
    { key: 'abs_body', label: '|Body|', align: 'right', render: (t) => <SignalMetric trade={t} metric="abs_body" /> },
    { key: 'entry_ts', label: 'Entry (IST)', render: (t) => dateTime(t.entry_ts) },
    { key: 'entry_price', label: 'Entry', align: 'right', render: (t) => number(t.entry_price) },
    { key: 'exit_ts', label: 'Exit (IST)', render: (t) => dateTime(t.exit_ts) },
    { key: 'exit_price', label: 'Exit', align: 'right', render: (t) => number(t.exit_price) },
    { key: 'qty', label: 'Qty', align: 'right', render: (t) => `${t.quantity} (${number(t.lots, 0)}×${t.lot_size})` },
    { key: 'gross', label: 'Gross', align: 'right', render: (t) => <Pnl value={t.gross_pnl} /> },
    { key: 'costs', label: 'Costs', align: 'right', render: (t) => money(t.entry_charges + t.exit_charges) },
    { key: 'slip', label: 'Slippage', align: 'right', render: (t) => money(t.slippage_cost) },
    { key: 'net', label: 'Net', align: 'right', mobile: 'badge', render: (t) => <Pnl value={t.net_pnl} bold /> },
    {
      key: 'reason',
      label: 'Exit reason',
      mobile: 'full',
      render: (t) => (
        <Stack direction="row" spacing={0.5} alignItems="center">
          <span>{humanize(t.exit_reason)}</span>
          {t.flags?.includes('AMBIGUOUS_INTRABAR') && <Chip size="small" color="warning" label="ambiguous" />}
          {t.flags?.includes('FORCED_AT_LAST_KNOWN_PRICE') && <Chip size="small" color="warning" label="last price" />}
        </Stack>
      ),
    },
  ];
  return (
    <>
      <DataTable rows={trades} columns={columns} rowKey={(t) => `${t.scope ?? ''}${t.id}`} empty="No closed trades" maxHeight={maxHeight} pageSize={pageSize} onRowClick={setSelected} />
      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} maxWidth="md" fullWidth>
        <DialogTitle>Trade #{selected?.id} · {selected?.tradingsymbol}</DialogTitle>
        <DialogContent>
          {selected && (
            <Box>
              <Typography variant="body2" sx={{ mb: 1 }}>
                Entry reference {number(selected.entry_ref_price)} → fill {number(selected.entry_price)}; exit reference {number(selected.exit_ref_price)} → fill{' '}
                {number(selected.exit_price)}. Gross P&L uses reference prices; slippage is the gap between reference and fill prices.
              </Typography>
              <Typography variant="subtitle2">Execution flags</Typography>
              <Typography variant="body2" sx={{ mb: 1 }}>{selected.flags?.join(', ') || 'none'}</Typography>
              <Typography variant="subtitle2">Signal, contract selection and assumptions</Typography>
              <JsonBlock value={selected.details} />
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
