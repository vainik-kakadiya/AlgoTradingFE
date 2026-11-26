import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, AlertTitle, Box, Button, Chip, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import ScienceIcon from '@mui/icons-material/Science';
import CurrencyRupeeIcon from '@mui/icons-material/CurrencyRupee';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import type { PaperSession, TradingMode } from '../types/api';
import { dateTime, duration } from '../utils/format';
import { FieldRow, PageHeader, Pnl, QueryView, Section } from '../components/common/Layout';
import DataTable from '../components/common/DataTable';
import { StatusChip } from '../components/common/StatusChips';
import ConfirmDialog from '../components/common/ConfirmDialog';
import AssumptionsForm from '../components/backtests/AssumptionsForm';
import VersionPicker from '../components/strategies/VersionPicker';
import { useAssumptionDefaults } from '../hooks/useDefaults';

/** "REAL MONEY" or "Paper" label for a session. */
export function ModeChip({ mode }: { mode: TradingMode | undefined }) {
  return mode === 'LIVE' ? (
    <Chip size="small" color="error" label="REAL MONEY" sx={{ fontWeight: 800, letterSpacing: 0.3 }} />
  ) : (
    <Chip size="small" variant="outlined" label="Paper" />
  );
}

export default function PaperTradingPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialVersion = params.get('version') ? Number(params.get('version')) : undefined;
  const sessions = useQuery({ queryKey: ['paper', 'sessions'], queryFn: () => api.paperSessions(), refetchInterval: 5000 });
  return (
    <>
      <PageHeader
        title="Trading"
        subtitle="Strategies run inside the backend on live (or replayed) market data. Paper sessions simulate every order; real-money sessions place real orders on your Zerodha account."
      />
      <NewSessionForm initialVersion={initialVersion} onCreated={(id) => navigate(`/paper/${id}`)} />
      <Section title="Sessions">
        <QueryView query={sessions}>
          {(rows) => (
            <DataTable
              rows={rows}
              rowKey={(s) => s.id}
              empty="No sessions yet"
              onRowClick={(s) => navigate(`/paper/${s.id}`)}
              columns={[
                { key: 'id', label: 'ID', render: (s) => `#${s.id}` },
                { key: 'name', label: 'Name', mobile: 'title', render: (s) => s.name },
                { key: 'mode', label: 'Mode', mobile: 'badge', render: (s: PaperSession) => <ModeChip mode={s.trading_mode} /> },
                { key: 'strategy', label: 'Strategy', render: (s) => `${s.strategy_name} v${s.version_number}` },
                { key: 'source', label: 'Data', render: (s) => s.data_source },
                { key: 'status', label: 'Status', render: (s) => <StatusChip status={s.status} tooltip={s.stop_reason ?? s.entries_blocked_reason} /> },
                { key: 'net', label: 'Net P&L', align: 'right', mobile: 'badge', render: (s) => <Pnl value={s.net_pnl} bold /> },
                { key: 'started', label: 'Started (IST)', render: (s) => dateTime(s.started_at) },
                { key: 'duration', label: 'Duration', render: (s) => duration(s.started_at, s.stopped_at) },
              ]}
            />
          )}
        </QueryView>
      </Section>
    </>
  );
}

