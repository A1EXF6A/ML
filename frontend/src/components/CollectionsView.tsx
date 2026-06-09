import { useEffect, useState } from 'react';
import axios from 'axios';
import { 
  Box, Grid, Paper, Typography, CircularProgress, List, ListItem, ListItemButton, 
  ListItemIcon, ListItemText, Table, TableBody, TableCell, TableContainer, TableHead, 
  TableRow, Chip 
} from '@mui/material';
import { Database, FileCode2, Binary, Tags, Layers } from 'lucide-react';

interface CollectionItem {
  name: string;
  count: number;
}

interface FieldSchema {
  name: string;
  type: string;
  sample_val: string;
}

interface SchemaDetails {
  collection: string;
  fields: FieldSchema[];
  numeric_count: number;
  categorical_count: number;
  total_documents: number;
}

export default function CollectionsView() {
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [selectedCol, setSelectedCol] = useState<string>('');
  const [schema, setSchema] = useState<SchemaDetails | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingSchema, setLoadingSchema] = useState(false);

  useEffect(() => {
    const fetchCollections = async () => {
      try {
        setLoadingList(true);
        const res = await axios.get('http://localhost:8000/collections');
        // Sort collections by name
        const sorted = res.data.sort((a: any, b: any) => a.name.localeCompare(b.name));
        setCollections(sorted);
        if (sorted.length > 0) {
          setSelectedCol(sorted[0].name);
        }
      } catch (error) {
        console.error('Error fetching collections:', error);
      } finally {
        setLoadingList(false);
      }
    };
    fetchCollections();
  }, []);

  useEffect(() => {
    if (!selectedCol) return;
    
    const fetchSchema = async () => {
      try {
        setLoadingSchema(true);
        const res = await axios.get(`http://localhost:8000/collections/${selectedCol}/schema`);
        setSchema(res.data);
      } catch (error) {
        console.error('Error fetching collection schema:', error);
        setSchema(null);
      } finally {
        setLoadingSchema(false);
      }
    };
    fetchSchema();
  }, [selectedCol]);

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
        Estructura de Datos (MongoDB)
      </Typography>
      <Grid container spacing={4}>
        {/* Left Side: Collections List */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper className="glass-panel" sx={{ p: 2, background: 'var(--glass-bg)', maxHeight: '70vh', overflowY: 'auto' }}>
            <Typography variant="h6" sx={{ color: '#ffffff', fontWeight: 700, p: 2, borderBottom: '1px solid rgba(255,255,255,0.08)', fontFamily: 'var(--font-title)' }}>
              Colecciones Disponibles
            </Typography>
            <List sx={{ mt: 1 }}>
              {collections.map((col) => (
                <ListItem disablePadding key={col.name} sx={{ mb: 1 }}>
                  <ListItemButton 
                    selected={selectedCol === col.name}
                    onClick={() => setSelectedCol(col.name)}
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
                      <Database size={20} color={selectedCol === col.name ? '#6366f1' : '#9ca3af'} />
                    </ListItemIcon>
                    <ListItemText
                      primary={col.name}
                      secondary={`${col.count.toLocaleString()} documentos`}
                      slotProps={{
                        primary: { sx: { color: '#ffffff', fontWeight: 600, fontSize: '0.95rem' } },
                        secondary: { sx: { color: 'var(--text-secondary)', fontSize: '0.8rem' } }
                      }}
                    />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          </Paper>
        </Grid>

        {/* Right Side: Schema Details */}
        <Grid size={{ xs: 12, md: 8 }}>
          {loadingSchema ? (
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                minHeight: "50vh"
              }}>
              <CircularProgress sx={{ color: '#6366f1' }} />
            </Box>
          ) : schema ? (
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
                      }}><Layers size={22} color="#6366f1" /></Box>
                    <Typography variant="h5" sx={{ fontWeight: 800, color: '#ffffff', fontFamily: 'var(--font-title)' }}>
                      {schema.fields.length}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                      Campos Totales Detectados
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
                      }}><Binary size={22} color="#0ea5e9" /></Box>
                    <Typography variant="h5" sx={{ fontWeight: 800, color: '#ffffff', fontFamily: 'var(--font-title)' }}>
                      {schema.numeric_count}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                      Campos Numéricos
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
                      }}><Tags size={22} color="#10b981" /></Box>
                    <Typography variant="h5" sx={{ fontWeight: 800, color: '#ffffff', fontFamily: 'var(--font-title)' }}>
                      {schema.categorical_count}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                      Campos Categóricos
                    </Typography>
                  </Paper>
                </Grid>
              </Grid>

              {/* Fields Table */}
              <Paper className="glass-panel" sx={{ p: 3, maxHeight: '55vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <Typography variant="h6" sx={{ color: '#ffffff', fontWeight: 700, mb: 2, fontFamily: 'var(--font-title)' }}>
                  Diccionario de Datos: {selectedCol}
                </Typography>
                <TableContainer sx={{ flexGrow: 1, maxHeight: '42vh', overflowY: 'auto' }}>
                  <Table stickyHeader size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Campo</TableCell>
                        <TableCell sx={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Tipo</TableCell>
                        <TableCell sx={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Muestra de Valor</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {schema.fields.map((field) => (
                        <TableRow 
                          key={field.name}
                          sx={{ 
                            '&:hover': { background: 'rgba(255,255,255,0.02)' },
                            '& td': { borderBottom: '1px solid rgba(255,255,255,0.04)' }
                          }}
                        >
                          <TableCell sx={{ color: '#ffffff', fontWeight: 500, fontFamily: 'monospace', fontSize: '0.85rem' }}>
                            {field.name}
                          </TableCell>
                          <TableCell>
                            <Chip 
                              label={field.type === 'numeric' ? 'Numérico' : 'Categórico'} 
                              size="small"
                              icon={field.type === 'numeric' ? <Binary size={12} /> : <FileCode2 size={12} />}
                              sx={{ 
                                background: field.type === 'numeric' ? 'rgba(14, 165, 233, 0.12)' : 'rgba(16, 185, 129, 0.12)', 
                                color: field.type === 'numeric' ? '#0ea5e9' : '#10b981',
                                border: field.type === 'numeric' ? '1px solid rgba(14, 165, 233, 0.2)' : '1px solid rgba(16, 185, 129, 0.2)',
                                fontWeight: 600,
                                fontSize: '0.75rem'
                              }}
                            />
                          </TableCell>
                          <TableCell sx={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                            {field.sample_val}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </Box>
          ) : (
            <Paper className="glass-panel" sx={{ p: 4, textAlign: 'center' }}>
              <Typography sx={{ color: 'var(--text-secondary)' }}>Seleccione una colección para ver su esquema.</Typography>
            </Paper>
          )}
        </Grid>
      </Grid>
    </Box>
  );
}
