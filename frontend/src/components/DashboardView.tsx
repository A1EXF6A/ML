import { useEffect, useState } from 'react';
import axios from 'axios';
import { 
  Box, Grid, Paper, Typography, CircularProgress, Card, CardContent 
} from '@mui/material';
import { 
  BrainCircuit, Database, History, Files, ArrowUpRight, CheckCircle2 
} from 'lucide-react';

interface CollectionStat {
  name: string;
  count: number;
}

interface ModelStat {
  key: string;
  display_name: string;
  accuracy: number;
}

export default function DashboardView({ onNavigate }: { onNavigate: (view: string) => void }) {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    modelsCount: 0,
    collectionsCount: 0,
    predictionsCount: 0,
    totalRecords: 0,
    collections: [] as CollectionStat[],
    models: [] as ModelStat[]
  });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setLoading(true);
        const [modelsRes, colsRes, historyRes] = await Promise.all([
          axios.get('http://localhost:8000/models'),
          axios.get('http://localhost:8000/collections'),
          axios.get('http://localhost:8000/history?limit=1')
        ]);
        
        const models = modelsRes.data;
        const collections = colsRes.data;
        const historyCount = historyRes.data.total;
        
        // Exclude history from collections count
        const factCollections = collections.filter((c: any) => c.name.startsWith('Fact'));
        
        // Sum total rows in these collections
        const totalRows = factCollections.reduce((acc: number, c: any) => acc + c.count, 0);

        setStats({
          modelsCount: models.length,
          collectionsCount: factCollections.length,
          predictionsCount: historyCount,
          totalRecords: totalRows,
          collections: factCollections,
          models: models.map((m: any) => ({
            key: m.key,
            display_name: m.display_name,
            accuracy: m.accuracy
          }))
        });
      } catch (error) {
        console.error('Error fetching dashboard stats:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "60vh"
        }}>
        <CircularProgress sx={{ color: '#6366f1' }} />
      </Box>
    );
  }

  const kpis = [
    {
      title: "Modelos Activos",
      value: stats.modelsCount,
      icon: <BrainCircuit size={28} color="#6366f1" />,
      desc: "Modelos cargados y listos",
      view: "models",
      glowColor: "rgba(99, 102, 241, 0.15)"
    },
    {
      title: "Colecciones MongoDB",
      value: stats.collectionsCount,
      icon: <Database size={28} color="#0ea5e9" />,
      desc: "Fuentes de datos detectadas",
      view: "collections",
      glowColor: "rgba(14, 165, 233, 0.15)"
    },
    {
      title: "Registros de Negocio",
      value: stats.totalRecords.toLocaleString(),
      icon: <Files size={28} color="#10b981" />,
      desc: "Documentos totales en base de datos",
      view: "collections",
      glowColor: "rgba(16, 185, 129, 0.15)"
    },
    {
      title: "Predicciones Realizadas",
      value: stats.predictionsCount,
      icon: <History size={28} color="#f59e0b" />,
      desc: "Historial completo de inferencias",
      view: "history",
      glowColor: "rgba(245, 158, 11, 0.15)"
    }
  ];

  return (
    <Box sx={{ animation: 'fadeIn 0.5s ease' }}>
      <Typography 
        variant="h4" 
        sx={{ 
          fontFamily: 'var(--font-title)', 
          fontWeight: 700, 
          mb: 4, 
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          gap: 1.5
        }}
      >
        Dashboard Principal
      </Typography>
      {/* KPI Cards Grid */}
      <Grid container spacing={3} sx={{ mb: 5 }}>
        {kpis.map((kpi, idx) => (
          <Grid size={{ xs: 12, sm: 6, md: 3 }} key={idx}>
            <Card 
              className="glass-panel glass-panel-hover"
              onClick={() => onNavigate(kpi.view)}
              sx={{ 
                cursor: 'pointer',
                background: 'var(--glass-bg)',
                border: '1px solid var(--glass-border)',
                borderRadius: '16px',
                position: 'relative',
                overflow: 'hidden',
                '&::after': {
                  content: '""',
                  position: 'absolute',
                  top: '-50%',
                  right: '-50%',
                  width: '120px',
                  height: '120px',
                  borderRadius: '50%',
                  background: kpi.glowColor,
                  filter: 'blur(30px)',
                  zIndex: 0
                }
              }}
            >
              <CardContent sx={{ p: 3, position: 'relative', zIndex: 1 }}>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "start",
                    mb: 2
                  }}>
                  <Box>{kpi.icon}</Box>
                  <ArrowUpRight size={18} color="#6b7280" />
                </Box>
                <Typography variant="h3" sx={{ fontWeight: 800, color: '#ffffff', mb: 1, fontFamily: 'var(--font-title)' }}>
                  {kpi.value}
                </Typography>
                <Typography variant="subtitle2" sx={{ color: '#ffffff', fontWeight: 600, mb: 0.5 }}>
                  {kpi.title}
                </Typography>
                <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                  {kpi.desc}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
      {/* Main Section */}
      <Grid container spacing={4}>
        {/* Model summary list */}
        <Grid item xs={12} md={6}>
          <Paper className="glass-panel" sx={{ p: 4, height: '100%' }}>
            <Typography variant="h6" sx={{ color: '#ffffff', fontWeight: 700, mb: 3, fontFamily: 'var(--font-title)' }}>
              Modelos de Machine Learning
            </Typography>
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                gap: 2
              }}>
              {stats.models.map((model) => (
                <Box
                  key={model.key}
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    p: 2,
                    borderRadius: '12px',
                    background: 'rgba(255,255,255,0.02)',
                    border: '1px solid rgba(255,255,255,0.05)',
                    '&:hover': { background: 'rgba(255,255,255,0.04)' }
                  }}>
                  <Box>
                    <Typography variant="subtitle2" sx={{ color: '#ffffff', fontWeight: 600 }}>
                      {model.display_name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                      Clasificador de Red Neuronal
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1
                    }}>
                    <CheckCircle2 size={16} color="#10b981" />
                    <Typography variant="subtitle2" sx={{ color: '#10b981', fontWeight: 700 }}>
                      {(model.accuracy * 100).toFixed(1)}% Acc
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Box>
          </Paper>
        </Grid>

        {/* Collection details summary */}
        <Grid item xs={12} md={6}>
          <Paper className="glass-panel" sx={{ p: 4, height: '100%' }}>
            <Typography variant="h6" sx={{ color: '#ffffff', fontWeight: 700, mb: 3, fontFamily: 'var(--font-title)' }}>
              Detalles de Colecciones MongoDB
            </Typography>
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                gap: 2
              }}>
              {stats.collections.map((col) => (
                <Box
                  key={col.name}
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    p: 2,
                    borderRadius: '12px',
                    background: 'rgba(255,255,255,0.02)',
                    border: '1px solid rgba(255,255,255,0.05)',
                    '&:hover': { background: 'rgba(255,255,255,0.04)' }
                  }}>
                  <Typography variant="subtitle2" sx={{ color: '#ffffff', fontWeight: 600 }}>
                    {col.name}
                  </Typography>
                  <Typography variant="subtitle2" sx={{ color: 'var(--primary)', fontWeight: 700 }}>
                    {col.count.toLocaleString()} docs
                  </Typography>
                </Box>
              ))}
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
