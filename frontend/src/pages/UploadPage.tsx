import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  Button,
  Box,
  LinearProgress,
  Alert,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Chip,
  IconButton,
  Stack,
  Divider,
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import DeleteIcon from '@mui/icons-material/Delete';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import HourglassTopIcon from '@mui/icons-material/HourglassTop';
import { uploadPdf, listSpecifications, deleteSpecification } from '../services/api';
import { Specification } from '../types';

export default function UploadPage() {
  const navigate = useNavigate();
  const [specs, setSpecs] = useState<Specification[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const loadSpecs = useCallback(async () => {
    try {
      const data = await listSpecifications();
      setSpecs(data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadSpecs();
    const interval = setInterval(loadSpecs, 3000);
    return () => clearInterval(interval);
  }, [loadSpecs]);

  const handleUpload = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please upload a PDF file');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const spec = await uploadPdf(file);
      await loadSpecs();
      navigate(`/spec/${spec.id}`);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleUpload(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files[0];
    if (file) handleUpload(file);
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await deleteSpecification(id);
    await loadSpecs();
  };

  const statusChip = (status: string) => {
    switch (status) {
      case 'completed':
        return <Chip icon={<CheckCircleIcon />} label="Ready" color="success" size="small" />;
      case 'error':
        return <Chip icon={<ErrorIcon />} label="Error" color="error" size="small" />;
      default:
        return <Chip icon={<HourglassTopIcon />} label="Processing" color="warning" size="small" />;
    }
  };

  return (
    <Container maxWidth="md" sx={{ py: 5 }}>
      <Box sx={{ textAlign: 'center', mb: 5 }}>
        <Typography variant="h4" gutterBottom color="primary">
          Hardware Specification Parser
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Upload a specification PDF to extract granular hardware requirements for RTL design
        </Typography>
      </Box>

      <Paper
        onDrop={handleDrop}
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        sx={{
          p: 5,
          textAlign: 'center',
          border: '2px dashed',
          borderColor: dragActive ? 'primary.main' : 'grey.300',
          bgcolor: dragActive ? 'action.hover' : 'background.paper',
          transition: 'all 0.2s ease',
          cursor: 'pointer',
          '&:hover': { borderColor: 'primary.light', bgcolor: 'action.hover' },
        }}
        onClick={() => document.getElementById('file-input')?.click()}
      >
        <input
          id="file-input"
          type="file"
          accept=".pdf"
          hidden
          onChange={handleFileInput}
        />
        <CloudUploadIcon sx={{ fontSize: 56, color: 'primary.light', mb: 2 }} />
        <Typography variant="h6" gutterBottom>
          Drop a specification PDF here
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          or click to browse files
        </Typography>
        <Button variant="contained" disabled={uploading} startIcon={<CloudUploadIcon />}>
          Select PDF
        </Button>
        {uploading && <LinearProgress sx={{ mt: 2 }} />}
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mt: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {specs.length > 0 && (
        <Paper sx={{ mt: 4 }}>
          <Box sx={{ p: 2 }}>
            <Typography variant="h6">Previous Specifications</Typography>
          </Box>
          <Divider />
          <List disablePadding>
            {specs.map((spec, idx) => (
              <React.Fragment key={spec.id}>
                {idx > 0 && <Divider />}
                <ListItem
                  disablePadding
                  secondaryAction={
                    <IconButton edge="end" onClick={(e) => handleDelete(e, spec.id)} size="small">
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  }
                >
                  <ListItemButton onClick={() => navigate(`/spec/${spec.id}`)}>
                    <ListItemIcon>
                      <PictureAsPdfIcon color="error" />
                    </ListItemIcon>
                    <ListItemText
                      primary={spec.name}
                      secondary={
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                          {statusChip(spec.status)}
                          {spec.requirement_count > 0 && (
                            <Typography variant="caption" color="text.secondary">
                              {spec.requirement_count} requirements
                            </Typography>
                          )}
                        </Stack>
                      }
                    />
                  </ListItemButton>
                </ListItem>
              </React.Fragment>
            ))}
          </List>
        </Paper>
      )}
    </Container>
  );
}
