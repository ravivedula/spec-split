import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { Box, Typography, IconButton, TextField, Stack, CircularProgress } from '@mui/material';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import NavigateBeforeIcon from '@mui/icons-material/NavigateBefore';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';
import 'react-pdf/dist/esm/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface PdfViewerProps {
  pdfUrl: string;
  highlightPage?: number;
  highlightText?: string;
}

export default function PdfViewer({ pdfUrl, highlightPage, highlightText }: PdfViewerProps) {
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.2);
  const [pageInputValue, setPageInputValue] = useState<string>('1');
  const containerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  const onDocumentLoadSuccess = useCallback(({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
  }, []);

  const scrollToElementInContainer = useCallback((el: HTMLElement, block: 'start' | 'center' = 'start') => {
    const container = containerRef.current;
    if (!container || !el) return;
    const containerRect = container.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const offsetTop = elRect.top - containerRect.top + container.scrollTop;
    if (block === 'center') {
      container.scrollTo({ top: offsetTop - containerRect.height / 2 + elRect.height / 2, behavior: 'smooth' });
    } else {
      container.scrollTo({ top: offsetTop, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    if (highlightPage && highlightPage > 0 && highlightPage <= numPages) {
      setCurrentPage(highlightPage);
      setPageInputValue(String(highlightPage));

      setTimeout(() => {
        const pageEl = pageRefs.current.get(highlightPage);
        if (pageEl) {
          scrollToElementInContainer(pageEl, 'start');
        }
      }, 300);
    }
  }, [highlightPage, numPages, scrollToElementInContainer]);

  useEffect(() => {
    if (!highlightText || !highlightPage) return;

    const timer = setTimeout(() => {
      const container = containerRef.current;
      if (!container) return;

      const textLayers = container.querySelectorAll('.react-pdf__Page__textContent');
      textLayers.forEach((layer) => {
        const spans = layer.querySelectorAll('span');
        spans.forEach((span) => {
          span.style.backgroundColor = '';
          span.style.borderRadius = '';
        });
      });

      const pageEl = pageRefs.current.get(highlightPage);
      if (!pageEl) return;

      const textLayer = pageEl.querySelector('.react-pdf__Page__textContent');
      if (!textLayer) return;

      const spans = textLayer.querySelectorAll('span');
      const words = highlightText.toLowerCase().split(/\s+/).filter(w => w.length > 3).slice(0, 6);
      let firstMatch: HTMLElement | null = null;

      spans.forEach((span) => {
        const spanText = (span.textContent || '').toLowerCase();
        const matchCount = words.filter(w => spanText.includes(w)).length;
        if (matchCount >= Math.min(2, words.length)) {
          span.style.backgroundColor = 'rgba(255, 235, 59, 0.5)';
          span.style.borderRadius = '2px';
          if (!firstMatch) firstMatch = span as HTMLElement;
        }
      });

      if (firstMatch) {
        scrollToElementInContainer(firstMatch, 'center');
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [highlightText, highlightPage, scrollToElementInContainer]);

  const goToPage = (page: number) => {
    const p = Math.max(1, Math.min(page, numPages));
    setCurrentPage(p);
    setPageInputValue(String(p));
    setTimeout(() => {
      const pageEl = pageRefs.current.get(p);
      if (pageEl) {
        scrollToElementInContainer(pageEl, 'start');
      }
    }, 100);
  };

  const handlePageInput = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const val = parseInt(pageInputValue, 10);
      if (!isNaN(val)) goToPage(val);
    }
  };

  const pagesToRender = useMemo(() => {
    const start = Math.max(1, currentPage - 2);
    const end = Math.min(numPages, currentPage + 2);
    const pages: number[] = [];
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }, [currentPage, numPages]);

  const setPageRef = useCallback((pageNum: number) => (el: HTMLDivElement | null) => {
    if (el) pageRefs.current.set(pageNum, el);
  }, []);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, overflow: 'hidden' }}>
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{ p: 1, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'grey.50', flexShrink: 0 }}
      >
        <IconButton size="small" onClick={() => goToPage(currentPage - 1)} disabled={currentPage <= 1}>
          <NavigateBeforeIcon fontSize="small" />
        </IconButton>
        <TextField
          size="small"
          value={pageInputValue}
          onChange={(e) => setPageInputValue(e.target.value)}
          onKeyDown={handlePageInput}
          sx={{ width: 60, '& input': { textAlign: 'center', fontSize: '0.85rem', py: 0.5 } }}
        />
        <Typography variant="body2" color="text.secondary">
          / {numPages}
        </Typography>
        <IconButton size="small" onClick={() => goToPage(currentPage + 1)} disabled={currentPage >= numPages}>
          <NavigateNextIcon fontSize="small" />
        </IconButton>
        <Box sx={{ flex: 1 }} />
        <IconButton size="small" onClick={() => setScale((s) => Math.max(0.5, s - 0.1))}>
          <ZoomOutIcon fontSize="small" />
        </IconButton>
        <Typography variant="body2" sx={{ minWidth: 45, textAlign: 'center' }}>
          {Math.round(scale * 100)}%
        </Typography>
        <IconButton size="small" onClick={() => setScale((s) => Math.min(3, s + 0.1))}>
          <ZoomInIcon fontSize="small" />
        </IconButton>
      </Stack>

      <Box ref={containerRef} sx={{ flex: 1, minHeight: 0, overflow: 'auto', bgcolor: '#525659', p: 1 }}>
        <Document
          file={pdfUrl}
          onLoadSuccess={onDocumentLoadSuccess}
          loading={
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
              <CircularProgress />
            </Box>
          }
        >
          {pagesToRender.map((pageNum) => (
            <Box
              key={pageNum}
              ref={setPageRef(pageNum)}
              sx={{ mb: 1, display: 'flex', justifyContent: 'center' }}
            >
              <Page
                pageNumber={pageNum}
                scale={scale}
                renderTextLayer={true}
                renderAnnotationLayer={true}
              />
            </Box>
          ))}
        </Document>
      </Box>
    </Box>
  );
}
