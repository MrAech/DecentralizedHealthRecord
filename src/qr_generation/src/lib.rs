use candid::{CandidType, Deserialize};
use ic_cdk::api::caller;
use candid::Principal;
use std::collections::HashMap;
use sha2::{Sha256, Digest};
use base64::{Engine as _, engine::general_purpose};
use serde::{Serialize, Deserialize as SerdeDeserialize};

#[derive(CandidType, Deserialize, Clone)]
pub struct QRCode {
    pub id: String,
    pub patient_id: Principal,
    pub data_hash: String,
    pub encrypted_payload: String,
    pub created_at: u64,
    pub expires_at: Option<u64>,
    pub is_active: bool,
}

#[derive(CandidType, Deserialize, Serialize, Clone)]
pub struct QRData {
    pub patient_id: Principal,
    pub access_token: String,
    pub timestamp: u64,
    pub medical_record_ids: Vec<String>,
}

thread_local! {
    static QR_CODES: std::cell::RefCell<HashMap<String, QRCode>> = std::cell::RefCell::new(HashMap::new());
    static PATIENT_QR_CODES: std::cell::RefCell<HashMap<Principal, Vec<String>>> = std::cell::RefCell::new(HashMap::new());
}

#[ic_cdk::update]
pub fn generate_qr_code(medical_record_ids: Vec<String>, expiration_hours: Option<u64>) -> Result<String, String> {
    let caller = caller();
    let current_time = ic_cdk::api::time();

    // Generate unique QR code ID
    let qr_id = generate_qr_id(&caller, current_time);

    // Create access token
    let access_token = generate_access_token(&caller, &qr_id, current_time);

    // Create QR data payload
    let qr_data = QRData {
        patient_id: caller,
        access_token: access_token.clone(),
        timestamp: current_time,
        medical_record_ids: medical_record_ids.clone(),
    };

    // Serialize and encrypt the payload
    let payload_json = serde_json::to_string(&qr_data)
        .map_err(|_| "Failed to serialize QR data".to_string())?;

    let encrypted_payload = encrypt_payload(&payload_json)?;

    // Calculate expiration time
    let expires_at = expiration_hours.map(|hours| current_time + (hours * 3_600_000_000_000)); // hours to nanoseconds

    // Create QR code entry
    let qr_code = QRCode {
        id: qr_id.clone(),
        patient_id: caller,
        data_hash: hash_data(&payload_json),
        encrypted_payload,
        created_at: current_time,
        expires_at,
        is_active: true,
    };

    // Store QR code
    QR_CODES.with(|codes| {
        let mut codes = codes.borrow_mut();
        codes.insert(qr_id.clone(), qr_code);
    });

    // Add to patient's QR codes list
    PATIENT_QR_CODES.with(|patient_codes| {
        let mut patient_codes = patient_codes.borrow_mut();
        let codes = patient_codes.entry(caller).or_insert(Vec::new());
        codes.push(qr_id.clone());
    });

    Ok(qr_id)
}

#[ic_cdk::query]
pub fn get_qr_code(qr_id: String) -> Result<QRCode, String> {
    let caller = caller();

    QR_CODES.with(|codes| {
        let codes = codes.borrow();
        match codes.get(&qr_id) {
            Some(qr_code) => {
                // Check if caller is the patient who owns the QR code
                if qr_code.patient_id != caller {
                    return Err("Access denied".to_string());
                }

                // Check if QR code is still active and not expired
                if !qr_code.is_active {
                    return Err("QR code is inactive".to_string());
                }

                if let Some(expires_at) = qr_code.expires_at {
                    if ic_cdk::api::time() > expires_at {
                        return Err("QR code has expired".to_string());
                    }
                }

                Ok(qr_code.clone())
            }
            None => Err("QR code not found".to_string()),
        }
    })
}

