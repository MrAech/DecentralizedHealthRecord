use candid::{CandidType, Deserialize};
use ic_cdk::api::caller;
use ic_cdk::api::management_canister::main::raw_rand;
use candid::Principal;
use std::collections::HashMap;
use sha2::{Sha256, Digest};
use aes::Aes256;
use ctr::cipher::{KeyIvInit, StreamCipher};
use ctr::Ctr128BE;

#[derive(CandidType, Deserialize, Clone)]
pub struct MedicalRecord {
    pub id: String,
    pub patient_id: Principal,
    pub provider_id: Principal,
    pub record_type: RecordType,
    pub encrypted_data: Vec<u8>,
    pub version: u64,
    pub created_at: u64,
    pub updated_at: u64,
    pub is_active: bool,
}

#[derive(CandidType, Deserialize, Clone)]
pub enum RecordType {
    Diagnosis,
    Treatment,
    Medication,
    LabResult,
    Imaging,
    Other,
}

#[derive(CandidType, Deserialize, Clone)]
pub struct AuditEntry {
    pub record_id: String,
    pub action: AuditAction,
    pub actor: Principal,
    pub timestamp: u64,
    pub details: String,
}

#[derive(CandidType, Deserialize, Clone)]
pub enum AuditAction {
    Created,
    Updated,
    Accessed,
    Deleted,
}

thread_local! {
    static MEDICAL_RECORDS: std::cell::RefCell<HashMap<String, MedicalRecord>> = std::cell::RefCell::new(HashMap::new());
    static AUDIT_LOG: std::cell::RefCell<Vec<AuditEntry>> = std::cell::RefCell::new(Vec::new());
    static ENCRYPTION_KEY: std::cell::RefCell<[u8; 32]> = std::cell::RefCell::new([0u8; 32]);
}

#[ic_cdk::update]
async fn create_medical_record(
    patient_id: Principal,
    record_type: RecordType,
    data: String,
) -> Result<String, String> {
    let caller = caller();
    let current_time = ic_cdk::api::time();

    // Generate record ID
    let record_id = generate_record_id(&patient_id, current_time);

    // Encrypt the data first (outside the closure)
    let encrypted_data = encrypt_data(&data).await?;

    let record = MedicalRecord {
        id: record_id.clone(),
        patient_id,
        provider_id: caller,
        record_type,
        encrypted_data,
        version: 1,
        created_at: current_time,
        updated_at: current_time,
        is_active: true,
    };

    MEDICAL_RECORDS.with(|records| {
        let mut records = records.borrow_mut();
        records.insert(record_id.clone(), record);
    });

    // Add audit entry
    add_audit_entry(&record_id, AuditAction::Created, caller, "Medical record created");

    Ok(record_id)
}

#[ic_cdk::query]
pub fn get_medical_records(patient_id: Principal) -> Result<Vec<MedicalRecord>, String> {
    let caller = caller();

    // Check if caller has access (simplified - in real implementation, check access control canister)
    if caller != patient_id {
        return Err("Access denied".to_string());
    }

    MEDICAL_RECORDS.with(|records| {
        let records = records.borrow();
        let patient_records: Vec<MedicalRecord> = records
            .values()
            .filter(|r| r.patient_id == patient_id && r.is_active)
            .cloned()
            .collect();

        Ok(patient_records)
    })
}

#[ic_cdk::query]
pub fn get_medical_record(record_id: String) -> Result<String, String> {
    let caller = caller();

    MEDICAL_RECORDS.with(|records| {
        let records = records.borrow();
        match records.get(&record_id) {
            Some(record) => {
                // Check access
                if caller != record.patient_id && caller != record.provider_id {
                    return Err("Access denied".to_string());
                }

                // Decrypt data
                match decrypt_data(&record.encrypted_data) {
                    Ok(data) => {
                        // Add audit entry for access
                        add_audit_entry(&record_id, AuditAction::Accessed, caller, "Record accessed");
                        Ok(data)
                    }
                    Err(e) => Err(format!("Decryption failed: {}", e)),
                }
            }
            None => Err("Record not found".to_string()),
        }
    })
}

