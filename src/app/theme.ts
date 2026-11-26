import { createTheme } from '@mui/material/styles';

export function buildTheme(mode: 'light' | 'dark') {
  const light = mode === 'light';
  const theme = createTheme({
    palette: {
      mode,
      primary: { main: light ? '#1565c0' : '#64b5f6' },
      secondary: { main: '#6a1b9a' },
      success: { main: light ? '#2e7d32' : '#66bb6a' },
      error: { main: light ? '#c62828' : '#ef5350' },
      background: light ? { default: '#f4f6f9', paper: '#ffffff' } : { default: '#0f1419', paper: '#171d24' },
      divider: light ? 'rgba(15, 23, 42, 0.09)' : 'rgba(255, 255, 255, 0.09)',
    },
    shape: { borderRadius: 8 },
    typography: {
      fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif',
      h4: { fontWeight: 700 },
      h5: { fontWeight: 700 },
      h6: { fontWeight: 600 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
  });

  // Phones get bigger tap targets; mouse users keep the compact sizes.
  const touch = '@media (pointer: coarse)';
  const phone = theme.breakpoints.down('sm');

  return createTheme(theme, {
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          html: { WebkitTextSizeAdjust: '100%' },
          body: { WebkitTapHighlightColor: 'transparent' },
          'code, pre': { fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace' },
        },
      },
      MuiCard: {
        defaultProps: { variant: 'outlined' },
        styleOverrides: { root: { borderRadius: 12 } },
      },
      MuiPaper: { defaultProps: { elevation: 0 } },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 8 },
          sizeSmall: { [touch]: { minHeight: 36 } },
          sizeMedium: { [touch]: { minHeight: 42 } },
        },
      },
      MuiIconButton: { styleOverrides: { sizeSmall: { [touch]: { padding: 8 } } } },
      MuiToggleButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600, [touch]: { minHeight: 38 } } } },
      MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600, minHeight: 44 } } },
      MuiTabs: { styleOverrides: { root: { minHeight: 44 } } },
      MuiChip: { styleOverrides: { root: { fontWeight: 500 } } },
      MuiAlert: { styleOverrides: { root: { borderRadius: 10, alignItems: 'flex-start' }, message: { overflowWrap: 'anywhere' } } },
      MuiTableCell: {
        styleOverrides: {
          root: { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', borderColor: theme.palette.divider },
          head: {
            fontWeight: 700,
            fontSize: 12,
            textTransform: 'uppercase',
            letterSpacing: 0.4,
            color: theme.palette.text.secondary,
            backgroundColor: light ? '#f8fafc' : '#1c232b',
          },
        },
      },
      MuiTableRow: { styleOverrides: { root: { '&:last-child td': { borderBottom: 0 } } } },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 14,
            // On phones, dialogs use (almost) the whole screen instead of floating with wide margins.
            [phone]: {
              '&:not(.MuiDialog-paperFullScreen)': { margin: 12, width: 'calc(100% - 24px)', maxWidth: 'calc(100% - 24px)', maxHeight: 'calc(100% - 24px)' },
            },
            '&.MuiDialog-paperFullScreen': { borderRadius: 0, paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' },
          },
        },
      },
      MuiDialogTitle: { styleOverrides: { root: { fontWeight: 700, [phone]: { padding: '14px 16px' } } } },
      MuiDialogContent: { styleOverrides: { root: { [phone]: { padding: '8px 16px' } } } },
      MuiDialogActions: { styleOverrides: { root: { padding: '12px 16px' } } },
      MuiCardContent: { styleOverrides: { root: { [phone]: { padding: 14, '&:last-child': { paddingBottom: 14 } } } } },
      MuiTooltip: { defaultProps: { enterTouchDelay: 400 } },
    },
  });
}
