use candid::{CandidType, Deserialize};
use ic_cdk::api::caller;
use candid::Principal;
use std::collections::HashMap;
use sha2::{Sha256, Digest};

#[derive(CandidType, Deserialize, Clone)]
pub struct User {
    pub id: Principal,
    pub name: String,
    pub email: String,
    pub role: UserRole,
    pub is_verified: bool,
    pub created_at: u64,
}

#[derive(CandidType, Deserialize, Clone)]
pub enum UserRole {
    Patient,
    HealthcareProvider,
    Admin,
}

thread_local! {
    static USERS: std::cell::RefCell<HashMap<Principal, User>> = std::cell::RefCell::new(HashMap::new());
    static USER_COUNT: std::cell::RefCell<u64> = std::cell::RefCell::new(0);
}

#[ic_cdk::update]
pub fn register_user(name: String, email: String, role: UserRole) -> Result<String, String> {
    let caller = caller();
    let current_time = ic_cdk::api::time();

    USERS.with(|users| {
        let mut users = users.borrow_mut();
        if users.contains_key(&caller) {
            return Err("User already registered".to_string());
        }

        let user = User {
            id: caller,
            name,
            email,
            role,
            is_verified: false,
            created_at: current_time,
        };

        users.insert(caller, user);
        Ok("User registered successfully".to_string())
    })
}

#[ic_cdk::query]
pub fn get_user() -> Result<User, String> {
    let caller = caller();
    USERS.with(|users| {
        let users = users.borrow();
        match users.get(&caller) {
            Some(user) => Ok(user.clone()),
            None => Err("User not found".to_string()),
        }
    })
}

#[ic_cdk::query]
pub fn get_user_by_id(user_id: Principal) -> Result<User, String> {
    USERS.with(|users| {
        let users = users.borrow();
        match users.get(&user_id) {
            Some(user) => Ok(user.clone()),
            None => Err("User not found".to_string()),
        }
    })
}

#[ic_cdk::update]
pub fn verify_user(user_id: Principal) -> Result<String, String> {
    // Only admins can verify users - simplified for now
    USERS.with(|users| {
        let mut users = users.borrow_mut();
        if let Some(user) = users.get_mut(&user_id) {
            user.is_verified = true;
            Ok("User verified successfully".to_string())
        } else {
            Err("User not found".to_string())
        }
    })
}

#[ic_cdk::query]
pub fn get_all_users() -> Vec<User> {
    USERS.with(|users| {
        let users = users.borrow();
        users.values().cloned().collect()
    })
}

#[ic_cdk::query]
pub fn is_user_verified(user_id: Principal) -> bool {
    USERS.with(|users| {
        let users = users.borrow();
        users.get(&user_id).map(|u| u.is_verified).unwrap_or(false)
    })
}