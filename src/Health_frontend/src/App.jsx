import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { Container, AppBar, Toolbar, Typography, Button, Box } from '@mui/material';
import { HealthAndSafety, Person, MedicalServices, QrCode, Dashboard, ExitToApp } from '@mui/icons-material';

// Import authentication context
import { AuthProvider, useAuth } from './contexts/AuthContext';

// Import canister declarations
import { identity_management } from '../../declarations/identity_management';

// Components
import InternetIdentityLogin from './components/InternetIdentityLogin';
import CompleteRegistration from './components/CompleteRegistration';
import PatientDashboard from './components/PatientDashboard';
import HealthcareProviderPortal from './components/HealthcareProviderPortal';
import QRCodeScanner from './components/QRCodeScanner';
import MedicalRecords from './components/MedicalRecords';

const theme = createTheme({
  palette: {
    primary: {
      main: '#1976d2',
    },
    secondary: {
      main: '#dc004e',
    },
  },
});

function AppContent() {
  const { isAuthenticated, principal, logout, loading: authLoading, actors, ensureActors } = useAuth();
  const [currentUser, setCurrentUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Wait for authentication and actors to be ready before checking user status
    const run = async () => {
      if (isAuthenticated && principal) {
        const readyActors = await ensureActors();
        if (readyActors) {
          await checkUserStatus(readyActors);
          return;
        }
      }
      setCurrentUser(null);
      setUserRole(null);
      setLoading(false);
    };
    run();
  }, [isAuthenticated, principal]);

  const checkUserStatus = async (actorParam) => {
    const actorClient = actorParam || actors;
    if (!actorClient) return;

    try {
      // Check if user is registered with their Internet Identity
      const userResult = await actorClient.identity_management.get_user();
      if (userResult && userResult.Ok) {
        const user = userResult.Ok;
        setCurrentUser(user);
        // Extract role from variant
        setUserRole(Object.keys(user.role)[0]);
      } else {
        // User not registered yet, but authenticated with II
        setCurrentUser({ id: principal.toString(), name: 'Internet Identity User' });
        setUserRole(null); // Will need to complete registration
      }
    } catch (error) {
      console.log('User not registered or error:', error);
      setCurrentUser({ id: principal.toString(), name: 'Internet Identity User' });
      setUserRole(null);
    }
    setLoading(false);
  };

  const handleLogout = async () => {
    await logout();
    setCurrentUser(null);
    setUserRole(null);
  };

  if (authLoading || loading) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
          <Typography variant="h6">Loading...</Typography>
        </Box>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Router>
        <AppBar position="static">
          <Toolbar>
            <HealthAndSafety sx={{ mr: 2 }} />
            <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
              Smart Health Card System
            </Typography>
            {isAuthenticated && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Typography variant="body1">
                  Welcome, {currentUser?.name || 'User'}
                </Typography>
                {userRole === 'Patient' && (
                  <>
                    <Button color="inherit" component={Link} to="/patient-dashboard">
                      <Dashboard sx={{ mr: 1 }} />
                      Dashboard
                    </Button>
                    <Button color="inherit" component={Link} to="/medical-records">
                      <MedicalServices sx={{ mr: 1 }} />
                      Records
                    </Button>
                  </>
                )}
                {userRole === 'HealthcareProvider' && (
                  <Button color="inherit" component={Link} to="/provider-portal">
                    <Person sx={{ mr: 1 }} />
                    Provider Portal
                  </Button>
                )}
                <Button color="inherit" component={Link} to="/scan-qr">
                  <QrCode sx={{ mr: 1 }} />
                  Scan QR
                </Button>
                <Button color="inherit" onClick={handleLogout}>
                  <ExitToApp sx={{ mr: 1 }} />
                  Logout
                </Button>
              </Box>
            )}
          </Toolbar>
        </AppBar>

        <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
          <Routes>
            <Route
              path="/"
              element={
                !isAuthenticated ? (
                  <Navigate to="/login" replace />
                ) : !userRole ? (
                  <Navigate to="/complete-registration" replace />
                ) : userRole === 'Patient' ? (
                  <Navigate to="/patient-dashboard" replace />
                ) : (
                  <Navigate to="/provider-portal" replace />
                )
              }
            />
            <Route
              path="/login"
              element={
                isAuthenticated ? (
                  <Navigate to="/" replace />
                ) : (
                  <InternetIdentityLogin />
                )
              }
            />
            <Route
              path="/complete-registration"
              element={
                isAuthenticated && !userRole ? (
                  <CompleteRegistration onComplete={checkUserStatus} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/patient-dashboard"
              element={
                isAuthenticated && userRole === 'Patient' ? (
                  <PatientDashboard user={currentUser} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/provider-portal"
              element={
                isAuthenticated && userRole === 'HealthcareProvider' ? (
                  <HealthcareProviderPortal user={currentUser} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/scan-qr"
              element={
                isAuthenticated ? (
                  <QRCodeScanner />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/medical-records"
              element={
                isAuthenticated ? (
                  <MedicalRecords user={currentUser} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
          </Routes>
        </Container>
      </Router>
    </ThemeProvider>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;