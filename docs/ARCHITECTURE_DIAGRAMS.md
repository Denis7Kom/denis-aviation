# Architecture diagrams

Reference: DA-ARCH · Version: 0.1.0 · Status: Draft  
Baseline: 3.11.1 / 60456ea5. Dashed relationships indicate optional or unverified deployment paths. Planned diagrams describe logical components, not deployed infrastructure.

## AS-IS: system context

```mermaid
flowchart TD
    V["Visitor / requester / admin"]
    P["GitHub Pages and service worker"]
    A["Firebase Auth"]
    D["Firestore and rules"]
    F["Optional Cloud Functions"]
    W["Cloudflare Worker and D1"]
    N["Telegram / browser push"]
    V --> P
    P --> A
    P --> D
    P -.-> F
    F -.-> D
    W -.-> D
    W -.-> N
    F -.-> N
    N -.-> V
```

Source: [engineering baseline](ENGINEERING_BASELINE.md) and [interface control document](ICD.md). Live deployment is unverified. Telegram and browser push have open defects.

## TO-BE: logical architecture

```mermaid
flowchart TD
    U["Public and authenticated browser"]
    P["Static pages and shared UI"]
    R["Trusted application services"]
    E["External observation adapters"]
    S["Persistent domain data"]
    N["Notification dispatcher"]
    U --> P
    P --> R
    E --> R
    R --> S
    R --> N
    N --> U
```

Existing request operations remain separate from the passenger domain. Implementation and hosting of trusted services are undecided. The external adapters normalize source and freshness; they do not establish booking ownership or completion on their own.

## TO-BE: booking confirmation

```mermaid
sequenceDiagram
    actor P as Passenger
    participant UI as Booking UI
    participant S as Trusted service
    participant D as Persistent data
    P->>UI: Choose class and seat
    UI->>S: Submit authenticated reservation
    S->>D: Atomically check and reserve
    alt Eligible and seat available
        D-->>S: Committed booking
        S-->>UI: Reference and ticket
        UI-->>P: Confirmed ticket reveal
    else Rejected or conflicting
        D-->>S: No new reservation
        S-->>UI: Recoverable outcome
        UI-->>P: Explain and preserve selections
    end
```

If the client loses the response, the same operation identity must allow recovery of the original outcome. Do not animate confirmation before the trusted service reports success. The diagram does not prescribe a storage engine or transaction API.

## TO-BE: flight state

```mermaid
stateDiagram-v2
    [*] --> Observed
    Observed --> PreDeparture
    PreDeparture --> Airborne
    Airborne --> Arrival
    Arrival --> Completed: Verified completion
    PreDeparture --> Cancelled
    Observed --> Uncertain: Missing evidence
    PreDeparture --> Uncertain: Disconnect
    Airborne --> Uncertain: Disconnect
    Arrival --> Uncertain: Disconnect
    Uncertain --> Observed: Reconcile stable identity
    Uncertain --> Completed: Verified evidence or review
    Uncertain --> Cancelled: Authorized resolution
```

This simplified state model is proposed. Exact phases, permitted transitions and evidence thresholds require design approval. Offline display is not a terminal flight state. See RAD and TCS-LIVE-02 for phase-specific gate and weather behavior.
