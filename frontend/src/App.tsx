import { useState } from 'react';
import { ThemeProvider, createTheme, Box, Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Typography, CssBaseline, AppBar, Toolbar } from '@mui/material';
import { LayoutDashboard, BrainCircuit, Database, PlayCircle, History } from 'lucide-react';
import DashboardView from './components/DashboardView';
import ModelsView from './components/ModelsView';
import CollectionsView from './components/CollectionsView';
import PredictionView from './components/PredictionView';
import HistoryView from './components/HistoryView';

const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#6366f1' },
    secondary: { main: '#0ea5e9' },
    background: {
      default: '#0b0f19',
      paper: '#111827',
    },
    text: {
      primary: '#f3f4f6',
      secondary: '#9ca3af',
    },
  },
  typography: {
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    h4: { fontFamily: "'Outfit', sans-serif" },
    h3: { fontFamily: "'Outfit', sans-serif" },
    h6: { fontFamily: "'Outfit', sans-serif" },
  },
  shape: {
    borderRadius: 16,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 30,
          textTransform: 'none',
          fontWeight: 600,
        },
      },
    },
  },
});

const drawerWidth = 260;

export default function App() {
  const [currentView, setCurrentView] = useState<string>('dashboard');

  const menuItems = [
    { text: 'Dashboard', icon: <LayoutDashboard size={20} />, id: 'dashboard' },
    { text: 'Modelos', icon: <BrainCircuit size={20} />, id: 'models' },
    { text: 'Colecciones', icon: <Database size={20} />, id: 'collections' },
    { text: 'Predicción', icon: <PlayCircle size={20} />, id: 'prediction' },
    { text: 'Historial', icon: <History size={20} />, id: 'history' },
  ];

  const renderContent = () => {
    switch (currentView) {
      case 'dashboard':
        return <DashboardView onNavigate={(view) => setCurrentView(view)} />;
      case 'models':
        return <ModelsView />;
      case 'collections':
        return <CollectionsView />;
      case 'prediction':
        return <PredictionView />;
      case 'history':
        return <HistoryView />;
      default:
        return <DashboardView onNavigate={(view) => setCurrentView(view)} />;
    }
  };

  return (
    <ThemeProvider theme={darkTheme}>
      <CssBaseline />
      {/* Premium Background Glow Orbs */}
      <div className="glow-orb" style={{ top: '10%', left: '10%', width: '300px', height: '300px', backgroundColor: '#6366f1' }} />
      <div className="glow-orb" style={{ bottom: '15%', right: '15%', width: '400px', height: '400px', backgroundColor: '#0ea5e9' }} />
      <Box sx={{ display: 'flex' }}>
        {/* Sidebar Drawer */}
        <Drawer
          variant="permanent"
          sx={{
            width: drawerWidth,
            flexShrink: 0,
            [`& .MuiDrawer-paper`]: {
              width: drawerWidth,
              boxSizing: 'border-box',
              background: '#0d1321',
              borderRight: '1px solid rgba(255,255,255,0.06)',
            },
          }}
        >
          {/* Logo / Header */}
          <Box sx={{ p: 4, display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <BrainCircuit size={30} color="#6366f1" className="glow-text" />
            <Typography variant="h6" sx={{ color: '#ffffff', fontWeight: 800, letterSpacing: 0.5, fontFamily: "'Outfit', sans-serif" }}>
              BIKES <span style={{ color: '#6366f1' }}>ML</span>
            </Typography>
          </Box>

          {/* Navigation Links */}
          <List sx={{ px: 2, mt: 2 }}>
            {menuItems.map((item) => {
              const active = currentView === item.id;
              return (
                <ListItem disablePadding key={item.id} sx={{ mb: 1 }}>
                  <ListItemButton
                    selected={active}
                    onClick={() => setCurrentView(item.id)}
                    sx={{
                      borderRadius: '12px',
                      py: 1.5,
                      px: 2,
                      border: '1px solid transparent',
                      transition: 'all 0.2s',
                      '&.Mui-selected': {
                        background: 'rgba(99, 102, 241, 0.12)',
                        border: '1px solid rgba(99, 102, 241, 0.25)',
                        '& .MuiListItemIcon-root': { color: '#6366f1' },
                        '& .MuiListItemText-primary': { color: '#ffffff', fontWeight: 700 },
                        '&:hover': { background: 'rgba(99, 102, 241, 0.2)' }
                      },
                      '&:hover': {
                        background: 'rgba(255,255,255,0.03)',
                      }
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 36, color: active ? '#6366f1' : 'var(--text-secondary)' }}>
                      {item.icon}
                    </ListItemIcon>
                    <ListItemText
                      primary={item.text}
                      slotProps={{ primary: { sx: { fontSize: '0.92rem', fontWeight: 600, color: active ? '#ffffff' : 'var(--text-secondary)' } } }}
                    />
                  </ListItemButton>
                </ListItem>
              );
            })}
          </List>

          {/* Sidebar Footer info */}
          <Box sx={{ mt: 'auto', p: 3, textAlign: 'center', borderTop: '1px solid rgba(255,255,255,0.04)' }}>
            <Typography variant="caption" sx={{ color: 'var(--text-muted)' }}>
              Plataforma de Predicción v1.0
            </Typography>
          </Box>
        </Drawer>

        {/* Main Workspace Layout */}
        <Box 
          component="main" 
          sx={{ 
            flexGrow: 1, 
            minHeight: '100vh',
            display: 'flex', 
            flexDirection: 'column',
            background: 'transparent'
          }}
        >
          {/* Header Bar */}
          <AppBar 
            position="static" 
            elevation={0}
            sx={{ 
              background: 'transparent', 
              borderBottom: '1px solid rgba(255,255,255,0.04)',
              backdropFilter: 'blur(5px)'
            }}
          >
            <Toolbar sx={{ px: 4, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1
                }}>
                <Box sx={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', boxShadow: '0 0 10px #10b981' }} />
                <Typography variant="caption" sx={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                  MongoDB Conectado
                </Typography>
              </Box>
            </Toolbar>
          </AppBar>

          {/* View Workspace */}
          <Box sx={{ flexGrow: 1, p: 4, overflow: 'auto' }}>
            {renderContent()}
          </Box>
        </Box>
      </Box>
    </ThemeProvider>
  );
}
