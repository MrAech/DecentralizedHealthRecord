import { HttpAgent } from '@dfinity/agent';
import { createActor as createIdentityManagementActor, canisterId as identityManagementCanisterId } from '../../../declarations/identity_management';
import { createActor as createMedicalRecordsActor, canisterId as medicalRecordsCanisterId } from '../../../declarations/medical_records';
import { createActor as createAccessControlActor, canisterId as accessControlCanisterId } from '../../../declarations/access_control';
import { createActor as createQrGenerationActor, canisterId as qrGenerationCanisterId } from '../../../declarations/qr_generation';

export const createAuthenticatedActors = async (identity) => {
  const agent = new HttpAgent({ identity });

  // Fetch root key for local development and await it so we don't make calls before trust is established
  if (process.env.DFX_NETWORK !== 'ic') {
    try {
      await agent.fetchRootKey();
    } catch (e) {
      console.warn('fetchRootKey failed in createAuthenticatedActors:', e);
    }
  }

  const identity_management = createIdentityManagementActor(identityManagementCanisterId, {
    agent
  });

  const medical_records = createMedicalRecordsActor(medicalRecordsCanisterId, {
    agent
  });

  const access_control = createAccessControlActor(accessControlCanisterId, {
    agent
  });

  const qr_generation = createQrGenerationActor(qrGenerationCanisterId, {
    agent
  });

  return {
    identity_management,
    medical_records,
    access_control,
    qr_generation
  };
};