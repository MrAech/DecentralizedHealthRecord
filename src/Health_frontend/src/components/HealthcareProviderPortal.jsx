import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  Grid,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Alert,
  Tabs,
  Tab
} from '@mui/material';
import { Search, Add, QrCodeScanner, Person } from '@mui/icons-material';
import { medical_records } from '../../../declarations/medical_records';
import { access_control } from '../../../declarations/access_control';
import QRCodeScanner from './QRCodeScanner';

const HealthcareProviderPortal = ({ user }) => {
  const [tabValue, setTabValue] = useState(0);
  const [patients, setPatients] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientRecords, setPatientRecords] = useState([]);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadPatients();
  }, []);

  const loadPatients = async () => {
    try {
      setLoading(true);
      // For now, just show empty list - in real implementation would need patient search
      setPatients([]);
    } catch (err) {
      setError('Failed to load patients');
      console.error('Load patients error:', err);
    }
    setLoading(false);
  };

  const handleSearch = async () => {
    if (!searchTerm.trim()) return;

    try {
      setLoading(true);
      // Simplified search - in real implementation would need backend search function
      setError('Patient search not implemented yet');
    } catch (err) {
      setError('Search failed');
      console.error('Search error:', err);
    }
    setLoading(false);
  };

  const handlePatientSelect = async (patient) => {
    setSelectedPatient(patient);
    try {
      // For now, just show that patient selection is not fully implemented
      setError('Patient record access not fully implemented yet');
      setPatientRecords([]);
      setTabValue(1); // Switch to records tab
    } catch (err) {
      setError('Failed to access patient records');
      console.error('Access error:', err);
    }
  };

  const handleScanQR = () => {
    setScannerOpen(true);
  };

  const handleScanResult = async (qrData) => {
    setScannerOpen(false);
    try {
      // For now, just show that QR scanning is not fully implemented
      setError('QR code scanning not fully implemented yet');
    } catch (err) {
      setError('Failed to process QR code');
      console.error('QR scan error:', err);
    }
  };

  const handleAddRecord = async () => {
    // This would open a form to add a new medical record
    // For now, just show an alert
    alert('Add medical record functionality would be implemented here');
  };

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Healthcare Provider Portal
      </Typography>
      <Typography variant="subtitle1" gutterBottom>
        Welcome, Dr. {user.name}
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={tabValue} onChange={handleTabChange}>
          <Tab label="Patient Search" />
          <Tab label="Medical Records" disabled={!selectedPatient} />
        </Tabs>
      </Box>

      {tabValue === 0 && (
        <Grid container spacing={3}>
          {/* Search and Actions */}
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
                  <TextField
                    fullWidth
                    label="Search Patients"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  />
                  <Button
                    variant="contained"
                    startIcon={<Search />}
                    onClick={handleSearch}
                  >
                    Search
                  </Button>
                  <Button
                    variant="outlined"
                    startIcon={<QrCodeScanner />}
                    onClick={handleScanQR}
                  >
                    Scan QR
                  </Button>
                </Box>
              </CardContent>
            </Card>
          </Grid>

          {/* Patients List */}
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Patients
                </Typography>
                {loading ? (
                  <Typography>Loading patients...</Typography>
                ) : patients.length > 0 ? (
                  <TableContainer component={Paper}>
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableCell>Name</TableCell>
                          <TableCell>ID</TableCell>
                          <TableCell>Last Visit</TableCell>
                          <TableCell>Status</TableCell>
                          <TableCell>Actions</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {patients.map((patient) => (
                          <TableRow key={patient.id}>
                            <TableCell>{patient.name}</TableCell>
                            <TableCell>{patient.id}</TableCell>
                            <TableCell>{patient.last_visit || 'N/A'}</TableCell>
                            <TableCell>
                              <Chip
                                label="Active"
                                color="success"
                                size="small"
                              />
                            </TableCell>
                            <TableCell>
                              <Button
                                size="small"
                                onClick={() => handlePatientSelect(patient)}
                              >
                                View Records
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    No patients found. Use search or scan QR codes to find patients.
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {tabValue === 1 && selectedPatient && (
        <Grid container spacing={3}>
          {/* Patient Info */}
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Box>
                    <Typography variant="h6">
                      {selectedPatient.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Patient ID: {selectedPatient.id}
                    </Typography>
                  </Box>
                  <Button
                    variant="contained"
                    startIcon={<Add />}
                    onClick={handleAddRecord}
                  >
                    Add Record
                  </Button>
                </Box>
              </CardContent>
            </Card>
          </Grid>

          {/* Medical Records */}
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Medical Records
                </Typography>
                {patientRecords.length > 0 ? (
                  <TableContainer component={Paper}>
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableCell>Date</TableCell>
                          <TableCell>Title</TableCell>
                          <TableCell>Type</TableCell>
                          <TableCell>Provider</TableCell>
                          <TableCell>Actions</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {patientRecords.map((record, index) => (
                          <TableRow key={index}>
                            <TableCell>{record.date}</TableCell>
                            <TableCell>{record.title}</TableCell>
                            <TableCell>{record.type}</TableCell>
                            <TableCell>{record.provider}</TableCell>
                            <TableCell>
                              <Button size="small">View</Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    No medical records found for this patient.
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* QR Scanner Dialog */}
      <Dialog open={scannerOpen} onClose={() => setScannerOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Scan Patient QR Code</DialogTitle>
        <DialogContent>
          <QRCodeScanner onScan={handleScanResult} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setScannerOpen(false)}>Cancel</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default HealthcareProviderPortal;