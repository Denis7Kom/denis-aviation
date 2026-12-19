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

## TO-BE: actors and use cases

```mermaid
flowchart TD
    V["Visitor"] --> P["Browse pages and live flight"]
    U["Authenticated passenger"] --> B["Book / cancel / view ticket"]
    U --> L["View journeys and preferences"]
    A["Authorized administrator"] --> M["Manage flight, gates and manifest"]
```

Existing requests remain available as a separate domain. Authorization is enforced by trusted services and data rules.

## TO-BE: gate change and notification

```mermaid
sequenceDiagram
    actor A as Administrator
    participant S as Trusted service
    participant D as Domain data
    participant N as Notification dispatcher
    A->>S: Change planned or actual gate
    S->>D: Validate, persist and audit
    D-->>S: Committed change
    S->>N: Eligible gate-change event
    N->>D: Check recipient and consent
    alt Authorized opted-in passenger
        N-->>D: Record delivery outcome
    else Not eligible
        N-->>D: Record suppression as appropriate
    end
```

Channel-specific delivery and retry behavior remain design decisions. Provider acceptance does not prove display to the intended user.

## TO-BE: loyalty credit

```mermaid
flowchart TD
    F["Flight completion evidence"] --> E{"Eligible completed booking?"}
    E -->|No| N["No credit"]
    E -->|Yes| L["Idempotent ledger entry"]
    L --> P["Private statistics and tier"]
    L --> C{"Public consent?"}
    C -->|Yes| R["Minimal leaderboard projection"]
    C -->|No| H["Exclude from public view"]
```

An invalidated credit has an auditable reversal; public consent and ranking policy remain pending.

## AS-IS: release boundaries

```mermaid
flowchart TD
    G["Source repository"] --> CI["Pull request checks"]
    CI --> M["Approved main revision"]
    M --> P["Static Pages assets"]
    M --> W["Cloudflare web asset packaging"]
    M -.-> F["Separately managed Firebase"]
    M -.-> N["Separately managed notifier"]
```

The diagram represents independent deployment boundaries, not evidence that the services have been deployed. See [pipeline](PIPELINE.md) and [release guide](RELEASE.md).

## TO-BE: notification state

```mermaid
stateDiagram-v2
    [*] --> Eligible
    Eligible --> Suppressed: Consent absent
    Eligible --> Queued: Consent and recipient valid
    Queued --> Attempted
    Attempted --> Accepted: Provider accepts
    Attempted --> Retry: Transient failure
    Attempted --> Failed: Terminal failure
    Retry --> Queued: Policy permits retry
    Retry --> Suppressed: Consent withdrawn
```

Provider acceptance is a transport result; user-device display requires separate evidence. Exact retry and retention parameters are undecided.

## AS-IS: request submission

```mermaid
sequenceDiagram
    actor U as Requester
    participant UI as Request UI
    participant A as Firebase Auth
    participant D as Firestore
    U->>UI: Sign in
    UI->>A: Google authentication
    A-->>UI: Authenticated session
    U->>UI: Submit validated request
    UI->>D: Direct creation when enabled
    D-->>UI: Authorized result or error
```

This represents the direct client path in repository code; the optional trusted Functions path is separate and its active configuration is unverified. See [ICD](ICD.md) and [data model](DATA_MODEL.md).

## TO-BE: logical domain class diagram

```mermaid
classDiagram
    class Flight
    class CabinConfiguration
    class Booking
    class Account
    class LoyaltyLedger
    Flight --> CabinConfiguration : uses
    Booking --> Flight : references
    Booking --> Account : belongs to
    LoyaltyLedger --> Account : credits
    LoyaltyLedger --> Flight : derives evidence from
```

The names describe conceptual domain responsibilities, not JavaScript class names or a committed schema. Storage implementation and detailed contracts are pending.

## TO-BE: booking activity

```mermaid
flowchart TD
    C["Choose configured class and seat"] --> D["Enter minimum details"]
    D --> R["Review zero-total fare"]
    R --> S{"Trusted reservation succeeds?"}
    S -->|Yes| T["Save and reveal ticket"]
    S -->|Conflict or failure| E["Explain and preserve selections"]
    E --> C
```

This activity represents the user journey across the detailed booking states. Confirmation and ticket issuance depend on successful reservation. See [DPD](DPD.md) and TCS-BOOK-02–06.
