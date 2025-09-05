import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  List,
  ListItem,
  ListItemText,
  Divider,
  Chip,
  Alert
} from '@mui/material';
import { Add, Visibility, Edit, Delete } from '@mui/icons-material';
import { medical_records } from '../../../declarations/medical_records';

const MedicalRecords = ({ user }) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [newRecord, setNewRecord] = useState({
    title: '',
    type: '',
    content: '',
    provider: '',
    date: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    loadRecords();
  }, [user]);

  const loadRecords = async () => {
    try {
      setLoading(true);
      const result = await medical_records.get_medical_records(user.id);
      if (result.Ok) {
        setRecords(result.Ok);
      } else {
        setError('Failed to load medical records');
      }
    } catch (err) {
      setError('Error loading records');
      console.error('Load records error:', err);
    }
    setLoading(false);
  };

  const handleAddRecord = () => {
    setNewRecord({
      title: '',
      type: '',
      content: '',
      provider: user.name,
      date: new Date().toISOString().split('T')[0]
    });
    setAddDialogOpen(true);
  };

  const handleSaveRecord = async () => {
    try {
      // Map the type string to the RecordType variant
      const recordTypeMap = {
        'Diagnosis': { Diagnosis: null },
        'Treatment': { Treatment: null },
        'Prescription': { Medication: null },
        'Test Results': { LabResult: null },
        'Consultation': { Other: null },
        'Other': { Other: null }
      };

      const recordType = recordTypeMap[newRecord.type] || { Other: null };
      const recordData = `${newRecord.title}\n${newRecord.content}\nProvider: ${newRecord.provider}\nDate: ${newRecord.date}`;

      const result = await medical_records.create_medical_record(
        user.id,
        recordType,
        recordData
      );

      if (result.Ok) {
        setAddDialogOpen(false);
        loadRecords();
        setNewRecord({
          title: '',
          type: '',
          content: '',
          provider: '',
          date: new Date().toISOString().split('T')[0]
        });
      } else {
        setError('Failed to save record');
      }
    } catch (err) {
      setError('Error saving record');
      console.error('Save record error:', err);
    }
  };

  const handleViewRecord = (record) => {
    setSelectedRecord(record);
    setViewDialogOpen(true);
  };

  const handleDeleteRecord = async (recordId) => {
    // Delete functionality not implemented in backend yet
    setError('Delete functionality not implemented yet');
  };

  const getRecordTypeColor = (type) => {
    switch (type.toLowerCase()) {
      case 'diagnosis': return 'error';
      case 'treatment': return 'primary';
      case 'prescription': return 'secondary';
      case 'test results': return 'success';
      default: return 'default';
    }
  };

  if (loading) {
    return <Typography>Loading medical records...</Typography>;
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">
          Medical Records
        </Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={handleAddRecord}
        >
          Add Record
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        {records.length > 0 ? (
          records.map((record) => (
            <Grid item xs={12} md={6} lg={4} key={record.id}>
              <Card>
                <CardContent>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                    <Typography variant="h6" sx={{ flexGrow: 1 }}>
                      Record {record.id}
                    </Typography>
                    <Chip
                      label={Object.keys(record.record_type)[0]}
                      color={getRecordTypeColor(Object.keys(record.record_type)[0])}
                      size="small"
                    />
                  </Box>

                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Created: {new Date(Number(record.created_at) / 1000000).toLocaleDateString()}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Version: {Number(record.version)}
                  </Typography>

                  <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
                    <Button
                      size="small"
                      startIcon={<Visibility />}
                      onClick={() => handleViewRecord(record)}
                    >
                      View
                    </Button>
                    <Button
                      size="small"
                      startIcon={<Edit />}
                      color="primary"
                      disabled
                    >
                      Edit
                    </Button>
                    <Button
                      size="small"
                      startIcon={<Delete />}
                      color="error"
                      onClick={() => handleDeleteRecord(record.id)}
                    >
                      Delete
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))
        ) : (
          <Grid item xs={12}>
            <Card>
              <CardContent sx={{ textAlign: 'center', py: 6 }}>
                <Typography variant="h6" color="text.secondary">
                  No medical records found
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Click "Add Record" to create your first medical record.
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>

      {/* Add Record Dialog */}
      <Dialog open={addDialogOpen} onClose={() => setAddDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Add Medical Record</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Title"
                  value={newRecord.title}
                  onChange={(e) => setNewRecord({ ...newRecord, title: e.target.value })}
                  required
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Type</InputLabel>
                  <Select
                    value={newRecord.type}
                    onChange={(e) => setNewRecord({ ...newRecord, type: e.target.value })}
                  >
                    <MenuItem value="Diagnosis">Diagnosis</MenuItem>
                    <MenuItem value="Treatment">Treatment</MenuItem>
                    <MenuItem value="Prescription">Prescription</MenuItem>
                    <MenuItem value="Test Results">Test Results</MenuItem>
                    <MenuItem value="Consultation">Consultation</MenuItem>
                    <MenuItem value="Other">Other</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Provider"
                  value={newRecord.provider}
                  onChange={(e) => setNewRecord({ ...newRecord, provider: e.target.value })}
                  required
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Date"
                  type="date"
                  value={newRecord.date}
                  onChange={(e) => setNewRecord({ ...newRecord, date: e.target.value })}
                  InputLabelProps={{ shrink: true }}
                  required
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Content"
                  multiline
                  rows={4}
                  value={newRecord.content}
                  onChange={(e) => setNewRecord({ ...newRecord, content: e.target.value })}
                  placeholder="Enter detailed medical information..."
                  required
                />
              </Grid>
            </Grid>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleSaveRecord}
            variant="contained"
            disabled={!newRecord.title || !newRecord.type || !newRecord.content}
          >
            Save Record
          </Button>
        </DialogActions>
      </Dialog>

      {/* View Record Dialog */}
      <Dialog open={viewDialogOpen} onClose={() => setViewDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          {selectedRecord?.title}
        </DialogTitle>
        <DialogContent>
          {selectedRecord && (
            <Box sx={{ pt: 2 }}>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2">Type:</Typography>
                  <Chip
                    label={Object.keys(selectedRecord.record_type)[0]}
                    color={getRecordTypeColor(Object.keys(selectedRecord.record_type)[0])}
                    sx={{ mt: 1 }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2">Created:</Typography>
                  <Typography>{new Date(Number(selectedRecord.created_at) / 1000000).toLocaleDateString()}</Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2">Version:</Typography>
                  <Typography>{Number(selectedRecord.version)}</Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2">Record ID:</Typography>
                  <Typography>{selectedRecord.id}</Typography>
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="subtitle2">Content:</Typography>
                  <Box sx={{ mt: 1, p: 2, bgcolor: 'grey.100', borderRadius: 1 }}>
                    <Typography style={{ whiteSpace: 'pre-wrap' }}>
                      {selectedRecord.encrypted_data ? 'Encrypted medical data' : 'No content available'}
                    </Typography>
                  </Box>
                </Grid>
              </Grid>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default MedicalRecords;