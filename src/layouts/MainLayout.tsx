import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Alert,
  AppBar,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Paper,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
  alpha,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import DashboardIcon from '@mui/icons-material/SpaceDashboard';
import RuleIcon from '@mui/icons-material/Rule';
import ListAltIcon from '@mui/icons-material/ListAlt';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import HistoryIcon from '@mui/icons-material/History';
import PlayCircleIcon from '@mui/icons-material/PlayCircle';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import InsightsIcon from '@mui/icons-material/Insights';
import TerminalIcon from '@mui/icons-material/Terminal';
import SettingsIcon from '@mui/icons-material/Settings';
import ShieldIcon from '@mui/icons-material/Shield';
import LogoutIcon from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import InstallMobileIcon from '@mui/icons-material/InstallMobile';
import IosShareIcon from '@mui/icons-material/IosShare';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import { useQuery } from '@tanstack/react-query';
import { useLiveStore } from '../store/liveStore';
import { api } from '../services/api';
import { useAuth, useLogout } from '../hooks/useAuth';
import { FeedChip } from '../components/common/StatusChips';
import { isIos, isStandalone, useInstallPrompt, useOnline } from '../services/pwa';

type NavItem = { to: string; label: string; short?: string; icon: ReactNode };

const NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', short: 'Home', icon: <DashboardIcon /> },
  { to: '/strategies', label: 'Strategies', icon: <RuleIcon /> },
  { to: '/instruments', label: 'Instruments', icon: <ListAltIcon /> },
  { to: '/market-data', label: 'Market Data', icon: <ShowChartIcon /> },
  { to: '/backtests', label: 'Backtesting', short: 'Backtests', icon: <HistoryIcon /> },
  { to: '/paper', label: 'Trading', short: 'Trading', icon: <PlayCircleIcon /> },
  { to: '/trades', label: 'Trade History', short: 'Trades', icon: <ReceiptLongIcon /> },
  { to: '/analytics', label: 'Analytics', icon: <InsightsIcon /> },
  { to: '/logs', label: 'System Logs', icon: <TerminalIcon /> },
  { to: '/settings', label: 'Settings', icon: <SettingsIcon /> },
];

/** The phone tab bar shows these; everything else is under "More". */
const TABS = ['/', '/paper', '/backtests', '/trades'];

const WIDTH = 248;
const TOP_BAR = 52;
const TAB_BAR = 60;

const isActive = (to: string, path: string) => (to === '/' ? path === '/' : path === to || path.startsWith(`${to}/`));

function Logo({ size = 32 }: { size?: number }) {
  return (
    <Box
      sx={{
        width: size,
        height: size,
        borderRadius: 2,
        flexShrink: 0,
        display: 'grid',
        placeItems: 'center',
        bgcolor: 'primary.main',
        color: 'primary.contrastText',
        '& svg': { fontSize: size * 0.6 },
      }}
    >
      <ShowChartIcon />
    </Box>
  );
}

function StatusRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
      <Typography variant="caption" color="text.secondary" noWrap sx={{ flexShrink: 0 }}>
        {label}
      </Typography>
      <Box sx={{ minWidth: 0, display: 'flex', '& .MuiChip-root': { maxWidth: '100%' } }}>{children}</Box>
    </Stack>
  );
}

function wsLabel(ws: string) {
  return ws === 'open' ? 'Live' : ws === 'connecting' ? 'Connecting…' : 'Offline';
}

function wsColor(ws: string) {
  return ws === 'open' ? ('success' as const) : ws === 'connecting' ? ('default' as const) : ('error' as const);
}

/** Number of running real-money sessions (shared with the Trading page's session list query). */
function useLiveSessionCount(): number {
  const sessions = useQuery({ queryKey: ['paper', 'sessions'], queryFn: () => api.paperSessions(), refetchInterval: 15000 });
  return (sessions.data ?? []).filter((s) => s.trading_mode === 'LIVE' && ['RUNNING', 'ENTRIES_STOPPED', 'STOPPING'].includes(s.status)).length;
}

