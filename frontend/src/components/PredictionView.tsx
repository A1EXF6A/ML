import { useEffect, useState } from 'react';
import axios from 'axios';
import {
  Box, Grid, Paper, Typography, CircularProgress, FormControl, InputLabel,
  Select, MenuItem, Tabs, Tab, TextField, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TablePagination, LinearProgress, Chip,
  InputAdornment, IconButton, Tooltip, Switch, FormControlLabel, Divider
} from '@mui/material';
import { Play, Search, Eye, AlertCircle, RefreshCw, Edit3, List } from 'lucide-react';

interface ModelItem {
  key: string;
  display_name: string;
  collection: string;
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

interface FieldError {
  [key: string]: string;
}

export default function PredictionView() {
  // Config state
  const [models, setModels] = useState<ModelItem[]>([]);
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

  // Feature selection: Set of active feature names (included in prediction)
  const [activeFeatures, setActiveFeatures] = useState<Set<string>>(new Set());

  // Manual text mode for categorical features (free text instead of dropdown)
  const [manualCatMode, setManualCatMode] = useState<Set<string>>(new Set());

  // Validation errors
  const [fieldErrors, setFieldErrors] = useState<FieldError>({});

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
        const modelsRes = await axios.get('http://localhost:8000/models');

        setModels(modelsRes.data);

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

        // By default all features are active
        const allNames = new Set<string>([
          ...res.data.numeric.map((nf: NumericFeature) => nf.name),
          ...res.data.categorical.map((cf: CategoricalFeature) => cf.name)
        ]);
        setActiveFeatures(allNames);
        setManualCatMode(new Set());
        setFieldErrors({});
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
    setFieldErrors({});

    // Auto switch to manual tab for editing/reviewing or just predicting
    setTabIndex(1);
  };

  const handleInputChange = (name: string, value: any) => {
    setFormInputs(prev => ({
      ...prev,
      [name]: value
    }));

    // Validate numeric ranges on change
    if (features) {
      const nf = features.numeric.find(f => f.name === name);
      if (nf !== undefined) {
        const num = Number(value);
        if (value === '' || isNaN(num)) {
          setFieldErrors(prev => ({ ...prev, [name]: 'Ingrese un número válido' }));
        } else if (num < nf.min || num > nf.max) {
          setFieldErrors(prev => ({ ...prev, [name]: `Fuera de rango [${nf.min}, ${nf.max}]` }));
        } else {
          setFieldErrors(prev => {
            const next = { ...prev };
            delete next[name];
            return next;
          });
        }
      }
    }
  };

