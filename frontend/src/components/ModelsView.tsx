import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { 
  Box, Grid, Paper, Typography, CircularProgress, List, ListItem, ListItemButton, 
  ListItemIcon, ListItemText, Chip, Divider 
} from '@mui/material';
import { BrainCircuit, CheckCircle2, TrendingUp, Cpu, Workflow } from 'lucide-react';

interface ModelItem {
  key: string;
  display_name: string;
  collection: string;
  accuracy: number;
  accuracy_full: number;
  features_count: number;
  classes: any[];
}

interface ModelDetails {
  key: string;
  display_name: string;
  collection: string;
  architecture: {
    input_dim: number;
    layers: number[];
    activation: string;
    learning_rate: number;
    epochs: number;
  };
  metrics: {
    cv_best_test_accuracy?: number;
    cv_mean_train_accuracy?: number;
    cv_mean_test_accuracy?: number;
    final_train_accuracy_full_data?: number;
  };
  classes: any[];
  confusion_matrix: number[][] | null;
}

export default function ModelsView() {
  const [models, setModels] = useState<ModelItem[]>([]);
  const [selectedKey, setSelectedKey] = useState<string>('');
  const [details, setDetails] = useState<ModelDetails | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);

  useEffect(() => {
    const fetchModels = async () => {
      try {
        setLoadingList(true);
        const res = await axios.get('http://localhost:8000/models');
        setModels(res.data);
        if (res.data.length > 0) {
          setSelectedKey(res.data[0].key);
        }
      } catch (error) {
        console.error('Error fetching models:', error);
      } finally {
        setLoadingList(false);
      }
    };
    fetchModels();
  }, []);

  useEffect(() => {
    if (!selectedKey) return;
    
    const fetchDetails = async () => {
      try {
        setLoadingDetails(true);
        const res = await axios.get(`http://localhost:8000/models/${selectedKey}`);
        setDetails(res.data);
      } catch (error) {
        console.error('Error fetching model details:', error);
        setDetails(null);
      } finally {
        setLoadingDetails(false);
      }
    };
    fetchDetails();
  }, [selectedKey]);

  if (loadingList) {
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

  // Helper to render heatmap cells
  const renderConfusionMatrix = (matrix: number[][] | null, classes: any[]) => {
    if (!matrix || matrix.length === 0) {
      return (
        <Typography variant="body2" sx={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>
          Matriz de confusión no disponible para este modelo.
        </Typography>
      );
    }

    // Find the max value in the matrix for color scaling
    const maxVal = Math.max(...matrix.map(row => Math.max(...row))) || 1;

    return (
      <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: `100px repeat(${classes.length}, 80px)`, gap: '4px', mb: 1 }}>
          {/* Header row spacer */}
          <div />
          {/* Header classes */}
          {classes.map((cls, i) => (
            <Typography key={i} variant="caption" sx={{ color: '#ffffff', fontWeight: 600, textAlign: 'center', p: 0.5 }}>
              Pred {cls}
            </Typography>
          ))}
        </Box>
        {matrix.map((row, rIdx) => (
          <Box key={rIdx} sx={{ display: 'grid', gridTemplateColumns: `100px repeat(${classes.length}, 80px)`, gap: '4px', mb: '4px', alignItems: 'center' }}>
            <Typography variant="caption" sx={{ color: '#ffffff', fontWeight: 600, textAlign: 'right', pr: 2 }}>
              Real {classes[rIdx]}
            </Typography>
            {row.map((val, cIdx) => {
              const isDiagonal = rIdx === cIdx;
              const ratio = val / maxVal;
              // Diagonal: Green shades. Off-diagonal: Red/Amber shades.
              const baseColor = isDiagonal ? '16, 185, 129' : '239, 68, 68';
              const bg = `rgba(${baseColor}, ${0.1 + ratio * 0.75})`;
              const border = `1px solid rgba(${baseColor}, ${0.2 + ratio * 0.5})`;
              
              return (
                <Box 
                  key={cIdx} 
                  sx={{ 
                    height: 50, 
                    display: 'flex', 
                    justifyContent: 'center', 
                    alignItems: 'center',
                    background: bg,
                    border: border,
                    borderRadius: '6px',
                    position: 'relative',
                    transition: 'all 0.2s',
                    '&:hover': { transform: 'scale(1.05)', zIndex: 10 }
                  }}
                >
                  <Typography variant="body2" sx={{ color: '#ffffff', fontWeight: 700 }}>
                    {val}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        ))}
      </Box>
    );
  };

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
        Modelos de Clasificación
      </Typography>
      <Grid container spacing={4}>
        {/* Left Side: Models List */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper className="glass-panel" sx={{ p: 2, background: 'var(--glass-bg)', maxHeight: '70vh', overflowY: 'auto' }}>
            <Typography variant="h6" sx={{ color: '#ffffff', fontWeight: 700, p: 2, borderBottom: '1px solid rgba(255,255,255,0.08)', fontFamily: 'var(--font-title)' }}>
              Modelos Descubiertos
            </Typography>
            <List sx={{ mt: 1 }}>
              {models.map((m) => (
                <ListItem disablePadding key={m.key} sx={{ mb: 1 }}>
                  <ListItemButton 
                    selected={selectedKey === m.key}
                    onClick={() => setSelectedKey(m.key)}
                    sx={{
                      borderRadius: '8px',
                      border: '1px solid transparent',
                      '&.Mui-selected': {
                        background: 'rgba(99, 102, 241, 0.15)',
                        border: '1px solid rgba(99, 102, 241, 0.3)',
                        '&:hover': { background: 'rgba(99, 102, 241, 0.25)' }
                      },
                      '&:hover': { background: 'rgba(255,255,255,0.03)' }
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <BrainCircuit size={20} color={selectedKey === m.key ? '#6366f1' : '#9ca3af'} />
                    </ListItemIcon>
                    <ListItemText
                      primary={m.display_name}
                      secondary={`${(m.accuracy * 100).toFixed(1)}% Precisión`}
                      slotProps={{
                        primary: { sx: { color: '#ffffff', fontWeight: 600, fontSize: '0.95rem' } },
                        secondary: { sx: { color: '#10b981', fontWeight: 700, fontSize: '0.8rem' } }
                      }}
                    />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          </Paper>
        </Grid>

        {/* Right Side: Model Details */}
        <Grid size={{ xs: 12, md: 8 }}>
          {loadingDetails ? (
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                minHeight: "50vh"
              }}>
              <CircularProgress sx={{ color: '#6366f1' }} />
            </Box>
          ) : details ? (
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                gap: 3
              }}>
              {/* Stat Summary Cards */}
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Paper className="glass-panel" sx={{ p: 2.5, textAlign: 'center', background: 'rgba(255,255,255,0.01)' }}>
                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "center",
                        mb: 1
                      }}><CheckCircle2 size={22} color="#10b981" /></Box>
                    <Typography variant="h5" sx={{ fontWeight: 800, color: '#10b981', fontFamily: 'var(--font-title)' }}>
                      {(details.metrics.final_train_accuracy_full_data ? details.metrics.final_train_accuracy_full_data * 100 : 0.0).toFixed(2)}%
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                      Precisión Final (Train)
                    </Typography>
                  </Paper>
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Paper className="glass-panel" sx={{ p: 2.5, textAlign: 'center', background: 'rgba(255,255,255,0.01)' }}>
                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "center",
                        mb: 1
                      }}><TrendingUp size={22} color="#6366f1" /></Box>
                    <Typography variant="h5" sx={{ fontWeight: 800, color: '#6366f1', fontFamily: 'var(--font-title)' }}>
                      {(details.metrics.cv_mean_test_accuracy ? details.metrics.cv_mean_test_accuracy * 100 : 0.0).toFixed(2)}%
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                      CV Test (Generalización)
                    </Typography>
                  </Paper>
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Paper className="glass-panel" sx={{ p: 2.5, textAlign: 'center', background: 'rgba(255,255,255,0.01)' }}>
                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "center",
                        mb: 1
                      }}><Cpu size={22} color="#0ea5e9" /></Box>
                    <Typography variant="h5" sx={{ fontWeight: 800, color: '#ffffff', fontFamily: 'var(--font-title)' }}>
                      {details.architecture.input_dim}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                      Características de Entrada
                    </Typography>
                  </Paper>
                </Grid>
              </Grid>

              {/* Network Architecture Visual Block */}
              <Paper className="glass-panel" sx={{ p: 3 }}>
                <Typography variant="h6" sx={{ color: '#ffffff', fontWeight: 700, mb: 3, fontFamily: 'var(--font-title)', display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Workflow size={18} color="var(--primary)" />
                  Arquitectura de la Red Neuronal
                </Typography>
                
                <Box
                  sx={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 2,
                    py: 2,
                    px: 3,
                    borderRadius: '12px',
                    background: 'rgba(255,255,255,0.01)',
                    border: '1px solid rgba(255,255,255,0.03)'
                  }}>
                  {/* Input layer visual node */}
                  <Paper sx={{ p: 1.5, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '8px', textAlign: 'center' }}>
                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)', display: 'block', mb: 0.5 }}>INPUT LAYER</Typography>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#ffffff' }}>{details.architecture.input_dim} Neuronas</Typography>
                  </Paper>

                  <Typography variant="body2" sx={{ color: 'var(--text-muted)' }}>→</Typography>

                  {/* Hidden layers */}
                  {details.architecture.layers.map((n, i) => (
                    <React.Fragment key={i}>
                      <Paper sx={{ p: 1.5, background: 'rgba(99, 102, 241, 0.05)', border: '1px solid rgba(99, 102, 241, 0.2)', borderRadius: '8px', textAlign: 'center' }}>
                        <Typography variant="caption" sx={{ color: 'var(--primary)', display: 'block', mb: 0.5 }}>HIDDEN LAYER {i + 1}</Typography>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#ffffff' }}>{n} Neuronas</Typography>
                        <Chip label={details.architecture.activation} size="small" sx={{ height: 16, fontSize: '0.65rem', mt: 0.5, background: 'rgba(99, 102, 241, 0.1)', color: 'var(--primary)', border: '1px solid rgba(99, 102, 241, 0.15)' }} />
                      </Paper>
                      <Typography variant="body2" sx={{ color: 'var(--text-muted)' }}>→</Typography>
                    </React.Fragment>
                  ))}

                  {/* Output layer visual node */}
                  <Paper sx={{ p: 1.5, background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: '8px', textAlign: 'center' }}>
                    <Typography variant="caption" sx={{ color: '#10b981', display: 'block', mb: 0.5 }}>OUTPUT LAYER</Typography>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#ffffff' }}>{details.classes.length} Neuronas</Typography>
                    <Chip label="softmax" size="small" sx={{ height: 16, fontSize: '0.65rem', mt: 0.5, background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', border: '1px solid rgba(16, 185, 129, 0.15)' }} />
                  </Paper>
                </Box>
                
                <Box
                  sx={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 3,
                    mt: 3,
                    pt: 2,
                    borderTop: '1px solid rgba(255,255,255,0.06)'
                  }}>
                  <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                    <strong>Tasa de aprendizaje (Learning Rate):</strong> {details.architecture.learning_rate}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                    <strong>Épocas de Entrenamiento:</strong> {details.architecture.epochs}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                    <strong>Clases de Salida:</strong> {details.classes.join(', ')}
                  </Typography>
                </Box>
              </Paper>

              {/* Confusion Matrix Block */}
              <Paper className="glass-panel" sx={{ p: 3 }}>
                <Typography variant="h6" sx={{ color: '#ffffff', fontWeight: 700, mb: 1, fontFamily: 'var(--font-title)' }}>
                  Matriz de Confusión
                </Typography>
                <Typography variant="caption" sx={{ color: 'var(--text-secondary)', display: 'block', mb: 2 }}>
                  Visualiza el rendimiento de clasificación de la red neuronal sobre los datos de validación cruzada.
                </Typography>
                <Divider sx={{ mb: 2, borderColor: 'rgba(255,255,255,0.06)' }} />
                
                {renderConfusionMatrix(details.confusion_matrix, details.classes)}
              </Paper>
            </Box>
          ) : (
            <Paper className="glass-panel" sx={{ p: 4, textAlign: 'center' }}>
              <Typography sx={{ color: 'var(--text-secondary)' }}>Seleccione un modelo para ver sus detalles.</Typography>
            </Paper>
          )}
        </Grid>
      </Grid>
    </Box>
  );
}
