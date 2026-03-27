import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Typography,
  Container,
  Box,
  IconButton,
} from '@mui/material';
import DescriptionIcon from '@mui/icons-material/Description';
import HomeIcon from '@mui/icons-material/Home';
import UploadPage from './pages/UploadPage';
import SpecViewer from './pages/SpecViewer';

function App() {
  return (
    <BrowserRouter>
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
        <AppBar position="static" elevation={0} sx={{ borderBottom: '1px solid', borderColor: 'divider', flexShrink: 0 }}>
          <Toolbar>
            <DescriptionIcon sx={{ mr: 1.5 }} />
            <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontWeight: 700 }}>
              Spec Split
            </Typography>
            <IconButton color="inherit" href="/" size="small">
              <HomeIcon />
            </IconButton>
          </Toolbar>
        </AppBar>

        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
          <Routes>
            <Route path="/" element={<UploadPage />} />
            <Route path="/spec/:id" element={<SpecViewer />} />
          </Routes>
        </Box>
      </Box>
    </BrowserRouter>
  );
}

export default App;