  const toggleFeature = (name: string) => {
    setActiveFeatures(prev => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      return next;
    });
  };

  const toggleManualMode = (name: string) => {
    setManualCatMode(prev => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      return next;
    });
  };

  const selectAllFeatures = () => {
    if (!features) return;
    const all = new Set<string>([
      ...features.numeric.map(nf => nf.name),
      ...features.categorical.map(cf => cf.name)
    ]);
    setActiveFeatures(all);
  };

  const clearAllFeatures = () => {
    setActiveFeatures(new Set());
  };

  const handlePredict = async () => {
    // Build filtered document using only active features
    const filteredDoc: Record<string, any> = {};
    for (const key of Object.keys(formInputs)) {
      if (activeFeatures.has(key)) {
        filteredDoc[key] = formInputs[key];
      }
    }

    // Check for validation errors on active numeric features
    const activeErrors = Object.keys(fieldErrors).filter(k => activeFeatures.has(k));
    if (activeErrors.length > 0) {
      return; // Don't predict if there are errors
    }

    try {
      setLoadingPredict(true);
      const res = await axios.post('http://localhost:8000/predict', {
        model_key: selectedModel,
        collection: selectedCol,
        document: filteredDoc,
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

  const activeCount = activeFeatures.size;
  const totalCount = features ? features.numeric.length + features.categorical.length : 0;
  const hasErrors = Object.keys(fieldErrors).some(k => activeFeatures.has(k));

  return (
    <Box sx={{ animation: 'fadeIn 0.5s ease', pb: 5 }}>
      <Typography variant="h4" sx={{ fontFamily: 'var(--font-title)', fontWeight: 700, mb: 4, color: '#ffffff' }}>
        Inferencia y Predicción
      </Typography>
      <Grid container spacing={4}>
        {/* Left Input Configuration Column */}
        <Grid size={{ xs: 12, lg: 7 }}>
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              gap: 3
            }}>
            {/* Step 1: Selector */}
            <Paper className="glass-panel" sx={{ p: 3 }}>
              <Typography variant="subtitle1" sx={{ color: '#ffffff', fontWeight: 700, mb: 2, fontFamily: 'var(--font-title)' }}>
                1. Selección de Modelo y Colección
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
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
                <Grid size={{ xs: 12, sm: 6 }}>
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
                onChange={(_e, val) => setTabIndex(val)}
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
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    p: 5
                  }}>
                  <CircularProgress size={30} sx={{ color: '#6366f1' }} />
                </Box>
              ) : (
                <Box sx={{ p: 3 }}>
                  {/* Tab 0: Document Table */}
                  {tabIndex === 0 && (
                    <Box
                      sx={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 2
                      }}>
                      <Box
                        sx={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: 2,
                          alignItems: "center"
                        }}>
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
                          slotProps={{
                            input: {
                              endAdornment: (
                                <InputAdornment position="end">
                                  <IconButton onClick={fetchDocuments} edge="end" sx={{ color: 'var(--text-secondary)' }}>
                                    <Search size={16} />
                                  </IconButton>
                                </InputAdornment>
                              ),
                              sx: { color: '#ffffff', '.MuiOutlinedInput-notchedOutline': { borderColor: 'var(--glass-border)' } }
                            }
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
                        <Box
                          sx={{
                            display: "flex",
                            justifyContent: "center",
                            p: 5
                          }}>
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
                        onPageChange={(_e, newPage) => setDocPage(newPage)}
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

                  {/* Tab 1: Form Inputs with Feature Selection */}
                  {tabIndex === 1 && features && (
                    <Box
                      sx={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 3
                      }}>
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

                      {/* Feature Selection Header */}
                      <Box
                        sx={{
                          background: 'rgba(99,102,241,0.07)',
                          border: '1px solid rgba(99,102,241,0.18)',
                          borderRadius: '10px',
                          p: 2
                        }}
                      >
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            mb: 1
                          }}>
                          <Typography variant="subtitle2" sx={{ color: '#ffffff', fontWeight: 700 }}>
                            Selección de Características
                          </Typography>
                          <Box
                            sx={{
                              display: "flex",
                              gap: 1
                            }}>
                            <Chip
                              label={`${activeCount} / ${totalCount} activas`}
                              size="small"
                              sx={{
                                background: activeCount === totalCount ? 'rgba(16,185,129,0.15)' : 'rgba(99,102,241,0.15)',
                                color: activeCount === totalCount ? '#10b981' : 'var(--primary)',
                                fontWeight: 700,
                                fontSize: '0.72rem'
                              }}
                            />
                            <Button
                              size="small"
                              variant="text"
                              onClick={selectAllFeatures}
                              sx={{ color: '#10b981', textTransform: 'none', fontSize: '0.72rem', minWidth: 0, px: 1 }}
                            >
                              Todas
                            </Button>
                            <Button
                              size="small"
                              variant="text"
                              onClick={clearAllFeatures}
                              sx={{ color: '#ef4444', textTransform: 'none', fontSize: '0.72rem', minWidth: 0, px: 1 }}
                            >
                              Ninguna
                            </Button>
                          </Box>
                        </Box>
                        <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                          Activa o desactiva las características que deseas incluir en la predicción. Las desactivadas se excluirán del modelo.
                        </Typography>
                      </Box>

                      {/* Categorical Features Section */}
                      {features.categorical.length > 0 && (
                        <Box>
                          <Typography variant="caption" sx={{ color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, mb: 1.5, display: 'block' }}>
                            Variables Categóricas
                          </Typography>
                          <Grid container spacing={2}>
                            {features.categorical.map((cf) => {
                              const isActive = activeFeatures.has(cf.name);
                              const isManual = manualCatMode.has(cf.name);
                              const label = cf.name.replace('_P1', ' (Prod 1)').replace('_P2', ' (Prod 2)');
                              return (
                                <Grid size={{ xs: 12, sm: 6 }} key={cf.name}>
                                  <Box
                                    sx={{
                                      border: `1px solid ${isActive ? 'rgba(99,102,241,0.3)' : 'rgba(255,255,255,0.06)'}`,
                                      borderRadius: '8px',
                                      p: 1.5,
                                      background: isActive ? 'rgba(99,102,241,0.05)' : 'rgba(0,0,0,0.15)',
                                      transition: 'all 0.2s ease',
                                      opacity: isActive ? 1 : 0.55
                                    }}
                                  >
                                    {/* Toggle header row */}
                                    <Box
                                      sx={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        mb: isActive ? 1 : 0
                                      }}>
                                      <FormControlLabel
                                        control={
                                          <Switch
                                            checked={isActive}
                                            onChange={() => toggleFeature(cf.name)}
                                            size="small"
                                            sx={{
                                              '& .MuiSwitch-switchBase.Mui-checked': { color: 'var(--primary)' },
                                              '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { backgroundColor: 'var(--primary)' }
                                            }}
                                          />
                                        }
                                        label={
                                          <Typography variant="caption" sx={{ color: isActive ? '#ffffff' : 'var(--text-muted)', fontWeight: 600 }}>
                                            {label}
                                          </Typography>
                                        }
                                        sx={{ m: 0 }}
                                      />
                                      {isActive && (
                                        <Tooltip title={isManual ? 'Cambiar a lista desplegable' : 'Escribir valor manualmente'}>
                                          <IconButton
                                            size="small"
                                            onClick={() => toggleManualMode(cf.name)}
                                            sx={{ color: isManual ? 'var(--primary)' : 'var(--text-muted)', p: 0.3 }}
                                          >
                                            {isManual ? <List size={14} /> : <Edit3 size={14} />}
                                          </IconButton>
                                        </Tooltip>
                                      )}
                                    </Box>

                                    {/* Input field (only when active) */}
                                    {isActive && (
                                      isManual ? (
                                        <TextField
                                          fullWidth
                                          size="small"
                                          placeholder={`Escribir valor...`}
                                          value={formInputs[cf.name] || ''}
                                          onChange={(e) => handleInputChange(cf.name, e.target.value)}
                                          helperText={`Categorías válidas: ${cf.categories.slice(0, 4).join(', ')}${cf.categories.length > 4 ? '...' : ''}`}
                                          slotProps={{
                                            input: { sx: { color: '#ffffff', fontSize: '0.82rem', '.MuiOutlinedInput-notchedOutline': { borderColor: 'var(--glass-border)' } } },
                                            formHelperText: { sx: { color: 'var(--text-muted)', fontSize: '0.62rem' } }
                                          }}
                                        />
                                      ) : (
                                        <FormControl fullWidth size="small">
                                          <Select
                                            value={formInputs[cf.name] || ''}
                                            onChange={(e) => handleInputChange(cf.name, e.target.value)}
                                            sx={{ color: '#ffffff', fontSize: '0.82rem', '.MuiOutlinedInput-notchedOutline': { borderColor: 'var(--glass-border)' } }}
                                          >
                                            {cf.categories.map((cat) => (
                                              <MenuItem key={cat} value={cat}>{cat}</MenuItem>
                                            ))}
                                          </Select>
                                        </FormControl>
                                      )
                                    )}
                                  </Box>
                                </Grid>
                              );
                            })}
                          </Grid>
                        </Box>
                      )}

                      <Divider sx={{ borderColor: 'rgba(255,255,255,0.07)' }} />

                      {/* Numeric Features Section */}
                      {features.numeric.length > 0 && (
                        <Box>
                          <Typography variant="caption" sx={{ color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, mb: 1.5, display: 'block' }}>
                            Variables Numéricas
                          </Typography>
                          <Grid container spacing={2}>
                            {features.numeric.map((nf) => {
                              const isActive = activeFeatures.has(nf.name);
                              const label = nf.name.replace('_P1', ' (Prod 1)').replace('_P2', ' (Prod 2)');
                              const hasError = !!fieldErrors[nf.name] && isActive;
                              return (
                                <Grid size={{ xs: 12, sm: 6 }} key={nf.name}>
                                  <Box
                                    sx={{
                                      border: `1px solid ${hasError ? 'rgba(239,68,68,0.4)' : isActive ? 'rgba(99,102,241,0.3)' : 'rgba(255,255,255,0.06)'}`,
                                      borderRadius: '8px',
                                      p: 1.5,
                                      background: hasError ? 'rgba(239,68,68,0.04)' : isActive ? 'rgba(99,102,241,0.05)' : 'rgba(0,0,0,0.15)',
                                      transition: 'all 0.2s ease',
                                      opacity: isActive ? 1 : 0.55
                                    }}
                                  >
                                    <Box
                                      sx={{
                                        display: "flex",
                                        alignItems: "center",
                                        mb: isActive ? 1 : 0
                                      }}>
                                      <FormControlLabel
                                        control={
                                          <Switch
                                            checked={isActive}
                                            onChange={() => toggleFeature(nf.name)}
                                            size="small"
                                            sx={{
                                              '& .MuiSwitch-switchBase.Mui-checked': { color: 'var(--primary)' },
                                              '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { backgroundColor: 'var(--primary)' }
                                            }}
                                          />
                                        }
                                        label={
                                          <Typography variant="caption" sx={{ color: isActive ? '#ffffff' : 'var(--text-muted)', fontWeight: 600 }}>
                                            {label}
                                          </Typography>
                                        }
                                        sx={{ m: 0 }}
                                      />
                                    </Box>

                                    {isActive && (
                                      <TextField
                                        fullWidth
                                        size="small"
                                        type="number"
                                        value={formInputs[nf.name] !== undefined ? formInputs[nf.name] : ''}
                                        onChange={(e) => handleInputChange(nf.name, e.target.value === '' ? '' : Number(e.target.value))}
                                        error={hasError}
                                        helperText={hasError ? fieldErrors[nf.name] : `Intervalo: [${nf.min}, ${nf.max}]  |  Media: ${nf.mean}`}
                                        slotProps={{
                                          input: { sx: { color: '#ffffff', fontSize: '0.82rem', '.MuiOutlinedInput-notchedOutline': { borderColor: hasError ? '#ef4444' : 'var(--glass-border)' } } },
                                          inputLabel: { shrink: true },
                                          formHelperText: { sx: { color: hasError ? '#ef4444' : 'var(--text-muted)', fontSize: '0.62rem' } }
                                        }}
                                      />
                                    )}
                                  </Box>
                                </Grid>
                              );
                            })}
                          </Grid>
                        </Box>
                      )}

                      {/* Run Inference Button */}
                      <Box
                        sx={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: 1,
                          mt: 1
                        }}>
                        {hasErrors && (
                          <Typography variant="caption" sx={{ color: '#ef4444', fontWeight: 600 }}>
                            ⚠ Corrija los errores de validación antes de predecir.
                          </Typography>
                        )}
                        {activeCount === 0 && (
                          <Typography variant="caption" sx={{ color: '#f59e0b', fontWeight: 600 }}>
                            ⚠ Seleccione al menos una característica para predecir.
                          </Typography>
                        )}
                        <Button
                          variant="contained"
                          onClick={handlePredict}
                          disabled={loadingPredict || hasErrors || activeCount === 0}
                          startIcon={loadingPredict ? <RefreshCw className="animate-spin" /> : <Play size={16} />}
                          sx={{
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
                          {loadingPredict ? 'Procesando...' : `Ejecutar Inferencia (${activeCount} vars)`}
                        </Button>
                      </Box>
                    </Box>
                  )}
                </Box>
              )}
            </Paper>
          </Box>
        </Grid>

        {/* Right Output Results Column */}
        <Grid size={{ xs: 12, lg: 5 }}>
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
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                gap: 3
              }}>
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
                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 2
                  }}>
                  {Object.entries(results.probabilities).map(([cls, prob]) => {
                    const isWinner = cls === results.prediction;
                    return (
                      <Box key={cls}>
                        <Box
                          sx={{
                            display: "flex",
                            justifyContent: "space-between",
                            mb: 0.5
                          }}>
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

                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 2.5
                  }}>
                  {results.explanations.slice(0, 7).map((exp, idx) => {
                    const isPositive = exp.impact >= 0;
                    const maxImpact = Math.max(...results.explanations.map((e: any) => Math.abs(e.impact))) || 0.1;
                    const percent = Math.min(100, (Math.abs(exp.impact) / maxImpact) * 100);

                    return (
                      <Box key={idx}>
                        <Box
                          sx={{
                            display: "flex",
                            justifyContent: "space-between",
                            mb: 0.5
                          }}>
                          <Typography variant="body2" sx={{ color: '#ffffff', fontWeight: 600, fontSize: '0.85rem' }}>
                            {exp.feature} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>({exp.value})</span>
                          </Typography>
                          <Typography variant="caption" sx={{ color: isPositive ? '#10b981' : '#ef4444', fontWeight: 700 }}>
                            {isPositive ? '+' : ''}{(exp.impact * 100).toFixed(2)}%
                          </Typography>
                        </Box>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 1
                          }}>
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
              <AlertCircle size={40} color="var(--text-muted)" />
              <Typography variant="subtitle1" sx={{ color: 'var(--text-secondary)', fontWeight: 600, mt: 2 }}>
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
