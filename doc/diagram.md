```mermaid
graph TB
    subgraph "Frontend Layer"
        PP[Patient Portal<br/>React/TypeScript]
        HPP[Healthcare Provider Portal<br/>React/TypeScript]
        MSA[Mobile Scanner App<br/>React Native]
    end

    subgraph "ICP Canisters"
        IMC[Identity Management Canister<br/>Motoko/Rust]
        MRC[Medical Records Canister<br/>Motoko/Rust]
        ACC[Access Control Canister<br/>Motoko/Rust]
        QRC[QR Code Generation Canister<br/>Motoko/Rust]
    end

    subgraph "External Integrations"
        II[Internet Identity]
        HIE[Health Information Exchange]
        EHR[Electronic Health Records]
        DID[Decentralized Identifiers]
    end

    PP --> IMC
    PP --> MRC
    HPP --> MRC
    HPP --> ACC
    MSA --> QRC
    MSA --> MRC

    IMC --> II
    MRC --> HIE
    MRC --> EHR
    ACC --> DID

    ACC -.-> MRC
    QRC -.-> MRC

    style PP fill:#e1f5fe
    style HPP fill:#e1f5fe
    style MSA fill:#e1f5fe
    style IMC fill:#fff3e0
    style MRC fill:#fff3e0
    style ACC fill:#fff3e0
    style QRC fill:#fff3e0
    style II fill:#f3e5f5
    style HIE fill:#f3e5f5
    style EHR fill:#f3e5f5
    style DID fill:#f3e5f5
```

```mermaid
sequenceDiagram
    participant Patient
    participant Scanner
    participant MobileApp
    participant AccessControl
    participant MedicalRecords
    participant IdentityService

    Patient->>Scanner: Present Smart Health Card
    Scanner->>MobileApp: Scan QR Code
    MobileApp->>AccessControl: Verify Access Permissions
    AccessControl->>IdentityService: Authenticate User
    IdentityService-->>AccessControl: Authentication Result
    alt Authorized
        AccessControl->>MedicalRecords: Request Encrypted Data
        MedicalRecords-->>AccessControl: Encrypted Medical History
        AccessControl->>MobileApp: Decrypted Medical Data
        MobileApp->>Scanner: Display Verified History
    else Not Authorized
        AccessControl->>MobileApp: Access Denied
        MobileApp->>Scanner: Show Error Message
    end
```

```mermaid
stateDiagram-v2
    [*] --> CardPresented
    CardPresented --> QRScanned: Scan QR Code
    QRScanned --> AccessVerification: Extract User ID
    AccessVerification --> IdentityCheck: Verify Permissions
    IdentityCheck --> Authorized: Valid Identity
    IdentityCheck --> Denied: Invalid Identity
    Authorized --> DataRetrieval: Request Records
    DataRetrieval --> DataDecryption: Retrieve Encrypted Data
    DataDecryption --> DisplayHistory: Decrypt & Display
    DisplayHistory --> [*]
    Denied --> [*]
    DataRetrieval --> ErrorHandling: Data Unavailable
    ErrorHandling --> [*]
```

```mermaid
pie title Security Components Distribution
    "Encryption" : 30
    "Access Control" : 25
    "Identity Management" : 20
    "Audit Logging" : 15
    "Zero-Knowledge Proofs" : 10
```

