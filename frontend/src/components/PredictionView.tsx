import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { 
  Box, Grid, Paper, Typography, CircularProgress, FormControl, InputLabel, 
  Select, MenuItem, Tabs, Tab, TextField, Button, Table, TableBody, TableCell, 
  TableContainer, TableHead, TableRow, TablePagination, LinearProgress, Chip,
  InputAdornment, IconButton
} from '@mui/material';
import { Play, Search, Eye, AlertCircle, RefreshCw } from 'lucide-react';

interface ModelItem {
  key: string;
  display_name: string;
  collection: string;
}

interface CollectionItem {
  name: string;
  count: number;
}

interface NumericFeature {
  name: string;
  min: number;
  max: number;
  mean: number;
  default: number;
}

interface CategoricalFeature {
  name: string;
  categories: string[];
  default: string;
}

interface ModelFeatures {
  numeric: NumericFeature[];
  categorical: CategoricalFeature[];
}

export default function PredictionView() {
  // Config state
  const [models, setModels] = useState<ModelItem[]>([]);
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [selectedCol, setSelectedCol] = useState<string>('');
  
  // Data lists & loading
  const [features, setFeatures] = useState<ModelFeatures | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [loadingFeatures, setLoadingFeatures] = useState(false);
  const [loadingPredict, setLoadingPredict] = useState(false);
  
  // Tab control: 0 = Existing Document, 1 = Manual Input
  const [tabIndex, setTabIndex] = useState(0);
  
  // Existing Document state
  const [documents, setDocuments] = useState<any[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [docTotal, setDocTotal] = useState(0);
  const [docPage, setDocPage] = useState(0);
  const [docRowsPerPage, setDocRowsPerPage] = useState(5);
  const [searchKey, setSearchKey] = useState('Producto.NombreProducto');
  const [searchValue, setSearchValue] = useState('');
  const [selectedDocId, setSelectedDocId] = useState<string>('');

  // Form input state
  const [formInputs, setFormInputs] = useState<Record<string, any>>({});
  
  // Prediction results state
  const [results, setResults] = useState<{
    prediction: string;
    probabilities: Record<string, number>;
    explanations: any[];
  } | null>(null);

  // Load collections & models on mount
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        setLoadingConfig(true);
        const [modelsRes, colsRes] = await Promise.all([
          axios.get('http://localhost:8000/models'),
          axios.get('http://localhost:8000/collections')
        ]);
        
        setModels(modelsRes.data);
        const factCols = colsRes.data.filter((c: any) => c.name.startsWith('Fact'));
        setCollections(factCols);
        
        if (modelsRes.data.length > 0) {
          const firstM = modelsRes.data[0];
          setSelectedModel(firstM.key);
          setSelectedCol(firstM.collection);
        }
      } catch (error) {
        console.error('Error fetching predict configs:', error);
      } finally {
        setLoadingConfig(false);
      }
    };
    fetchConfig();
  }, []);

  // Fetch model features & collection documents when model/col changes
  useEffect(() => {
    if (!selectedModel) return;
    
    const fetchModelFeatures = async () => {
      try {
        setLoadingFeatures(true);
        const res = await axios.get(`http://localhost:8000/models/${selectedModel}/features`);
        setFeatures(res.data);
        
        // Initialize default form inputs
        const initInputs: Record<string, any> = {};
        res.data.numeric.forEach((nf: NumericFeature) => {
          initInputs[nf.name] = nf.default;
        });
        res.data.categorical.forEach((cf: CategoricalFeature) => {
          initInputs[cf.name] = cf.default;
        });
        setFormInputs(initInputs);
        setResults(null);
        setSelectedDocId('');
      } catch (error) {
        console.error('Error fetching features:', error);
      } finally {
        setLoadingFeatures(false);
      }
    };
    fetchModelFeatures();
  }, [selectedModel]);

  // Load collection documents
  const fetchDocuments = async () => {
    if (!selectedCol) return;
    try {
      setLoadingDocs(true);
      const params: any = {
        page: docPage + 1,
        limit: docRowsPerPage
      };
      if (searchValue) {
        params.search_key = searchKey;
        params.search_value = searchValue;
      }
      const res = await axios.get(`http://localhost:8000/collections/${selectedCol}/documents`, { params });
      setDocuments(res.data.documents);
      setDocTotal(res.data.total);
    } catch (error) {
      console.error('Error fetching collection documents:', error);
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    if (tabIndex === 0 && selectedCol) {
      fetchDocuments();
    }
  }, [selectedCol, docPage, docRowsPerPage, tabIndex]);

  const handleModelChange = (key: string) => {
    setSelectedModel(key);
    const m = models.find(x => x.key === key);
    if (m) {
      setSelectedCol(m.collection);
    }
    setDocPage(0);
  };

  const handleSelectDoc = (doc: any) => {
    setSelectedDocId(doc._id);
    
    // Flatten nested structure to populate form fields
    const flattenObj = (obj: any, prefix = ''): Record<string, any> => {
      let flat: Record<string, any> = {};
      for (const k in obj) {
        const val = obj[k];
        const keyName = prefix ? `${prefix}.${k}` : k;
        if (typeof val === 'object' && val !== null && !val.$oid && !val.$date) {
          Object.assign(flat, flattenObj(val, keyName));
          // also store flat key
          flat[k] = val;
        } else {
          flat[keyName] = val;
          flat[k] = val;
        }
      }
      return flat;
    };
    
    const flatDoc = flattenObj(doc);
    
    // Fill form inputs
    const updatedInputs = { ...formInputs };
    if (features) {
      features.numeric.forEach((nf) => {
        if (flatDoc[nf.name] !== undefined) {
          updatedInputs[nf.name] = flatDoc[nf.name];
        }
      });
      features.categorical.forEach((cf) => {
        if (flatDoc[cf.name] !== undefined) {
          updatedInputs[cf.name] = flatDoc[cf.name];
        }
      });
    }
    setFormInputs(updatedInputs);
    
    // Auto switch to manual tab for editing/reviewing or just predicting
    setTabIndex(1);
  };

  const handleInputChange = (name: string, value: any) => {
    setFormInputs(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handlePredict = async () => {
    try {
      setLoadingPredict(true);
      const res = await axios.post('http://localhost:8000/predict', {
        model_key: selectedModel,
        collection: selectedCol,
        document: formInputs,
        is_manual: selectedDocId === ''
      });
      setResults(res.data);
    } catch (error) {
      console.error('Prediction failed:', error);
    } finally {
      setLoadingPredict(false);
    }
  };

  if (loadingConfig) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
        <CircularProgress sx={{ color: '#6366f1' }} />
      </Box>
    );
  }

  // Extract display values for document list row
  const getDocDisplayVal = (doc: any, keyPath: string): string => {
    const parts = keyPath.split('.');
    let curr = doc;
    for (const p of parts) {
      if (curr && curr[p] !== undefined) {
        curr = curr[p];
      } else {
        return 'N/A';
      }
    }
    return String(curr);
  };

  return (
    <Box sx={{ animation: 'fadeIn 0.5s ease', pb: 5 }}>
      <Typography variant="h4" sx={{ fontFamily: 'var(--font-title)', fontWeight: 700, mb: 4, color: '#ffffff' }}>
        Inferencia y Predicción
      </Typography>

      <Grid container spacing={4}>
        {/* Left Input Configuration Column */}
        <Grid item xs={12} lg={7}>
          <Box display="flex" flexDirection="column" gap={3}>
            {/* Step 1: Selector */}
            <Paper className="glass-panel" sx={{ p: 3 }}>
              <Typography variant="subtitle1" sx={{ color: '#ffffff', fontWeight: 700, mb: 2, fontFamily: 'var(--font-title)' }}>
                1. Selección de Modelo y Colección
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel id="model-select-label" sx={{ color: 'var(--text-secondary)' }}>Modelo</InputLabel>
                    <Select
                      labelId="model-select-label"
                      value={selectedModel}
                      label="Modelo"
                      onChange={(e) => handleModelChange(e.target.value)}
                      sx={{ 
                        color: '#ffffff', 
                        '.MuiOutlinedInput-notchedOutline': { borderColor: 'var(--glass-border)' },
                        '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(99, 102, 241, 0.4)' },
                        '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: 'var(--primary)' }
                      }}
                    >
                      {models.map(m => (
                        <MenuItem key={m.key} value={m.key}>{m.display_name}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small" disabled>
                    <InputLabel id="col-select-label" sx={{ color: 'var(--text-secondary)' }}>Colección Asignada</InputLabel>
                    <Select
                      labelId="col-select-label"
                      value={selectedCol}
                      label="Colección Asignada"
                      sx={{ color: 'var(--text-secondary)' }}
                    >
                      <MenuItem value={selectedCol}>{selectedCol}</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>
            </Paper>

            {/* Step 2: Tabbed Inputs Selector */}
            <Paper className="glass-panel" sx={{ overflow: 'hidden' }}>
              <Tabs 
                value={tabIndex} 
                onChange={(e, val) => setTabIndex(val)}
                variant="fullWidth"
                sx={{ 
                  borderBottom: '1px solid rgba(255,255,255,0.08)',
                  background: 'rgba(0,0,0,0.2)',
                  '.MuiTab-root': { color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'none' },
                  '.Mui-selected': { color: 'var(--primary) !important' },
                  '.MuiTabs-indicator': { background: 'var(--primary)' }
                }}
              >
                <Tab label="Registros de MongoDB" />
                <Tab label="Formulario de Entrada" />
              </Tabs>

              {loadingFeatures ? (
                <Box display="flex" justifyContent="center" alignItems="center" p={5}>
                  <CircularProgress size={30} sx={{ color: '#6366f1' }} />
                </Box>
              ) : (
                <Box sx={{ p: 3 }}>
                  {/* Tab 0: Document Table */}
                  {tabIndex === 0 && (
                    <Box display="flex" flexDirection="column" gap={2}>
                      <Box display="flex" flexWrap="wrap" gap={2} alignItems="center">
                        <FormControl size="small" sx={{ minWidth: 150 }}>
                          <Select
                            value={searchKey}
                            onChange={(e) => setSearchKey(e.target.value)}
                            sx={{ color: '#ffffff', '.MuiOutlinedInput-notchedOutline': { borderColor: 'var(--glass-border)' } }}
                          >
                            <MenuItem value="Producto.NombreProducto">Nombre Producto</MenuItem>
                            <MenuItem value="Producto.Categoria">Categoría</MenuItem>
                            <MenuItem value="Proveedor.NombreProveedor">Proveedor</MenuItem>
                            <MenuItem value="Tiempo.Fecha">Fecha (AAAA-MM-DD)</MenuItem>
                          </Select>
                        </FormControl>
                        <TextField 
                          size="small"
                          placeholder="Buscar registro..."
                          value={searchValue}
                          onChange={(e) => setSearchValue(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && fetchDocuments()}
                          InputProps={{
                            endAdornment: (
                              <InputAdornment position="end">
                                <IconButton onClick={fetchDocuments} edge="end" sx={{ color: 'var(--text-secondary)' }}>
                                  <Search size={16} />
                                </IconButton>
                              </InputAdornment>
                            ),
                            sx: { color: '#ffffff', '.MuiOutlinedInput-notchedOutline': { borderColor: 'var(--glass-border)' } }
                          }}
                          sx={{ flexGrow: 1 }}
                        />
                        <Button 
                          variant="outlined" 
                          onClick={() => { setSearchValue(''); fetchDocuments(); }}
                          sx={{ color: '#ffffff', borderColor: 'var(--glass-border)', textTransform: 'none' }}
                        >
                          Limpiar
                        </Button>
                      </Box>

                      {loadingDocs ? (
                        <Box display="flex" justifyContent="center" p={5}>
                          <CircularProgress size={24} sx={{ color: '#6366f1' }} />
                        </Box>
                      ) : (
                        <TableContainer sx={{ border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px', maxHeight: '40vh' }}>
                          <Table size="small" stickyHeader>
                            <TableHead>
                              <TableRow>
                                <TableCell sx={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Producto</TableCell>
                                <TableCell sx={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Categoría</TableCell>
                                <TableCell sx={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Detalles clave</TableCell>
                                <TableCell sx={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', borderBottom: '1px solid rgba(255,255,255,0.08)' }} align="center">Acción</TableCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {documents.map((doc) => (
                                <TableRow key={doc._id} hover sx={{ '& td': { borderBottom: '1px solid rgba(255,255,255,0.04)' } }}>
                                  <TableCell sx={{ color: '#ffffff', fontWeight: 600 }}>
                                    {getDocDisplayVal(doc, 'Producto.NombreProducto') !== 'N/A' 
                                      ? getDocDisplayVal(doc, 'Producto.NombreProducto')
                                      : `Registro #${getDocDisplayVal(doc, 'AbastecimientoKey') || getDocDisplayVal(doc, 'DistribucionKey') || getDocDisplayVal(doc, 'InventarioKey') || getDocDisplayVal(doc, 'VentaKey') || doc._id}`}
                                  </TableCell>
                                  <TableCell sx={{ color: 'var(--text-secondary)' }}>
                                    {getDocDisplayVal(doc, 'Producto.Categoria') !== 'N/A' ? getDocDisplayVal(doc, 'Producto.Categoria') : getDocDisplayVal(doc, 'Ubicacion.Pais') || 'Sin categoría'}
                                  </TableCell>
                                  <TableCell sx={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                                    {doc.Tiempo?.Fecha ? `Fecha: ${doc.Tiempo.Fecha}` : ''}
                                    {doc.CantidadComprada ? ` | Cant: ${doc.CantidadComprada}` : ''}
                                    {doc.CostoEnvioTotal ? ` | Envió: $${doc.CostoEnvioTotal}` : ''}
                                  </TableCell>
                                  <TableCell align="center">
                                    <IconButton 
                                      onClick={() => handleSelectDoc(doc)}
                                      sx={{ color: 'var(--primary)' }}
                                      size="small"
                                    >
                                      <Eye size={16} />
                                    </IconButton>
                                  </TableCell>
                                </TableRow>
                              ))}
                              {documents.length === 0 && (
                                <TableRow>
                                  <TableCell colSpan={4} align="center" sx={{ color: 'var(--text-secondary)', py: 4 }}>
                                    No se encontraron registros en esta colección.
                                  </TableCell>
                                </TableRow>
                              )}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      )}
                      
                      <TablePagination
                        component="div"
                        count={docTotal}
                        page={docPage}
                        onPageChange={(e, newPage) => setDocPage(newPage)}
                        rowsPerPage={docRowsPerPage}
                        onRowsPerPageChange={(e) => {
                          setDocRowsPerPage(parseInt(e.target.value, 10));
                          setDocPage(0);
                        }}
                        rowsPerPageOptions={[5, 10, 20]}
                        labelRowsPerPage="Filas por pág:"
                        sx={{ color: 'var(--text-secondary)', '.MuiSvgIcon-root': { color: 'var(--text-secondary)' } }}
                      />
                    </Box>
                  )}

                  {/* Tab 1: Form Inputs */}
                  {tabIndex === 1 && features && (
                    <Box display="flex" flexDirection="column" gap={3}>
                      {selectedDocId && (
                        <Chip 
                          label={`Cargado desde Registro MongoDB (ID: ${selectedDocId.slice(-8)})`}
                          color="primary"
                          onDelete={() => setSelectedDocId('')}
                          sx={{ 
                            alignSelf: 'start', 
                            background: 'rgba(99, 102, 241, 0.12)', 
                            color: 'var(--primary)', 
                            border: '1px solid rgba(99, 102, 241, 0.2)',
                            fontWeight: 600
                          }}
                        />
                      )}
                      
                      <Grid container spacing={2}>
                        {/* Categorical Inputs */}
                        {features.categorical.map((cf) => (
                          <Grid item xs={12} sm={6} key={cf.name}>
                            <FormControl fullWidth size="small">
                              <InputLabel sx={{ color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
                                {cf.name.replace('_P1', ' (Prod 1)').replace('_P2', ' (Prod 2)')}
                              </InputLabel>
                              <Select
                                value={formInputs[cf.name] || ''}
                                label={cf.name}
                                onChange={(e) => handleInputChange(cf.name, e.target.value)}
                                sx={{ color: '#ffffff', '.MuiOutlinedInput-notchedOutline': { borderColor: 'var(--glass-border)' } }}
                              >
                                {cf.categories.map((cat) => (
                                  <MenuItem key={cat} value={cat}>{cat}</MenuItem>
                                ))}
                              </Select>
                            </FormControl>
                          </Grid>
                        ))}

                        {/* Numeric Inputs */}
                        {features.numeric.map((nf) => (
                          <Grid item xs={12} sm={6} key={nf.name}>
                            <TextField
                              fullWidth
                              size="small"
                              label={nf.name.replace('_P1', ' (Prod 1)').replace('_P2', ' (Prod 2)')}
                              type="number"
                              value={formInputs[nf.name] !== undefined ? formInputs[nf.name] : ''}
                              onChange={(e) => handleInputChange(nf.name, e.target.value === '' ? '' : Number(e.target.value))}
                              InputLabelProps={{ shrink: true }}
                              InputProps={{ sx: { color: '#ffffff', '.MuiOutlinedInput-notchedOutline': { borderColor: 'var(--glass-border)' } } }}
                              helperText={`Intervalo: [${nf.min}, ${nf.max}]`}
                              FormHelperTextProps={{ sx: { color: 'var(--text-muted)', fontSize: '0.65rem' } }}
                            />
                          </Grid>
                        ))}
                      </Grid>

                      {/* Run Inference Button */}
                      <Button
                        variant="contained"
                        onClick={handlePredict}
                        disabled={loadingPredict}
                        startIcon={loadingPredict ? <RefreshCw className="animate-spin" /> : <Play size={16} />}
                        sx={{ 
                          alignSelf: 'center', 
                          background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
                          fontWeight: 700, 
                          px: 4, 
                          py: 1.2, 
                          borderRadius: '30px', 
                          textTransform: 'none',
                          boxShadow: '0 4px 15px rgba(99, 102, 241, 0.4)',
                          '&:hover': {
                            boxShadow: '0 4px 25px rgba(99, 102, 241, 0.6)',
                          }
                        }}
                      >
                        {loadingPredict ? 'Procesando...' : 'Ejecutar Inferencia'}
                      </Button>
                    </Box>
                  )}
                </Box>
              )}
            </Paper>
          </Box>
        </Grid>

        {/* Right Output Results Column */}
        <Grid item xs={12} lg={5}>
          {loadingPredict ? (
            <Paper className="glass-panel" sx={{ p: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
              <CircularProgress sx={{ color: '#6366f1', mb: 3 }} />
              <Typography variant="h6" sx={{ color: '#ffffff', fontWeight: 600 }}>
                Corriendo Red Neuronal...
              </Typography>
              <Typography variant="caption" sx={{ color: 'var(--text-secondary)', mt: 1 }}>
                Ejecutando propagación matricial y cálculo SHAP.
              </Typography>
            </Paper>
          ) : results ? (
            <Box display="flex" flexDirection="column" gap={3}>
              {/* Output Probability Panel */}
              <Paper className="glass-panel" sx={{ p: 4 }}>
                <Typography variant="subtitle2" sx={{ color: 'var(--text-secondary)', fontWeight: 600, mb: 1, textTransform: 'uppercase', letterSpacing: 1 }}>
                  Resultado Predicho
                </Typography>
                <Typography variant="h3" sx={{ fontWeight: 800, color: '#ffffff', mb: 4, fontFamily: 'var(--font-title)', textShadow: '0 0 20px rgba(99, 102, 241, 0.3)' }}>
                  {results.prediction}
                </Typography>
                
                <Typography variant="subtitle2" sx={{ color: '#ffffff', fontWeight: 700, mb: 2 }}>
                  Probabilidades por Clase:
                </Typography>
                <Box display="flex" flexDirection="column" gap={2}>
                  {Object.entries(results.probabilities).map(([cls, prob]) => {
                    const isWinner = cls === results.prediction;
                    return (
                      <Box key={cls}>
                        <Box display="flex" justifyContent="space-between" sx={{ mb: 0.5 }}>
                          <Typography variant="body2" sx={{ color: isWinner ? '#ffffff' : 'var(--text-secondary)', fontWeight: isWinner ? 700 : 500 }}>
                            {cls}
                          </Typography>
                          <Typography variant="body2" sx={{ color: isWinner ? '#10b981' : 'var(--text-secondary)', fontWeight: 700 }}>
                            {(prob * 100).toFixed(1)}%
                          </Typography>
                        </Box>
                        <LinearProgress 
                          variant="determinate" 
                          value={prob * 100} 
                          sx={{ 
                            height: 6, 
                            borderRadius: '3px',
                            background: 'rgba(255,255,255,0.05)',
                            '.MuiLinearProgress-bar': {
                              background: isWinner 
                                ? 'linear-gradient(90deg, var(--primary), #10b981)'
                                : 'var(--text-muted)'
                            }
                          }}
                        />
                      </Box>
                    );
                  })}
                </Box>
              </Paper>

              {/* Explanations Panel */}
              <Paper className="glass-panel" sx={{ p: 4 }}>
                <Typography variant="h6" sx={{ color: '#ffffff', fontWeight: 700, mb: 1, fontFamily: 'var(--font-title)' }}>
                  Explicabilidad (Atribución SHAP)
                </Typography>
                <Typography variant="caption" sx={{ color: 'var(--text-secondary)', display: 'block', mb: 3 }}>
                  Muestra la contribución e impacto local de las variables clave en la decisión de la red neuronal.
                </Typography>

                <Box display="flex" flexDirection="column" gap={2.5}>
                  {results.explanations.slice(0, 7).map((exp, idx) => {
                    const isPositive = exp.impact >= 0;
                    const maxImpact = Math.max(...results.explanations.map(e => Math.abs(e.impact))) || 0.1;
                    const percent = Math.min(100, (Math.abs(exp.impact) / maxImpact) * 100);
                    
                    return (
                      <Box key={idx}>
                        <Box display="flex" justifyContent="space-between" sx={{ mb: 0.5 }}>
                          <Typography variant="body2" sx={{ color: '#ffffff', fontWeight: 600, fontSize: '0.85rem' }}>
                            {exp.feature} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>({exp.value})</span>
                          </Typography>
                          <Typography variant="caption" sx={{ color: isPositive ? '#10b981' : '#ef4444', fontWeight: 700 }}>
                            {isPositive ? '+' : ''}{(exp.impact * 100).toFixed(2)}%
                          </Typography>
                        </Box>
                        <Box display="flex" alignItems="center" gap={1}>
                          <Box sx={{ width: '50%', display: 'flex', justifyContent: 'flex-end', pr: 0.5 }}>
                            {!isPositive && (
                              <Box sx={{ width: `${percent}%`, height: 8, background: 'linear-gradient(270deg, #ef4444, rgba(239, 68, 68, 0.2))', borderRadius: '4px' }} />
                            )}
                          </Box>
                          <Box sx={{ width: '50%', display: 'flex', justifyContent: 'flex-start', pl: 0.5 }}>
                            {isPositive && (
                              <Box sx={{ width: `${percent}%`, height: 8, background: 'linear-gradient(90deg, #10b981, rgba(16, 185, 129, 0.2))', borderRadius: '4px' }} />
                            )}
                          </Box>
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              </Paper>
            </Box>
          ) : (
            <Paper className="glass-panel" sx={{ p: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.1)' }}>
              <AlertCircle size={40} color="var(--text-muted)" sx={{ mb: 2 }} />
              <Typography variant="subtitle1" sx={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                Esperando Inferencia
              </Typography>
              <Typography variant="caption" sx={{ color: 'var(--text-muted)', textAlign: 'center', px: 3, mt: 0.5 }}>
                Configure las características o seleccione un registro existente de MongoDB y haga clic en 'Ejecutar Inferencia' para ver los resultados.
              </Typography>
            </Paper>
          )}
        </Grid>
      </Grid>
    </Box>
  );
}