function NewSessionForm({ initialVersion, onCreated }: { initialVersion?: number; onCreated: (id: number) => void }) {
  const kite = useQuery({ queryKey: ['kite'], queryFn: api.kiteStatus });
  const settings = useQuery({ queryKey: ['settings'], queryFn: api.settings });
  const datasets = useQuery({ queryKey: ['datasets'], queryFn: api.datasets });
  const { costs, execution, setCosts, setExecution } = useAssumptionDefaults();
  const [mode, setMode] = useState<TradingMode>('PAPER');
  const [versionId, setVersionId] = useState<number | ''>('');
  const [source, setSource] = useState<'KITE' | 'REPLAY'>('KITE');
  const [datasetId, setDatasetId] = useState<number | ''>('');
  const [name, setName] = useState(`Session ${new Date().toLocaleDateString('en-IN')}`);
  const [capital, setCapital] = useState(200000);
  const [confirming, setConfirming] = useState(false);
  const live = mode === 'LIVE';
  const dataSource = live ? 'KITE' : source;
  const maxLots = settings.data?.live?.max_lots ?? 1;
  const create = useMutation({
    mutationFn: () => api.createPaperSession({
      strategy_version_id: Number(versionId), name, initial_capital: capital, data_source: dataSource,
      dataset_id: dataSource === 'REPLAY' ? Number(datasetId) : undefined, costs: costs!, execution: execution!,
      trading_mode: mode, confirm_live: live,
    }),
    onSuccess: (s) => {
      setConfirming(false);
      onCreated(s.id);
    },
  });
  const blocked = versionId === '' || !costs || (dataSource === 'REPLAY' && datasetId === '') || create.isPending || (live && !kite.data?.authenticated);

  return (
    <Section title="Start a session">
      <Stack spacing={2}>
        <ToggleButtonGroup
          exclusive
          value={mode}
          onChange={(_, v) => v && setMode(v)}
          aria-label="Trading mode"
          sx={{
            alignSelf: { sm: 'flex-start' },
            '& .MuiToggleButton-root': { px: 2.5, gap: 1, flex: { xs: 1, sm: 'none' } },
            '& .Mui-selected[value="LIVE"]': { bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } },
          }}
        >
          <ToggleButton value="PAPER">
            <ScienceIcon fontSize="small" /> Paper (simulated)
          </ToggleButton>
          <ToggleButton value="LIVE">
            <CurrencyRupeeIcon fontSize="small" /> Real money
          </ToggleButton>
        </ToggleButtonGroup>

        {live && (
          <Alert severity="error" variant="outlined">
            <AlertTitle>Real orders on your Zerodha account</AlertTitle>
            Every signal places a real order: MIS (intraday), at most {maxLots} lot{maxLots === 1 ? '' : 's'} per order, as limit orders near the best price.
            A stop-loss order is placed at Zerodha as soon as an entry fills; the target and session-end square-off are handled by the app.
            Stopping the session exits all open positions.
          </Alert>
        )}

        <VersionPicker versionId={versionId} onChange={setVersionId} initialVersionId={initialVersion} enabledOnly />
        <FieldRow>
          {!live && (
            <ToggleButtonGroup size="small" exclusive value={source} onChange={(_, v) => v && setSource(v)}>
              <ToggleButton value="KITE">Live Kite data</ToggleButton>
              <ToggleButton value="REPLAY">Replay dataset</ToggleButton>
            </ToggleButtonGroup>
          )}
          {dataSource === 'REPLAY' && (
            <TextField className="field-full" size="small" select label="Dataset" value={datasetId} onChange={(e) => setDatasetId(Number(e.target.value))} sx={{ minWidth: 240 }}>
              {(datasets.data ?? []).map((d) => <MenuItem key={d.id} value={d.id}>#{d.id} {d.name}</MenuItem>)}
            </TextField>
          )}
          <TextField size="small" label="Session name" value={name} onChange={(e) => setName(e.target.value)} />
          <TextField
            size="small"
            type="number"
            label={live ? 'Capital for return % (₹)' : 'Initial capital (₹)'}
            value={capital}
            onChange={(e) => setCapital(Number(e.target.value))}
          />
        </FieldRow>
        {live && !kite.data?.authenticated && (
          <Alert severity="warning">Log in to Kite (Settings) before starting a real-money session, then start the Kite feed on the Market Data page.</Alert>
        )}
        {!live && source === 'KITE' && !kite.data?.authenticated && (
          <Alert severity="info">You can start the session now; it will wait (entries blocked as stale) until you log in to Kite and start the feed on the Market Data page.</Alert>
        )}
        {!live && source === 'REPLAY' && (
          <Typography variant="caption" color="text.secondary">
            Replay sessions only react to the replay feed (Market Data → Start replay) and never to live data. Contract selection uses the dataset's own contract list.
          </Typography>
        )}
        {costs && execution && (
          <Box>
            {live && (
              <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1 }}>
                For real-money sessions, fills come from Zerodha. These charges are only used to estimate net P&L; the slippage model is not used.
              </Typography>
            )}
            <AssumptionsForm costs={costs} execution={execution} onCosts={setCosts} onExecution={setExecution} />
          </Box>
        )}
        {create.isError && !confirming && <Alert severity="error">{(create.error as Error).message}</Alert>}
        <Box>
          <Button
            variant="contained"
            color={live ? 'error' : 'primary'}
            startIcon={live ? <CurrencyRupeeIcon /> : undefined}
            disabled={blocked}
            onClick={() => (live ? setConfirming(true) : create.mutate())}
            sx={{ width: { xs: '100%', sm: 'auto' } }}
          >
            {live ? 'Start real-money session' : 'Start paper session'}
          </Button>
        </Box>
      </Stack>

      <ConfirmDialog
        open={confirming}
        title="Start trading with real money?"
        confirmLabel="Yes, place real orders"
        danger
        busy={create.isPending}
        onConfirm={() => create.mutate()}
        onClose={() => setConfirming(false)}
      >
        <Typography gutterBottom>
          This session will place <strong>real orders on your Zerodha account</strong>
          {kite.data?.user_id ? <> ({kite.data.user_id})</> : null} whenever the strategy signals.
        </Typography>
        <Box component="ul" sx={{ pl: 2.5, my: 1, '& li': { mb: 0.5 } }}>
          <li>MIS intraday, at most {maxLots} lot{maxLots === 1 ? '' : 's'} per order, limit orders near the best price</li>
          <li>A stop-loss order is placed at Zerodha right after each entry fills</li>
          <li>The target and the session-end square-off are handled by this app</li>
          <li>Losses are real. Stopping the session exits all open positions</li>
        </Box>
        {create.isError && <Alert severity="error" sx={{ mt: 1 }}>{(create.error as Error).message}</Alert>}
      </ConfirmDialog>
    </Section>
  );
}
