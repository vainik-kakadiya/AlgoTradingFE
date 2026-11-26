import { useState } from 'react';
import { Box, Button, MenuItem, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import { millis } from '../utils/format';
import { FilterBar, PageHeader, Pnl, QueryView, Section } from '../components/common/Layout';
import TradesTable from '../components/trades/TradesTable';
import { CONTROLS_BELOW, useFillHeight } from '../hooks/useFillHeight';

const PAGE_SIZE = 50;

const EXIT_REASONS = ['STOP_LOSS', 'TAKE_PROFIT', 'SESSION_END', 'TIME_EXIT', 'EXIT_RULE', 'SESSION_STOPPED', 'DAILY_LOSS_LIMIT', 'RISK_EXIT', 'END_OF_DATA'];

export default function TradesPage() {
  const strategies = useQuery({ queryKey: ['strategies'], queryFn: api.strategies });
  const [scope, setScope] = useState<'paper' | 'backtest'>('paper');
  const [f, setF] = useState({ strategy_id: '', run: '', start: '', end: '', instrument_type: '', exit_reason: '', symbol: '' });
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  const params = {
    scope,
    strategy_id: f.strategy_id || undefined,
    backtest_id: scope === 'backtest' && f.run ? f.run : undefined,
    session_id: scope === 'paper' && f.run ? f.run : undefined,
    start: f.start || undefined,
    end: f.end || undefined,
    instrument_type: f.instrument_type || undefined,
    exit_reason: f.exit_reason || undefined,
    symbol: f.symbol || undefined,
  };
  const trades = useQuery({ queryKey: ['trades', params], queryFn: () => api.trades(params), placeholderData: keepPreviousData });
  // The table scrolls inside itself (header pinned) instead of the page; leave room for pagination past 50 trades.
  const table = useFillHeight((trades.data?.length ?? 0) > PAGE_SIZE ? CONTROLS_BELOW : 0, [trades.isPending]);

  return (
    <>
      <PageHeader
        title="Trade History"
        subtitle="Closed round-trip trades with costs, slippage and exit reasons. Click a trade for its signal explanation and execution assumptions."
        actions={<Button startIcon={<DownloadIcon />} href={api.tradesCsvUrl(params)}>Export CSV</Button>}
      />
      <Section>
        <Box sx={{ mb: 2 }}>
          <FilterBar
            active={Object.values(f).filter(Boolean).length}
            leading={
              <ToggleButtonGroup size="small" exclusive value={scope} onChange={(_, v) => v && setScope(v)}>
                <ToggleButton value="paper">Paper trading</ToggleButton>
                <ToggleButton value="backtest">Backtests</ToggleButton>
              </ToggleButtonGroup>
            }
          >
          <TextField size="small" select label="Strategy" value={f.strategy_id} onChange={(e) => set('strategy_id', e.target.value)} sx={{ minWidth: 200 }}>
            <MenuItem value="">All</MenuItem>
            {(strategies.data ?? []).map((s) => <MenuItem key={s.id} value={String(s.id)}>{s.name}</MenuItem>)}
          </TextField>
          <TextField size="small" label={scope === 'paper' ? 'Session ID' : 'Backtest ID'} value={f.run} onChange={(e) => set('run', e.target.value.replace(/\D/g, ''))} sx={{ width: 120 }} />
          <TextField size="small" type="date" label="Exit from" InputLabelProps={{ shrink: true }} value={f.start} onChange={(e) => set('start', e.target.value)} />
          <TextField size="small" type="date" label="Exit to" InputLabelProps={{ shrink: true }} value={f.end} onChange={(e) => set('end', e.target.value)} />
          <TextField size="small" select label="Direction" value={f.instrument_type} onChange={(e) => set('instrument_type', e.target.value)} sx={{ minWidth: 120 }}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="CE">CALL</MenuItem>
            <MenuItem value="PE">PUT</MenuItem>
            <MenuItem value="FUT">Futures</MenuItem>
          </TextField>
          <TextField size="small" select label="Exit reason" value={f.exit_reason} onChange={(e) => set('exit_reason', e.target.value)} sx={{ minWidth: 160 }}>
            <MenuItem value="">All</MenuItem>
            {EXIT_REASONS.map((r) => <MenuItem key={r} value={r}>{r.replace(/_/g, ' ')}</MenuItem>)}
          </TextField>
          <TextField size="small" label="Contract" value={f.symbol} onChange={(e) => set('symbol', e.target.value)} />
          </FilterBar>
        </Box>
        <QueryView query={trades}>
          {(rows) => (
            <>
              <Typography variant="body2" sx={{ mb: 1 }}>
                {rows.length} trade(s) · net <Pnl value={rows.reduce((a, t) => a + t.net_pnl, 0)} bold />
              </Typography>
              {/* Newest first: latest exit at the top (ties: newest trade first). */}
              <Box ref={table.ref}>
                <TradesTable
                  trades={[...rows].sort((a, b) => millis(b.exit_ts) - millis(a.exit_ts) || b.id - a.id)}
                  showStrategy
                  maxHeight={table.height}
                  pageSize={PAGE_SIZE}
                />
              </Box>
            </>
          )}
        </QueryView>
      </Section>
    </>
  );
}
