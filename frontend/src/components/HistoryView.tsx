import { useEffect, useState } from 'react';
import axios from 'axios';
import { 
  Box, Paper, Typography, CircularProgress, TextField, FormControl, 
  InputLabel, Select, MenuItem, Table, TableBody, TableCell, TableContainer, 
  TableHead, TableRow, TablePagination, Button, InputAdornment, IconButton, Chip 
} from '@mui/material';
import { Search, Download, FileSpreadsheet } from 'lucide-react';

interface HistoryItem {
  _id: string;
  timestamp: string;
  model_key: string;
  display_name: string;
  collection: string;
  prediction: string;
  probabilities: Record<string, number>;
  is_manual: boolean;
}

export default function HistoryView() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modelFilter, setModelFilter] = useState('');
  const [modelsList, setModelsList] = useState<any[]>([]);

  // Fetch model options for dropdown
  useEffect(() => {
    const fetchModels = async () => {
      try {
        const res = await axios.get('http://localhost:8000/models');
        setModelsList(res.data);
      } catch (error) {
        console.error('Error loading models for filter:', error);
      }
    };
    fetchModels();
  }, []);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const params: any = {
        page: page + 1,
        limit: rowsPerPage
      };
      if (modelFilter) params.model_key = modelFilter;
      if (search) params.search = search;
      
      const res = await axios.get('http://localhost:8000/history', { params });
      setHistory(res.data.history);
      setTotal(res.data.total);
    } catch (error) {
      console.error('Error fetching prediction history:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [page, rowsPerPage, modelFilter]);

  const handleExport = (format: 'csv' | 'excel') => {
    let url = `http://localhost:8000/history/export/${format}`;
    const queryParts = [];
    if (modelFilter) queryParts.push(`model_key=${modelFilter}`);
    if (search) queryParts.push(`search=${search}`);
    if (queryParts.length > 0) {
      url += `?${queryParts.join('&')}`;
    }
    // Open in new window or trigger download
    window.open(url, '_blank');
  };

  return (
    <Box sx={{ animation: 'fadeIn 0.5s ease', pb: 5 }}>
      <Typography variant="h4" sx={{ fontFamily: 'var(--font-title)', fontWeight: 700, mb: 4, color: '#ffffff' }}>
        Historial de Predicciones
      </Typography>
      <Paper className="glass-panel" sx={{ p: 3, mb: 4 }}>
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            gap: 2,
            alignItems: "center"
          }}>
          {/* Search */}
          <TextField
            size="small"
            placeholder="Buscar por predicción, producto, marca, ciudad..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchHistory()}
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton onClick={fetchHistory} edge="end" sx={{ color: 'var(--text-secondary)' }}>
                      <Search size={16} />
                    </IconButton>
                  </InputAdornment>
                ),
                sx: { color: '#ffffff', '.MuiOutlinedInput-notchedOutline': { borderColor: 'var(--glass-border)' } }
              }
            }}
            sx={{ flexGrow: 1, minWidth: 250 }}
          />

          {/* Model Filter */}
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel id="filter-model-label" sx={{ color: 'var(--text-secondary)' }}>Filtrar por Modelo</InputLabel>
            <Select
              labelId="filter-model-label"
              value={modelFilter}
              label="Filtrar por Modelo"
              onChange={(e) => { setModelFilter(e.target.value); setPage(0); }}
              sx={{ color: '#ffffff', '.MuiOutlinedInput-notchedOutline': { borderColor: 'var(--glass-border)' } }}
            >
              <MenuItem value="">Todos los Modelos</MenuItem>
              {modelsList.map(m => (
                <MenuItem key={m.key} value={m.key}>{m.display_name}</MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* Actions */}
          <Button
            variant="outlined"
            onClick={fetchHistory}
            sx={{ color: '#ffffff', borderColor: 'var(--glass-border)', textTransform: 'none' }}
          >
            Actualizar
          </Button>

          {/* Export CSV */}
          <Button
            variant="contained"
            color="primary"
            startIcon={<Download size={16} />}
            onClick={() => handleExport('csv')}
            sx={{ 
              background: 'rgba(99, 102, 241, 0.12)', 
              color: 'var(--primary)', 
              border: '1px solid rgba(99, 102, 241, 0.2)',
              textTransform: 'none',
              fontWeight: 600,
              '&:hover': {
                background: 'rgba(99, 102, 241, 0.25)',
              }
            }}
          >
            Exportar CSV
          </Button>

          {/* Export Excel */}
          <Button
            variant="contained"
            color="success"
            startIcon={<FileSpreadsheet size={16} />}
            onClick={() => handleExport('excel')}
            sx={{ 
              background: 'rgba(16, 185, 129, 0.12)', 
              color: '#10b981', 
              border: '1px solid rgba(16, 185, 129, 0.2)',
              textTransform: 'none',
              fontWeight: 600,
              '&:hover': {
                background: 'rgba(16, 185, 129, 0.25)',
              }
            }}
          >
            Exportar Excel
          </Button>
        </Box>
      </Paper>
      {loading ? (
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            minHeight: "40vh"
          }}>
          <CircularProgress sx={{ color: '#6366f1' }} />
        </Box>
      ) : (
        <Paper className="glass-panel" sx={{ overflow: 'hidden' }}>
          <TableContainer sx={{ maxHeight: '60vh' }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Fecha (UTC)</TableCell>
                  <TableCell sx={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Modelo</TableCell>
                  <TableCell sx={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Colección</TableCell>
                  <TableCell sx={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Origen</TableCell>
                  <TableCell sx={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Predicción</TableCell>
                  <TableCell sx={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Confianza</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {history.map((item) => {
                  const dateStr = new Date(item.timestamp).toLocaleString();
                  const maxProb = Math.max(...Object.values(item.probabilities).map(Number));
                  
                  return (
                    <TableRow key={item._id} hover sx={{ '& td': { borderBottom: '1px solid rgba(255,255,255,0.04)' } }}>
                      <TableCell sx={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{dateStr}</TableCell>
                      <TableCell sx={{ color: '#ffffff', fontWeight: 600 }}>{item.display_name}</TableCell>
                      <TableCell sx={{ color: 'var(--text-secondary)' }}>{item.collection}</TableCell>
                      <TableCell>
                        <Chip 
                          label={item.is_manual ? 'Manual' : 'Existente'} 
                          size="small"
                          sx={{ 
                            height: 20, 
                            fontSize: '0.7rem', 
                            background: item.is_manual ? 'rgba(245, 158, 11, 0.12)' : 'rgba(14, 165, 233, 0.12)',
                            color: item.is_manual ? '#f59e0b' : '#0ea5e9',
                            border: item.is_manual ? '1px solid rgba(245, 158, 11, 0.2)' : '1px solid rgba(14, 165, 233, 0.2)',
                            fontWeight: 600
                          }}
                        />
                      </TableCell>
                      <TableCell sx={{ color: '#ffffff', fontWeight: 700 }}>{item.prediction}</TableCell>
                      <TableCell sx={{ color: '#10b981', fontWeight: 700 }}>{(maxProb * 100).toFixed(1)}%</TableCell>
                    </TableRow>
                  );
                })}
                {history.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ color: 'var(--text-secondary)', py: 6 }}>
                      No hay registros en el historial de predicciones.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={total}
            page={page}
            onPageChange={(e, newPage) => setPage(newPage)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(parseInt(e.target.value, 10));
              setPage(0);
            }}
            rowsPerPageOptions={[10, 20, 50]}
            labelRowsPerPage="Filas por pág:"
            sx={{ color: 'var(--text-secondary)', '.MuiSvgIcon-root': { color: 'var(--text-secondary)' } }}
          />
        </Paper>
      )}
    </Box>
  );
}
