import React, { useRef, useEffect, useState } from 'react';
import { Box, Typography, Button, Alert } from '@mui/material';
import { QrCodeScanner } from '@mui/icons-material';
import QrScanner from 'qr-scanner';

const QRCodeScanner = ({ onScan }) => {
  const videoRef = useRef(null);
  const [scanner, setScanner] = useState(null);
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (videoRef.current && !scanner) {
      const qrScanner = new QrScanner(
        videoRef.current,
        (result) => {
          setScanning(false);
          onScan(result.data);
          if (scanner) {
            scanner.stop();
          }
        },
        {
          onDecodeError: (err) => {
            console.error('QR decode error:', err);
          },
          highlightScanRegion: true,
          highlightCodeOutline: true,
        }
      );
      setScanner(qrScanner);
    }

    return () => {
      if (scanner) {
        scanner.stop();
      }
    };
  }, [videoRef, scanner, onScan]);

  const startScanning = async () => {
    if (scanner) {
      try {
        setScanning(true);
        setError('');
        await scanner.start();
      } catch (err) {
        setError('Failed to start camera. Please check permissions.');
        setScanning(false);
        console.error('Camera start error:', err);
      }
    }
  };

  const stopScanning = () => {
    if (scanner) {
      scanner.stop();
      setScanning(false);
    }
  };

  return (
    <Box sx={{ textAlign: 'center', p: 2 }}>
      <Typography variant="h6" gutterBottom>
        QR Code Scanner
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ mb: 2 }}>
        <video
          ref={videoRef}
          style={{
            width: '100%',
            maxWidth: '400px',
            height: 'auto',
            border: '2px solid #ccc',
            borderRadius: '8px'
          }}
        />
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2 }}>
        {!scanning ? (
          <Button
            variant="contained"
            startIcon={<QrCodeScanner />}
            onClick={startScanning}
          >
            Start Scanning
          </Button>
        ) : (
          <Button
            variant="outlined"
            onClick={stopScanning}
          >
            Stop Scanning
          </Button>
        )}
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
        Position the QR code within the camera view to scan patient health cards.
      </Typography>
    </Box>
  );
};

export default QRCodeScanner;