/** Pinned to the bottom of the menu: trading mode, market feed and live-update connection. */
function SidebarStatus() {
  const theme = useTheme();
  const ws = useLiveStore((s) => s.ws);
  const feed = useLiveStore((s) => s.feed);
  const live = useLiveSessionCount();
  return (
    <Box sx={{ p: 1.5 }}>
      <InstallPrompt />
      <Box sx={{ p: 1.5, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: alpha(theme.palette.text.primary, 0.02) }}>
        <Tooltip
          title={live ? 'Real-money sessions are placing real orders on your Zerodha account.' : 'No real-money session is running: every order is simulated.'}
          placement="right"
        >
          <Stack
            component={NavLink}
            to="/paper"
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{
              mb: 1.25,
              px: 1,
              py: 0.75,
              borderRadius: 1.5,
              textDecoration: 'none',
              color: live ? 'error.contrastText' : 'secondary.contrastText',
              bgcolor: live ? 'error.main' : 'secondary.main',
            }}
          >
            <ShieldIcon sx={{ fontSize: 18 }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="caption" fontWeight={800} sx={{ letterSpacing: 0.6, display: 'block', lineHeight: 1.3 }}>
                {live ? `REAL MONEY · ${live} LIVE` : 'PAPER MODE'}
              </Typography>
              <Typography variant="caption" sx={{ display: 'block', lineHeight: 1.3, opacity: 0.85, fontSize: 11 }}>
                {live ? 'Real orders on Zerodha' : 'Simulated · no real orders running'}
              </Typography>
            </Box>
          </Stack>
        </Tooltip>
        <Stack spacing={1}>
          <StatusRow label="Market feed">
            <FeedChip feed={feed} />
          </StatusRow>
          <StatusRow label="Live updates">
            <Tooltip title={`WebSocket ${ws}`} placement="right">
              <Chip size="small" variant="outlined" label={wsLabel(ws)} color={wsColor(ws)} />
            </Tooltip>
          </StatusRow>
        </Stack>
      </Box>
      <UserRow />
    </Box>
  );
}

/** "Install app" when the browser offers it; on iPhone/iPad (no install API) a short how-to. */
function InstallPrompt() {
  const { available, install } = useInstallPrompt();
  const [standalone] = useState(isStandalone);
  if (standalone) return null;
  if (available) {
    return (
      <Button fullWidth variant="contained" startIcon={<InstallMobileIcon />} onClick={install} sx={{ mb: 1.5 }}>
        Install app
      </Button>
    );
  }
  if (isIos()) {
    return (
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5, px: 1, color: 'text.secondary' }}>
        <IosShareIcon sx={{ fontSize: 18 }} />
        <Typography variant="caption">
          Install: tap Share, then <strong>Add to Home Screen</strong>.
        </Typography>
      </Stack>
    );
  }
  return null;
}

/** Logged-in account and the log-out button. */
function UserRow() {
  const theme = useTheme();
  const user = useAuth().data;
  const logout = useLogout();
  if (!user) return null;
  return (
    <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mt: 1.25, px: 0.5 }}>
      <Box
        sx={{
          width: 32,
          height: 32,
          borderRadius: '50%',
          flexShrink: 0,
          display: 'grid',
          placeItems: 'center',
          fontWeight: 800,
          fontSize: 14,
          color: 'primary.main',
          bgcolor: alpha(theme.palette.primary.main, 0.12),
        }}
      >
        {user.email.charAt(0).toUpperCase()}
      </Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.2 }}>
          Signed in as
        </Typography>
        <Typography variant="body2" fontWeight={600} noWrap title={user.email}>
          {user.email}
        </Typography>
      </Box>
      <Tooltip title="Log out" placement="right">
        <IconButton size="small" onClick={logout} aria-label="Log out">
          <LogoutIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </Stack>
  );
}

function NavList({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  return (
    <List dense sx={{ flex: 1, overflowY: 'auto', px: 1, py: 1 }}>
      {NAV.map((item) => {
        const active = isActive(item.to, path);
        return (
          <ListItemButton
            key={item.to}
            component={NavLink}
            to={item.to}
            selected={active}
            onClick={onNavigate}
            sx={(theme) => ({
              borderRadius: 1.5,
              mb: 0.25,
              py: { xs: 1, md: 0.75 },
              '&.Mui-selected': {
                fontWeight: 700,
                color: 'primary.main',
                bgcolor: alpha(theme.palette.primary.main, 0.1),
                '& .MuiListItemIcon-root': { color: 'primary.main' },
              },
            })}
          >
            <ListItemIcon sx={{ minWidth: 36 }}>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} primaryTypographyProps={{ fontWeight: 'inherit' }} />
          </ListItemButton>
        );
      })}
    </List>
  );
}

/** Coloured dot for the phone top bar: green = live updates connected and feed fresh. */
function LiveDot() {
  const theme = useTheme();
  const ws = useLiveStore((s) => s.ws);
  const color = ws === 'open' ? theme.palette.success.main : ws === 'connecting' ? theme.palette.warning.main : theme.palette.error.main;
  return (
    <Tooltip title={`Live updates: ${wsLabel(ws)}`}>
      <Box
        role="img"
        aria-label={`Live updates: ${wsLabel(ws)}`}
        sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: color, boxShadow: `0 0 0 3px ${alpha(color, 0.2)}`, flexShrink: 0, mx: 0.5 }}
      />
    </Tooltip>
  );
}