#[ic_cdk::query]
pub fn get_patient_qr_codes() -> Vec<QRCode> {
    let caller = caller();

    PATIENT_QR_CODES.with(|patient_codes| {
        let patient_codes = patient_codes.borrow();
        let mut qr_codes = Vec::new();

        if let Some(qr_ids) = patient_codes.get(&caller) {
            QR_CODES.with(|codes| {
                let codes = codes.borrow();
                for qr_id in qr_ids {
                    if let Some(qr_code) = codes.get(qr_id) {
                        qr_codes.push(qr_code.clone());
                    }
                }
            });
        }

        qr_codes
    })
}

#[ic_cdk::query]
pub fn validate_qr_code(qr_id: String, access_token: String) -> Result<QRData, String> {
    QR_CODES.with(|codes| {
        let codes = codes.borrow();
        match codes.get(&qr_id) {
            Some(qr_code) => {
                // Check if QR code is active and not expired
                if !qr_code.is_active {
                    return Err("QR code is inactive".to_string());
                }

                if let Some(expires_at) = qr_code.expires_at {
                    if ic_cdk::api::time() > expires_at {
                        return Err("QR code has expired".to_string());
                    }
                }

                // Decrypt and validate the payload
                match decrypt_payload(&qr_code.encrypted_payload) {
                    Ok(payload_json) => {
                        match serde_json::from_str::<QRData>(&payload_json) {
                            Ok(qr_data) => {
                                // Validate access token
                                if qr_data.access_token != access_token {
                                    return Err("Invalid access token".to_string());
                                }

                                Ok(qr_data)
                            }
                            Err(_) => Err("Invalid QR data format".to_string()),
                        }
                    }
                    Err(e) => Err(format!("Failed to decrypt payload: {}", e)),
                }
            }
            None => Err("QR code not found".to_string()),
        }
    })
}

#[ic_cdk::update]
pub fn deactivate_qr_code(qr_id: String) -> Result<String, String> {
    let caller = caller();

    QR_CODES.with(|codes| {
        let mut codes = codes.borrow_mut();
        match codes.get_mut(&qr_id) {
            Some(qr_code) => {
                if qr_code.patient_id != caller {
                    return Err("Access denied".to_string());
                }

                qr_code.is_active = false;
                Ok("QR code deactivated successfully".to_string())
            }
            None => Err("QR code not found".to_string()),
        }
    })
}

#[ic_cdk::query]
pub fn get_qr_code_data(qr_id: String) -> Result<String, String> {
    let caller = caller();

    QR_CODES.with(|codes| {
        let codes = codes.borrow();
        match codes.get(&qr_id) {
            Some(qr_code) => {
                if qr_code.patient_id != caller {
                    return Err("Access denied".to_string());
                }

                decrypt_payload(&qr_code.encrypted_payload)
            }
            None => Err("QR code not found".to_string()),
        }
    })
}

fn generate_qr_id(patient_id: &Principal, timestamp: u64) -> String {
    let mut hasher = Sha256::new();
    hasher.update(patient_id.to_string().as_bytes());
    hasher.update(&timestamp.to_be_bytes());
    hasher.update(b"qr_code");
    format!("qr_{:x}", hasher.finalize())
}

fn generate_access_token(patient_id: &Principal, qr_id: &str, timestamp: u64) -> String {
    let mut hasher = Sha256::new();
    hasher.update(patient_id.to_string().as_bytes());
    hasher.update(qr_id.as_bytes());
    hasher.update(&timestamp.to_be_bytes());
    hasher.update(b"access_token");
    format!("{:x}", hasher.finalize())
}

fn hash_data(data: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(data.as_bytes());
    format!("{:x}", hasher.finalize())
}

fn encrypt_payload(payload: &str) -> Result<String, String> {
    // Simple base64 encoding for now - in production, use proper encryption
    Ok(general_purpose::STANDARD.encode(payload.as_bytes()))
}

fn decrypt_payload(encrypted_payload: &str) -> Result<String, String> {
    match general_purpose::STANDARD.decode(encrypted_payload) {
        Ok(bytes) => {
            String::from_utf8(bytes).map_err(|_| "Invalid UTF-8 data".to_string())
        }
        Err(_) => Err("Failed to decode payload".to_string()),
    }
}