import React, { useState } from 'react';
import {
  Box,
  Button,
  TextField,
  Typography,
  Paper,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert
} from '@mui/material';
import { PersonAdd } from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';

const CompleteRegistration = ({ onComplete }) => {
  const { actors, ensureActors } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'Patient'
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Ensure actors are available (AuthProvider may still be initializing)
    const readyActors = actors || (await ensureActors());
    if (!readyActors) {
      setError('Auth system not ready. Please try again.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await readyActors.identity_management.register_user(
        formData.name,
        formData.email,
        { [formData.role]: null }
      );

      if (result.Ok) {
        onComplete();
      } else {
        setError(result.Err);
      }
    } catch (err) {
      setError('Registration failed. Please try again.');
      console.error('Registration error:', err);
    }

    setLoading(false);
  };

  return (
    <Paper elevation={3} sx={{ p: 4, maxWidth: 600, mx: 'auto' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <PersonAdd sx={{ mr: 2, fontSize: 30 }} />
        <Typography variant="h4" component="h1">
          Complete Your Profile
        </Typography>
      </Box>

      <Alert severity="info" sx={{ mb: 3 }}>
        <Typography variant="body2">
          You're authenticated with Internet Identity. Please complete your profile to access the health system.
        </Typography>
      </Alert>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box component="form" onSubmit={handleSubmit}>
        <Grid container spacing={3}>
          <Grid item xs={12}>
            <TextField
              fullWidth
              label="Full Name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </Grid>
          <Grid item xs={12}>
            <TextField
              fullWidth
              label="Email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </Grid>
          <Grid item xs={12}>
            <FormControl fullWidth>
              <InputLabel>Role</InputLabel>
              <Select
                name="role"
                value={formData.role}
                onChange={handleChange}
                label="Role"
              >
                <MenuItem value="Patient">Patient</MenuItem>
                <MenuItem value="HealthcareProvider">Healthcare Provider</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>

        <Box sx={{ mt: 3, display: 'flex', justifyContent: 'center' }}>
          <Button
            type="submit"
            variant="contained"
            size="large"
            disabled={loading}
            sx={{ minWidth: 200 }}
          >
            {loading ? 'Completing Registration...' : 'Complete Registration'}
          </Button>
        </Box>
      </Box>
    </Paper>
  );
};

export default CompleteRegistration;