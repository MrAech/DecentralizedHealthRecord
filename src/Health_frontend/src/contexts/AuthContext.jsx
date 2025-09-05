import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthClient } from '@dfinity/auth-client';
import { HttpAgent } from '@dfinity/agent';
import { createAuthenticatedActors } from '../utils/authActors';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [authClient, setAuthClient] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [identity, setIdentity] = useState(null);
  const [principal, setPrincipal] = useState(null);
  const [actors, setActors] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    initAuth();
  }, []);

  const initAuth = async () => {
    try {
      const client = await AuthClient.create();
      setAuthClient(client);

      // When running locally, ensure the local replica root key is fetched
      // This helps the auth-client verify certificates issued by the local replica
      if (process.env.DFX_NETWORK !== 'ic') {
        try {
          // Prefer using the same host/origin the page is served from to satisfy CSP.
          // If the page is served at e.g. uxrrr-... .localhost:4943 then using that origin is allowed.
          const pageHost = window.location.hostname;
          const hostCandidate = pageHost === 'localhost' || pageHost.endsWith('.localhost')
            ? `http://${pageHost}:4943`
            : 'http://localhost:4943';

          const tempAgent = new HttpAgent({ host: hostCandidate });
          await tempAgent.fetchRootKey();
        } catch (e) {
          // Non-fatal: if fetching the root key fails we'll still attempt login,
          // but warning may help diagnose local replica trust issues.
          console.warn('fetchRootKey failed (local dev). This may cause certificate verification errors. If you see a CSP refusal for 127.0.0.1, make sure dfx is serving subdomains under *.localhost:4943 and that your app origin is a localhost subdomain.', e);
        }
      }

      const isAuth = await client.isAuthenticated();
      setIsAuthenticated(isAuth);

      if (isAuth) {
        const identity = client.getIdentity();
        setIdentity(identity);
        setPrincipal(identity.getPrincipal());
        // createAuthenticatedActors is async now; await it so root key is fetched before creating actors
        const createdActors = await createAuthenticatedActors(identity);
        setActors(createdActors);
      }
    } catch (error) {
      console.error('Auth initialization failed:', error);
    } finally {
      setLoading(false);
    }
  };

  const login = async () => {
    if (!authClient) return;

    try {
      // Determine the identity provider URL based on environment
      const isLocal = process.env.DFX_NETWORK !== 'ic';
      const canisterId = import.meta.env.CANISTER_ID_INTERNET_IDENTITY || 'umunu-kh777-77774-qaaca-cai';

      // Build explicit local identity provider using canister subdomain so Internet Identity
      // uses the subdomain (canisterId.localhost:4943) rather than the root host with query params.
      // This avoids issues where II may be loaded in an unexpected context.
      const identityProvider = isLocal
        ? `http://${canisterId}.localhost:4943`
        : 'https://identity.ic0.app';

      await authClient.login({
        identityProvider,
        onSuccess: async () => {
          const identity = authClient.getIdentity();
          setIdentity(identity);
          setPrincipal(identity.getPrincipal());
          setIsAuthenticated(true);
          const createdActors = await createAuthenticatedActors(identity);
          setActors(createdActors);
        },
        onError: (error) => {
          console.error('Login failed:', error);
        }
      });
    } catch (error) {
      console.error('Login error:', error);
    }
  };

  const logout = async () => {
    if (!authClient) return;

    try {
      await authClient.logout();
      setIdentity(null);
      setPrincipal(null);
      setIsAuthenticated(false);
      setActors(null);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };
  // Helper to ensure actors are created and returned. Useful for components that may call
  // canister methods before the AuthProvider finished creating actors (race condition).
  // Returns the actors object once available, creating them if necessary.
  const ensureActors = async () => {
    if (actors) return actors;
    if (!identity) return null;
    try {
      const created = await createAuthenticatedActors(identity);
      setActors(created);
      return created;
    } catch (e) {
      console.error('ensureActors failed:', e);
      return null;
    }
  };

  const value = {
    authClient,
    isAuthenticated,
    identity,
    principal,
    actors,
    ensureActors,
    loading,
    login,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};