import { useState, type ReactNode } from 'react';
import { Box, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, Typography } from '@mui/material';
import { EmptyState, useNarrow } from './Layout';

export interface Column<T> {
  key: string;
  label: ReactNode;
  render?: (row: T) => ReactNode;
  align?: 'left' | 'right' | 'center';
  width?: number | string;
  /**
   * Placement in the card layout used on phones and tablets:
   * - `title`: card heading (default: the first ordinary column);
   * - `badge`: top-right corner (status chips, P&L);
   * - `full`: full-width field (long text);
   * - `hide`: not shown on small screens.
   * Other columns appear as labelled fields in two columns; columns with an empty label (row actions)
   * go in a footer.
   */
  mobile?: 'title' | 'badge' | 'full' | 'hide';
}

interface Props<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  empty?: string;
  emptyHint?: ReactNode;
  /** Desktop table height limit (px or any CSS length); the table then scrolls with a pinned header. */
  maxHeight?: number | string;
  pageSize?: number;
  onRowClick?: (row: T) => void;
  /** Small-screen layout. Default: cards when there are more than three columns, otherwise the table. */
  mobileLayout?: 'cards' | 'table';
}

/** Cards per page on small screens when the caller set no page size. */
const CARD_PAGE_SIZE = 20;

function cell<T>(c: Column<T>, row: T): ReactNode {
  return c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? '—');
}

export default function DataTable<T>({ rows, columns, rowKey, empty = 'No data', emptyHint, maxHeight, pageSize, onRowClick, mobileLayout }: Props<T>) {
  const narrow = useNarrow();
  const [page, setPage] = useState(0);
  if (!rows.length) return <EmptyState title={empty}>{emptyHint}</EmptyState>;

  const cards = narrow && (mobileLayout ?? (columns.length > 3 ? 'cards' : 'table')) === 'cards';
  const size = pageSize ?? (cards ? CARD_PAGE_SIZE : undefined);
  const lastPage = size ? Math.max(0, Math.ceil(rows.length / size) - 1) : 0;
  const current = Math.min(page, lastPage); // the list may have shrunk since the page was chosen
  const visible = size ? rows.slice(current * size, current * size + size) : rows;

  return (
    <>
      {cards ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1 }}>
          {visible.map((row) => (
            <RowCard key={rowKey(row)} row={row} columns={columns} onClick={onRowClick} />
          ))}
        </Box>
      ) : (
        <TableContainer sx={{ maxHeight, overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <Table size="small" stickyHeader={Boolean(maxHeight)}>
            <TableHead>
              <TableRow>
                {columns.map((c) => (
                  <TableCell key={c.key} align={c.align} sx={{ width: c.width }}>
                    {c.label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map((row) => (
                <TableRow key={rowKey(row)} hover onClick={onRowClick ? () => onRowClick(row) : undefined} sx={onRowClick ? { cursor: 'pointer' } : undefined}>
                  {columns.map((c) => (
                    <TableCell key={c.key} align={c.align}>
                      {cell(c, row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {size && rows.length > size && (
        <TablePagination component="div" count={rows.length} page={current} rowsPerPage={size} rowsPerPageOptions={[size]} onPageChange={(_, p) => setPage(p)} />
      )}
    </>
  );
}

function RowCard<T>({ row, columns, onClick }: { row: T; columns: Column<T>[]; onClick?: (row: T) => void }) {
  const isAction = (c: Column<T>) => !c.mobile && c.label === '';
  const title = columns.find((c) => c.mobile === 'title') ?? columns.find((c) => !c.mobile && !isAction(c));
  const badges = columns.filter((c) => c.mobile === 'badge');
  const fields = columns.filter((c) => c !== title && !c.mobile && !isAction(c));
  const full = columns.filter((c) => c !== title && c.mobile === 'full');
  const actions = columns.filter(isAction);
  const clickable = Boolean(onClick);

  return (
    <Box
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={clickable ? () => onClick!(row) : undefined}
      onKeyDown={
        clickable
          ? (e) => {
              if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onClick!(row);
              }
            }
          : undefined
      }
      sx={{
        p: 1.5,
        minWidth: 0,
        border: 1,
        borderColor: 'divider',
        borderRadius: 2.5,
        bgcolor: 'background.paper',
        ...(clickable && {
          cursor: 'pointer',
          transition: 'background-color .15s, border-color .15s',
          '&:hover': { borderColor: 'primary.main' },
          '&:active': { bgcolor: 'action.hover' },
          '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: 1 },
        }),
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
        {title && (
          <Typography variant="body2" fontWeight={700} component="div" sx={{ minWidth: 0, overflowWrap: 'anywhere', pt: 0.25 }}>
            {cell(title, row)}
          </Typography>
        )}
        {badges.length > 0 && (
          <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums', fontSize: 14 }}>
            {badges.map((c) => (
              <Box key={c.key}>{cell(c, row)}</Box>
            ))}
          </Stack>
        )}
      </Stack>
      {fields.length > 0 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 2, rowGap: 1, mt: 1.25 }}>
          {fields.map((c) => (
            <Field key={c.key} label={c.label}>
              {cell(c, row)}
            </Field>
          ))}
        </Box>
      )}
      {full.map((c) => (
        <Box key={c.key} sx={{ mt: 1.25 }}>
          <Field label={c.label}>{cell(c, row)}</Field>
        </Box>
      ))}
      {actions.length > 0 && (
        // Row actions must not also trigger the card's own click.
        <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 1, mx: -0.5, mb: -0.5 }} onClick={(e) => e.stopPropagation()}>
          {actions.map((c) => (
            <Box key={c.key}>{cell(c, row)}</Box>
          ))}
        </Stack>
      )}
    </Box>
  );
}

function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" component="div" noWrap sx={{ lineHeight: 1.5 }}>
        {label}
      </Typography>
      <Typography variant="body2" component="div" sx={{ fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere', '& p': { maxWidth: 'none !important' } }}>
        {children}
      </Typography>
    </Box>
  );
}