export default function MainLayout() {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const feed = useLiveStore((s) => s.feed);
  const online = useOnline();
  const liveSessions = useLiveSessionCount();

  // Back at the top on every page change (the phone layout scrolls the whole window).
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  const tab = TABS.find((to) => isActive(to, pathname)) ?? 'more';

  const menu = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ px: 2, py: 2 }}>
        <Logo />
        <Typography variant="subtitle1" fontWeight={800} noWrap>
          Algo Trading Lab
        </Typography>
      </Stack>
      <Divider />
      <NavList path={pathname} onNavigate={() => setOpen(false)} />
      <Divider />
      <SidebarStatus />
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh' }}>
      {!desktop && (
        <AppBar
          position="fixed"
          color="inherit"
          elevation={0}
          sx={{
            borderBottom: 1,
            borderColor: 'divider',
            pt: 'env(safe-area-inset-top)',
            bgcolor: alpha(theme.palette.background.paper, 0.85),
            backdropFilter: 'saturate(180%) blur(12px)',
          }}
        >
          <Toolbar sx={{ minHeight: `${TOP_BAR}px !important`, gap: 1, pl: 'max(12px, env(safe-area-inset-left))', pr: 'max(8px, env(safe-area-inset-right))' }}>
            <Logo size={28} />
            <Typography variant="subtitle1" fontWeight={800} noWrap sx={{ flex: 1, minWidth: 0 }}>
              Algo Trading Lab
            </Typography>
            {liveSessions > 0 && <Chip size="small" color="error" label="LIVE" sx={{ fontWeight: 800 }} />}
            <Box sx={{ display: { xs: 'none', sm: 'flex' } }}>
              <FeedChip feed={feed} />
            </Box>
            <LiveDot />
            <IconButton onClick={() => setOpen(true)} aria-label="Open navigation" edge="end">
              <MenuIcon />
            </IconButton>
          </Toolbar>
        </AppBar>
      )}

      <Drawer
        variant={desktop ? 'permanent' : 'temporary'}
        anchor={desktop ? 'left' : 'right'}
        open={desktop || open}
        onClose={() => setOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          width: desktop ? WIDTH : undefined,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: desktop ? WIDTH : 'min(86vw, 320px)',
            boxSizing: 'border-box',
            pt: desktop ? 0 : 'env(safe-area-inset-top)',
            pb: 'env(safe-area-inset-bottom)',
          },
        }}
      >
        {menu}
      </Drawer>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          pt: { xs: `calc(${TOP_BAR}px + env(safe-area-inset-top) + 16px)`, md: 3 },
          pb: { xs: `calc(${TAB_BAR}px + env(safe-area-inset-bottom) + 20px)`, md: 3 },
          pl: { xs: 'max(12px, env(safe-area-inset-left))', sm: 2, md: 3 },
          pr: { xs: 'max(12px, env(safe-area-inset-right))', sm: 2, md: 3 },
        }}
      >
        {!online && (
          <Alert severity="warning" icon={<CloudOffIcon />} sx={{ mb: 2 }}>
            You are offline. Figures shown may be out of date and will refresh when the connection returns.
          </Alert>
        )}
        <Outlet />
      </Box>

      {!desktop && (
        <Paper
          component="nav"
          aria-label="Main sections"
          sx={{
            position: 'fixed',
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: theme.zIndex.appBar,
            borderTop: 1,
            borderColor: 'divider',
            pb: 'env(safe-area-inset-bottom)',
            bgcolor: alpha(theme.palette.background.paper, 0.92),
            backdropFilter: 'saturate(180%) blur(12px)',
          }}
        >
          <BottomNavigation
            showLabels
            value={tab}
            sx={{
              height: TAB_BAR,
              bgcolor: 'transparent',
              '& .MuiBottomNavigationAction-root': { minWidth: 0, px: 0.5 },
              '& .MuiBottomNavigationAction-label': { fontSize: 11.5, fontWeight: 600, '&.Mui-selected': { fontSize: 11.5 } },
            }}
          >
            {TABS.map((to) => {
              const item = NAV.find((n) => n.to === to)!;
              return <BottomNavigationAction key={to} value={to} label={item.short ?? item.label} icon={item.icon} component={NavLink} to={to} />;
            })}
            <BottomNavigationAction value="more" label="More" icon={<MenuIcon />} onClick={() => setOpen(true)} />
          </BottomNavigation>
        </Paper>
      )}
    </Box>
  );
}
