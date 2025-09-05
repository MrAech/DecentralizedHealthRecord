import React from 'react';
import {
  Box,
  Button,
  Typography,
  Paper,
  Alert
} from '@mui/material';
import { Login } from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';

const InternetIdentityLogin = () => {
  const { login, loading } = useAuth();

  const handleLogin = async () => {
    await login();
  };

  return (
    <Paper elevation={3} sx={{ p: 4, maxWidth: 600, mx: 'auto' }}>
      <Box sx={{ textAlign: 'center', mb: 3 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Welcome to Smart Health Card System
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Please authenticate with Internet Identity to access your health records
        </Typography>
      </Box>

      <Alert severity="info" sx={{ mb: 3 }}>
        <Typography variant="body2">
          <strong>Internet Identity</strong> provides secure, decentralized authentication.
          Your identity is managed by you, not by any central authority.
        </Typography>
      </Alert>

      <Box sx={{ display: 'flex', justifyContent: 'center' }}>
        <Button
          variant="contained"
          size="large"
          onClick={handleLogin}
          disabled={loading}
          startIcon={<Login />}
          sx={{
            minWidth: 250,
            py: 1.5,
            fontSize: '1.1rem'
          }}
        >
          {loading ? 'Connecting...' : 'Login with Internet Identity'}
        </Button>
      </Box>

      <Box sx={{ mt: 3, textAlign: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          Don't have an Internet Identity?{' '}
          <a
            href="https://identity.ic0.app"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: '#1976d2', textDecoration: 'none' }}
          >
            Create one here
          </a>
        </Typography>
      </Box>
    </Paper>
  );
};

export default InternetIdentityLogin;