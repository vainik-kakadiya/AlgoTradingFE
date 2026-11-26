import { useState, type ReactNode } from 'react';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Collapse,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
  type SxProps,
  type Theme,
} from '@mui/material';
import InboxIcon from '@mui/icons-material/Inbox';
import FilterListIcon from '@mui/icons-material/FilterList';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type { UseQueryResult } from '@tanstack/react-query';
import { pnlColor, signedMoney } from '../../utils/format';

/** True below the `md` breakpoint (phones and portrait tablets): tables become cards, filters fold away. */
export function useNarrow(): boolean {
  const theme = useTheme();
  return useMediaQuery(theme.breakpoints.down('md'));
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      justifyContent="space-between"
      alignItems={{ sm: 'flex-start' }}
      spacing={1.5}
      sx={{ mb: { xs: 2, md: 3 } }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h5" component="h1" sx={{ fontSize: { xs: '1.35rem', md: '1.6rem' }, letterSpacing: -0.3, overflowWrap: 'anywhere' }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 860 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && (
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center" sx={{ flexShrink: 0 }}>
          {actions}
        </Stack>
      )}
    </Stack>
  );
}

export function Section({ title, actions, children, dense }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; dense?: boolean }) {
  return (
    <Card sx={{ mb: 2 }}>
      <CardContent sx={dense ? { p: 1.5, '&:last-child': { pb: 1.5 } } : undefined}>
        {(title || actions) && (
          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap spacing={1} sx={{ mb: 1.5 }}>
            {typeof title === 'string' ? <Typography variant="subtitle1" fontWeight={700}>{title}</Typography> : title}
            {actions && (
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
                {actions}
              </Stack>
            )}
          </Stack>
        )}
        {children}
      </CardContent>
    </Card>
  );
}

export function StatCard({ label, value, sub, color, tooltip }: { label: string; value: ReactNode; sub?: ReactNode; color?: string; tooltip?: string }) {
  const body = (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ p: { xs: 1.25, sm: 1.5 }, '&:last-child': { pb: { xs: 1.25, sm: 1.5 } } }}>
        <Typography variant="caption" color="text.secondary" component="div" sx={{ textTransform: 'uppercase', letterSpacing: 0.4, fontWeight: 600, lineHeight: 1.4 }}>
          {label}
        </Typography>
        <Typography
          variant="h6"
          component="div"
          sx={{ color, fontVariantNumeric: 'tabular-nums', lineHeight: 1.3, fontWeight: 700, fontSize: { xs: '1.05rem', sm: '1.2rem' }, overflowWrap: 'anywhere' }}
        >
          {value}
        </Typography>
        {sub && (
          <Typography variant="caption" color="text.secondary" component="div" sx={{ overflowWrap: 'anywhere' }}>
            {sub}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
  return tooltip ? <Tooltip title={tooltip}>{body}</Tooltip> : body;
}

export function StatGrid({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(auto-fill, minmax(170px, 1fr))' },
        gap: { xs: 1, sm: 1.5 },
        mb: 2,
      }}
    >
      {children}
    </Box>
  );
}

/**
 * A row of form fields. On desktop it wraps like a toolbar (fields keep their own widths); on phones it
 * becomes a two-column grid. Give a field `className="field-full"` to make it span the whole row on
 * phones; toggle groups and buttons do so automatically.
 */
export function FieldRow({ children, sx }: { children: ReactNode; sx?: SxProps<Theme> }) {
  return (
    <Box
      sx={[
        (theme) => ({
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1.5,
          [theme.breakpoints.down('md')]: {
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            alignItems: 'start',
            '& > *': { minWidth: '0 !important', width: 'auto !important' },
            '& > .field-full, & > .MuiToggleButtonGroup-root, & > .MuiButton-root': { gridColumn: '1 / -1' },
            '& > .MuiToggleButtonGroup-root > .MuiToggleButton-root': { flex: 1 },
          },
          [theme.breakpoints.down('sm')]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Box>
  );
}

/**
 * Filters for a list. Desktop: one wrapping row. Phones: `leading` (e.g. a scope toggle) stays visible and
 * the rest folds behind a "Filters" button showing how many are set.
 */
export function FilterBar({ leading, children, active = 0 }: { leading?: ReactNode; children: ReactNode; active?: number }) {
  const narrow = useNarrow();
  const [open, setOpen] = useState(false);
  if (!narrow) {
    return (
      <FieldRow>
        {leading}
        {children}
      </FieldRow>
    );
  }
  return (
    <Stack spacing={1.5}>
      {leading && <FieldRow>{leading}</FieldRow>}
      <Button
        variant="outlined"
        color="inherit"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        startIcon={<FilterListIcon />}
        endIcon={<ExpandMoreIcon sx={{ transition: 'transform .2s', transform: open ? 'rotate(180deg)' : 'none' }} />}
        sx={{ justifyContent: 'flex-start', borderColor: 'divider', '& .MuiButton-endIcon': { ml: 'auto' } }}
      >
        Filters{active ? ` · ${active} active` : ''}
      </Button>
      <Collapse in={open}>
        <FieldRow>{children}</FieldRow>
      </Collapse>
    </Stack>
  );
}

export function Pnl({ value, bold }: { value: number | null | undefined; bold?: boolean }) {
  return (
    <Box component="span" sx={{ color: pnlColor(value), fontWeight: bold ? 600 : undefined, fontVariantNumeric: 'tabular-nums' }}>
      {signedMoney(value)}
    </Box>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <Stack direction="row" spacing={1} alignItems="center" sx={{ p: 2 }}>
      <CircularProgress size={18} />
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
    </Stack>
  );
}

export function ErrorAlert({ error, title = 'Could not load data' }: { error: unknown; title?: string }) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <Alert severity="error" sx={{ mb: 2 }}>
      <AlertTitle>{title}</AlertTitle>
      {message}
    </Alert>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Stack alignItems="center" spacing={1} sx={{ py: 4, px: 2, color: 'text.secondary', textAlign: 'center' }}>
      <Box sx={{ width: 44, height: 44, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'action.hover' }}>
        <InboxIcon fontSize="small" />
      </Box>
      <Typography variant="subtitle2">{title}</Typography>
      {children && <Typography variant="body2">{children}</Typography>}
    </Stack>
  );
}

/** Renders loading / error states for a query and the children once data is available. */
export function QueryView<T>({ query, children, loadingLabel }: { query: UseQueryResult<T>; children: (data: T) => ReactNode; loadingLabel?: string }) {
  if (query.isPending) return <Loading label={loadingLabel} />;
  if (query.isError) return <ErrorAlert error={query.error} />;
  return <>{children(query.data as T)}</>;
}

export function JsonBlock({ value, maxHeight = 360 }: { value: unknown; maxHeight?: number }) {
  return (
    <Box
      component="pre"
      sx={{ m: 0, p: 1.5, bgcolor: 'action.hover', borderRadius: 1.5, overflow: 'auto', maxHeight, fontSize: 12, fontFamily: 'ui-monospace, Consolas, monospace' }}
    >
      {JSON.stringify(value, null, 2)}
    </Box>
  );
}

export function SimulatedNotice() {
  return (
    <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
      All orders, fills and P&L on this page are <strong>simulated</strong>. Nothing is sent to Zerodha.
    </Alert>
  );
}
