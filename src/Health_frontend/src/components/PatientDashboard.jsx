import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  Grid,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  Divider,
  Alert
} from '@mui/material';
import { QrCode, MedicalServices, Security, History } from '@mui/icons-material';
import { medical_records } from '../../../declarations/medical_records';
import { access_control } from '../../../declarations/access_control';
import { useAuth } from '../contexts/AuthContext';
import QRCodeLib from 'qrcode';

const PatientDashboard = ({ user }) => {
  const [medicalRecords, setMedicalRecords] = useState([]);
  const [qrCode, setQrCode] = useState('');
  const [consents, setConsents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [qrDialogOpen, setQrDialogOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadPatientData();
  }, [user]);

  const loadPatientData = async () => {
    try {
      setLoading(true);

      // Load medical records
      const recordsResult = await medical_records.get_medical_records(user.id);
      if (recordsResult.Ok) {
        setMedicalRecords(recordsResult.Ok);
      }

      // Load user permissions (instead of consents for now)
      const permissions = await access_control.get_user_permissions(user.id);
      setConsents(permissions); // Using permissions as placeholder

      // Do not generate the QR automatically on load. The user will click
      // "Generate Health Card QR" which will create the QR and render an image.
      setQrCode('');
    } catch (err) {
      setError('Failed to load patient data');
      console.error('Load data error:', err);
    }
    setLoading(false);
  };

  const { actors, ensureActors } = useAuth();

  const handleGenerateQR = async () => {
    setError('');
    try {
      // Ensure we have authenticated actors (so the canister sees the caller)
      const readyActors = actors || (await ensureActors());
      if (!readyActors) {
        setError('Authentication not ready. Please try again.');
        return;
      }

      // Call the canister to create a QR code entry (returns qr_id)
      const qrResult = await readyActors.qr_generation.generate_qr_code([], []);
      if (!qrResult.Ok) {
        setError(qrResult.Err || 'Failed to generate QR code');
        return;
      }

      const qrId = qrResult.Ok;

      // Fetch the decrypted QR payload (only callable by the owning patient)
      const dataResult = await readyActors.qr_generation.get_qr_code_data(qrId);
      if (!dataResult.Ok) {
        setError(dataResult.Err || 'Failed to retrieve QR data');
        return;
      }

      const payloadJson = dataResult.Ok; // already a JSON string

      // Create a PNG data URL from the payload (so we can display it as an <img>)
      const dataUrl = await QRCodeLib.toDataURL(payloadJson);
      setQrCode(dataUrl);
      setQrDialogOpen(true);
    } catch (err) {
      console.error('QR generation error:', err);
      setError('Failed to generate QR code');
    }
  };

  const handleCloseQrDialog = () => {
    setQrDialogOpen(false);
  };

  if (loading) {
    return <Typography>Loading dashboard...</Typography>;
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Welcome back, {user.name}
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* Quick Actions */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Quick Actions
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Button
                  variant="contained"
                  startIcon={<QrCode />}
                  onClick={handleGenerateQR}
                  fullWidth
                >
                  Generate Health Card QR
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<MedicalServices />}
                  fullWidth
                >
                  View Medical Records
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<Security />}
                  fullWidth
                >
                  Manage Consents
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Health Summary */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Health Summary
              </Typography>
              <Box sx={{ mb: 2 }}>
                <Typography variant="body2" color="text.secondary">
                  Total Records: {medicalRecords.length}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Active Consents: {consents.length}
                </Typography>
              </Box>
              <Chip
                label="Health Status: Good"
                color="success"
                variant="outlined"
              />
            </CardContent>
          </Card>
        </Grid>

        {/* Recent Medical Records */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Recent Medical Records
              </Typography>
              {medicalRecords.length > 0 ? (
                <List>
                  {medicalRecords.slice(0, 5).map((record, index) => (
                    <React.Fragment key={record.id || index}>
                      <ListItem>
                        <ListItemText
                          primary={`Record ${record.id}`}
                          secondary={`Type: ${Object.keys(record.record_type)[0]} | Created: ${new Date(Number(record.created_at) / 1000000).toLocaleDateString()}`}
                        />
                      </ListItem>
                      {index < medicalRecords.slice(0, 5).length - 1 && <Divider />}
                    </React.Fragment>
                  ))}
                </List>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No medical records found.
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* User Permissions */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Your Permissions
              </Typography>
              {consents.length > 0 ? (
                <List>
                  {consents.map((permission, index) => (
                    <React.Fragment key={index}>
                      <ListItem>
                        <ListItemText
                          primary={`${permission.resource}: ${permission.action}`}
                        />
                        <Chip
                          label={permission.granted ? 'Granted' : 'Denied'}
                          color={permission.granted ? 'success' : 'error'}
                          size="small"
                        />
                      </ListItem>
                      {index < consents.length - 1 && <Divider />}
                    </React.Fragment>
                  ))}
                </List>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No permissions found.
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* QR Code Dialog */}
      <Dialog open={qrDialogOpen} onClose={handleCloseQrDialog} maxWidth="sm" fullWidth>
        <DialogTitle>Your Health Card QR Code</DialogTitle>
        <DialogContent>
          <Box sx={{ textAlign: 'center', p: 2 }}>
            {qrCode ? (
              <Box>
                <img
                  src={qrCode && qrCode.startsWith('data:') ? qrCode : `data:image/png;base64,${qrCode}`}
                  alt="Health Card QR Code"
                  style={{ maxWidth: '100%', height: 'auto' }}
                />
                <Typography variant="body2" sx={{ mt: 2 }}>
                  Show this QR code to healthcare providers for secure access to your medical records.
                </Typography>
              </Box>
            ) : (
              <Typography>Generating QR code...</Typography>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseQrDialog}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default PatientDashboard;