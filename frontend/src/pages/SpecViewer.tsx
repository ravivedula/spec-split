import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  CircularProgress,
  Alert,
  Paper,
  Chip,
  Divider,
  Stack,
  IconButton,
  Tooltip,
  LinearProgress,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { getSpecification, getSpecificationStatus, getPdfUrl } from '../services/api';
import { SpecificationDetail, Requirement } from '../types';
import RequirementsTree from '../components/RequirementsTree';
import PdfViewer from '../components/PdfViewer';

export default function SpecViewer() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [spec, setSpec] = useState<SpecificationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<string>('');

  const [selectedReq, setSelectedReq] = useState<Requirement | null>(null);
  const [highlightPage, setHighlightPage] = useState<number | undefined>();
  const [highlightText, setHighlightText] = useState<string | undefined>();

  const loadSpec = useCallback(async () => {
    if (!id) return;
    try {
      const data = await getSpecification(id);
      setSpec(data);
      if (data.status === 'completed') {
        setProcessing(false);
        setLoading(false);
      } else if (data.status === 'error') {
        setError(data.error_message || 'Processing failed');
        setProcessing(false);
        setLoading(false);
      } else {
        setProcessing(true);
        setLoading(false);
      }
    } catch {
      setError('Failed to load specification');
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadSpec();
  }, [loadSpec]);

  useEffect(() => {
    if (!processing || !id) return;

    const interval = setInterval(async () => {
      try {
        const status = await getSpecificationStatus(id);
        setProgress(status.progress || '');
        if (status.status === 'completed') {
          setProcessing(false);
          await loadSpec();
        } else if (status.status === 'error') {
          setError(status.error_message || 'Processing failed');
          setProcessing(false);
        }
      } catch {
        // retry
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [processing, id, loadSpec]);

  const handleSelectRequirement = (req: Requirement) => {
    setSelectedReq(req);
    setHighlightPage(req.page_number);
    setHighlightText(req.source_text);
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 4, maxWidth: 600, mx: 'auto' }}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  if (processing) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1 }}>
        <Paper sx={{ p: 5, textAlign: 'center', maxWidth: 450 }}>
          <CircularProgress size={48} sx={{ mb: 3 }} />
          <Typography variant="h6" gutterBottom>
            Processing Specification
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {progress || 'Initializing...'}
          </Typography>
          <LinearProgress sx={{ borderRadius: 1 }} />
        </Paper>
      </Box>
    );
  }

  if (!spec) return null;

  const pdfUrl = getPdfUrl(id!);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, height: '100%', overflow: 'hidden' }}>
      {/* Header bar */}
      <Paper
        square
        elevation={0}
        sx={{ px: 2, py: 1, borderBottom: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 1.5, flexShrink: 0 }}
      >
        <Tooltip title="Back to home">
          <IconButton size="small" onClick={() => navigate('/')}>
            <ArrowBackIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, flex: 1 }}>
          {spec.name}
        </Typography>
        <Stack direction="row" spacing={1} alignItems="center">
          <Chip
            icon={<CheckCircleIcon />}
            label={`${spec.requirement_count} requirements`}
            color="success"
            size="small"
            variant="outlined"
          />
        </Stack>
      </Paper>

      {/* Split view — each pane scrolls independently */}
      <Box sx={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {/* Left: Requirements Tree — own scrollbar */}
        <Paper
          square
          elevation={0}
          sx={{
            width: '40%',
            minWidth: 340,
            maxWidth: 550,
            borderRight: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <RequirementsTree
            tree={spec.requirement_tree}
            selectedReqId={selectedReq?.req_id ?? null}
            onSelectRequirement={handleSelectRequirement}
          />
        </Paper>

        {/* Right: PDF Viewer — own scrollbar */}
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
          <PdfViewer
            pdfUrl={pdfUrl}
            highlightPage={highlightPage}
            highlightText={highlightText}
          />
        </Box>
      </Box>

      {/* Bottom detail panel for selected requirement */}
      {selectedReq && (
        <>
          <Divider />
          <Paper
            square
            elevation={0}
            sx={{ p: 2, maxHeight: 140, overflow: 'auto', bgcolor: 'grey.50', flexShrink: 0 }}
          >
            <Stack direction="row" spacing={2} alignItems="flex-start">
              <Chip
                label={selectedReq.req_id}
                color="primary"
                size="small"
                sx={{ fontFamily: 'monospace', fontWeight: 700 }}
              />
              <Box sx={{ flex: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                  {selectedReq.section_number} {selectedReq.section_title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {selectedReq.description}
                </Typography>
              </Box>
              <Chip
                label={`Page ${selectedReq.page_number}`}
                size="small"
                variant="outlined"
              />
            </Stack>
          </Paper>
        </>
      )}
    </Box>
  );
}
