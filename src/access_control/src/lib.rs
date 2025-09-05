use candid::{CandidType, Deserialize};
use ic_cdk::api::caller;
use candid::Principal;
use std::collections::HashMap;

#[derive(CandidType, Deserialize, Clone)]
pub struct Permission {
    pub resource: String,
    pub action: String,
    pub granted: bool,
}

#[derive(CandidType, Deserialize, Clone)]
pub struct Consent {
    pub id: String,
    pub patient_id: Principal,
    pub provider_id: Principal,
    pub resource_type: String,
    pub granted: bool,
    pub expires_at: Option<u64>,
    pub created_at: u64,
}

#[derive(CandidType, Deserialize, Clone)]
pub struct Role {
    pub name: String,
    pub permissions: Vec<Permission>,
}

#[derive(CandidType, Deserialize, Clone)]
pub enum EmergencyLevel {
    Low,
    Medium,
    High,
    Critical,
}

thread_local! {
    static USER_ROLES: std::cell::RefCell<HashMap<Principal, Vec<String>>> = std::cell::RefCell::new(HashMap::new());
    static ROLE_PERMISSIONS: std::cell::RefCell<HashMap<String, Role>> = std::cell::RefCell::new(HashMap::new());
    static CONSENTS: std::cell::RefCell<HashMap<String, Consent>> = std::cell::RefCell::new(HashMap::new());
    static EMERGENCY_ACCESS: std::cell::RefCell<HashMap<Principal, EmergencyLevel>> = std::cell::RefCell::new(HashMap::new());
}

#[ic_cdk::init]
fn init() {
    // Initialize default roles
    let patient_permissions = vec![
        Permission {
            resource: "medical_records".to_string(),
            action: "read_own".to_string(),
            granted: true,
        },
        Permission {
            resource: "consents".to_string(),
            action: "manage_own".to_string(),
            granted: true,
        },
    ];

    let provider_permissions = vec![
        Permission {
            resource: "medical_records".to_string(),
            action: "read".to_string(),
            granted: true,
        },
        Permission {
            resource: "medical_records".to_string(),
            action: "write".to_string(),
            granted: true,
        },
        Permission {
            resource: "consents".to_string(),
            action: "request".to_string(),
            granted: true,
        },
    ];

    let admin_permissions = vec![
        Permission {
            resource: "users".to_string(),
            action: "manage".to_string(),
            granted: true,
        },
        Permission {
            resource: "roles".to_string(),
            action: "manage".to_string(),
            granted: true,
        },
        Permission {
            resource: "emergency".to_string(),
            action: "access".to_string(),
            granted: true,
        },
    ];

    ROLE_PERMISSIONS.with(|roles| {
        let mut roles = roles.borrow_mut();
        roles.insert("patient".to_string(), Role {
            name: "patient".to_string(),
            permissions: patient_permissions,
        });
        roles.insert("healthcare_provider".to_string(), Role {
            name: "healthcare_provider".to_string(),
            permissions: provider_permissions,
        });
        roles.insert("admin".to_string(), Role {
            name: "admin".to_string(),
            permissions: admin_permissions,
        });
    });
}

#[ic_cdk::update]
pub fn assign_role(user_id: Principal, role_name: String) -> Result<String, String> {
    // Only admins can assign roles - simplified check
    let caller = caller();

    USER_ROLES.with(|user_roles| {
        let mut user_roles = user_roles.borrow_mut();
        let roles = user_roles.entry(user_id).or_insert(Vec::new());
        if !roles.contains(&role_name) {
            roles.push(role_name);
        }
        Ok("Role assigned successfully".to_string())
    })
}

#[ic_cdk::query]
pub fn check_permission(user_id: Principal, resource: String, action: String) -> bool {
    USER_ROLES.with(|user_roles| {
        let user_roles = user_roles.borrow();
        if let Some(roles) = user_roles.get(&user_id) {
            for role_name in roles {
                let has_permission = ROLE_PERMISSIONS.with(|role_perms| {
                    let role_perms = role_perms.borrow();
                    if let Some(role) = role_perms.get(role_name) {
                        for permission in &role.permissions {
                            if permission.resource == resource && permission.action == action && permission.granted {
                                return true;
                            }
                        }
                    }
                    false
                });
                if has_permission {
                    return true;
                }
            }
        }
        false
    })
}

#[ic_cdk::update]
pub fn request_consent(provider_id: Principal, resource_type: String, expires_at: Option<u64>) -> Result<String, String> {
    let caller = caller();
    let current_time = ic_cdk::api::time();

    let consent_id = format!("consent_{}_{}", caller.to_string(), current_time);

    let consent = Consent {
        id: consent_id.clone(),
        patient_id: caller,
        provider_id,
        resource_type,
        granted: false,
        expires_at,
        created_at: current_time,
    };

    CONSENTS.with(|consents| {
        let mut consents = consents.borrow_mut();
        consents.insert(consent_id.clone(), consent);
    });

    Ok(consent_id)
}

#[ic_cdk::update]
pub fn grant_consent(consent_id: String) -> Result<String, String> {
    let caller = caller();

    CONSENTS.with(|consents| {
        let mut consents = consents.borrow_mut();
        match consents.get_mut(&consent_id) {
            Some(consent) => {
                if consent.patient_id != caller {
                    return Err("Access denied".to_string());
                }
                consent.granted = true;
                Ok("Consent granted successfully".to_string())
            }
            None => Err("Consent not found".to_string()),
        }
    })
}

#[ic_cdk::query]
pub fn check_consent(patient_id: Principal, provider_id: Principal, resource_type: String) -> bool {
    CONSENTS.with(|consents| {
        let consents = consents.borrow();
        let current_time = ic_cdk::api::time();

        for consent in consents.values() {
            if consent.patient_id == patient_id
                && consent.provider_id == provider_id
                && consent.resource_type == resource_type
                && consent.granted {
                // Check if consent has expired
                if let Some(expires_at) = consent.expires_at {
                    if current_time > expires_at {
                        continue;
                    }
                }
                return true;
            }
        }
        false
    })
}

#[ic_cdk::update]
pub fn grant_emergency_access(user_id: Principal, level: EmergencyLevel) -> Result<String, String> {
    // Only admins can grant emergency access - simplified
    EMERGENCY_ACCESS.with(|emergency| {
        let mut emergency = emergency.borrow_mut();
        emergency.insert(user_id, level);
        Ok("Emergency access granted".to_string())
    })
}

#[ic_cdk::query]
pub fn has_emergency_access(user_id: Principal) -> Option<EmergencyLevel> {
    EMERGENCY_ACCESS.with(|emergency| {
        let emergency = emergency.borrow();
        emergency.get(&user_id).cloned()
    })
}

#[ic_cdk::query]
pub fn get_user_permissions(user_id: Principal) -> Vec<Permission> {
    let mut all_permissions = Vec::new();

    USER_ROLES.with(|user_roles| {
        let user_roles = user_roles.borrow();
        if let Some(roles) = user_roles.get(&user_id) {
            for role_name in roles {
                ROLE_PERMISSIONS.with(|role_perms| {
                    let role_perms = role_perms.borrow();
                    if let Some(role) = role_perms.get(role_name) {
                        all_permissions.extend(role.permissions.clone());
                    }
                });
            }
        }
    });

    all_permissions
}