#[ic_cdk::update]
async fn update_medical_record(record_id: String, new_data: String) -> Result<String, String> {
    let caller = caller();
    let current_time = ic_cdk::api::time();

    // Encrypt new data first (outside the closure)
    let encrypted_data = encrypt_data(&new_data).await?;

    MEDICAL_RECORDS.with(|records| {
        let mut records = records.borrow_mut();
        match records.get_mut(&record_id) {
            Some(record) => {
                // Check if caller is the provider who created the record
                if caller != record.provider_id {
                    return Err("Access denied".to_string());
                }

                record.encrypted_data = encrypted_data;
                record.version += 1;
                record.updated_at = current_time;

                // Add audit entry
                add_audit_entry(&record_id, AuditAction::Updated, caller, "Medical record updated");

                Ok("Record updated successfully".to_string())
            }
            None => Err("Record not found".to_string()),
        }
    })
}

#[ic_cdk::query]
pub fn get_audit_log(record_id: String) -> Vec<AuditEntry> {
    AUDIT_LOG.with(|log| {
        let log = log.borrow();
        log.iter()
            .filter(|entry| entry.record_id == record_id)
            .cloned()
            .collect()
    })
}

fn generate_record_id(patient_id: &Principal, timestamp: u64) -> String {
    let mut hasher = Sha256::new();
    hasher.update(patient_id.to_string().as_bytes());
    hasher.update(&timestamp.to_be_bytes());
    format!("{:x}", hasher.finalize())
}

async fn encrypt_data(data: &str) -> Result<Vec<u8>, String> {
    // Derive encryption key from patient ID and a fixed salt
    let key = derive_key(&caller());

    // Generate a random IV using IC's raw_rand
    let (rand_bytes,) = raw_rand().await
        .map_err(|_| "Failed to generate random bytes".to_string())?;

    if rand_bytes.len() < 16 {
        return Err("Insufficient random bytes for IV".to_string());
    }

    let iv: [u8; 16] = rand_bytes[0..16].try_into()
        .map_err(|_| "Failed to convert random bytes to IV".to_string())?;

    // Create CTR cipher
    let mut cipher = Ctr128BE::<Aes256>::new(&key.into(), &iv.into());

    // Encrypt the data in place
    let mut data_bytes = data.as_bytes().to_vec();
    cipher.apply_keystream(&mut data_bytes);

    // Combine IV + ciphertext for storage
    let mut encrypted_data = iv.to_vec();
    encrypted_data.extend_from_slice(&data_bytes);

    Ok(encrypted_data)
}

fn decrypt_data(encrypted_data: &[u8]) -> Result<String, String> {
    if encrypted_data.len() < 16 {
        return Err("Invalid encrypted data format".to_string());
    }

    // Extract IV and ciphertext
    let iv: [u8; 16] = encrypted_data[0..16].try_into()
        .map_err(|_| "Failed to extract IV".to_string())?;
    let ciphertext = &encrypted_data[16..];

    let key = derive_key(&caller());

    // Create CTR cipher for decryption (same as encryption)
    let mut cipher = Ctr128BE::<Aes256>::new(&key.into(), &iv.into());

    // Decrypt the data in place
    let mut plaintext = ciphertext.to_vec();
    cipher.apply_keystream(&mut plaintext);

    String::from_utf8(plaintext)
        .map_err(|_| "Invalid UTF-8 data after decryption".to_string())
}

fn derive_key(patient_id: &Principal) -> [u8; 32] {
    // In production, this should use a proper key derivation function
    // and the key should be managed securely
    let mut hasher = Sha256::new();
    hasher.update(b"medical_records_encryption_salt_2024");
    hasher.update(patient_id.as_slice());
    let hash = hasher.finalize();

    // Take first 32 bytes for AES-256 key
    hash[..32].try_into()
        .expect("Hash should be 32 bytes")
}

fn add_audit_entry(record_id: &str, action: AuditAction, actor: Principal, details: &str) {
    let entry = AuditEntry {
        record_id: record_id.to_string(),
        action,
        actor,
        timestamp: ic_cdk::api::time(),
        details: details.to_string(),
    };

    AUDIT_LOG.with(|log| {
        let mut log = log.borrow_mut();
        log.push(entry);
    });
}