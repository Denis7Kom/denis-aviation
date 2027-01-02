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

## Flight of the planner: states and actions

DA-FR-184, 188, 330 to 337. Texts on the arrows in quotation marks are buttons of «Админка»; the others happen by themselves.

```mermaid
stateDiagram-v2
    state "Черновик" as Draft
    state "Запланирован" as Scheduled
    state "Опубликован, продажа открыта" as Published
    state "Допущен, продажа закрыта" as Released
    state "В полёте" as Departed
    state "Связь потеряна" as Lost
    state "Завершён" as Completed
    state "Отменён" as Cancelled
    [*] --> Draft
    Draft --> Scheduled: «Изменить»
    Draft --> Published: «Опубликовать»
    Scheduled --> Published: «Опубликовать»
    Published --> Draft: «Снять с публикации», без билетов
    Published --> Released: «Допущен»
    Released --> Published: Допуск снят или рейс изменён
    Published --> Departed: Начало движения
    Released --> Departed: Начало движения
    Departed --> Completed: Прилёт, часы начислены
    Departed --> Lost: 10 минут без связи
    Lost --> Departed: Снова виден в воздухе, до 12 часов
    Lost --> Completed: «Завершить», часы
    Draft --> Completed: «Завершить»
    Scheduled --> Completed: «Завершить»
    Published --> Completed: «Завершить»
    Released --> Completed: «Завершить»
    Departed --> Completed: «Завершить» вручную
    Lost --> Cancelled: «Отменить рейс»
    Scheduled --> Cancelled: «Отменить рейс» или 3 часа без вылета
    Published --> Cancelled: «Отменить рейс» или 3 часа без вылета
    Released --> Cancelled: «Отменить рейс» или 3 часа без вылета
    Published --> Published: Связь потеряна у гейта, продажа и билеты остаются
```

| Button               | Offered when                                     | Tickets                                 | Passengers are told    | Asked first              |
| -------------------- | ------------------------------------------------ | --------------------------------------- | ---------------------- | ------------------------ |
| «Опубликовать»       | Draft, scheduled                                 | The sale opens                          | Those who asked for it | No                       |
| «Снять с публикации» | Published without tickets                        | The sale closes                         | No                     | No                       |
| «Изменить»: time     | Before the departure                             | Stay, new time                          | Yes                    | Window, if there are any |
| «Изменить»: type     | Before the departure, not against the filed type | Replaced by new ones                    | Yes                    | Window, if there are any |
| «Изменить»: route    | Before the departure, without tickets            | None                                    | No                     | No                       |
| «Допущен»            | Before the departure, checklist complete         | The sale closes, green stamp            | No                     | The checklist itself     |
| «Отменить рейс»      | Before the departure, or contact lost            | «Отменён»                               | Yes                    | Window                   |
| «Завершить»          | Any non-terminal flight                          | Hours to entered arrival or server time | No                     | Window with the time     |
| «Удалить»            | Draft, scheduled, completed, cancelled           | Not changed                             | No                     | Window                   |

One flight has one identifier in the planner, in VATSIM and on the ticket. A change that makes the filed plan another flight gives the plan a new identifier, so that the two never disagree (DA-FR-331).

## Ticket: states seen by the passenger

DA-FR-370, 371 (#457). `booking-service/ticket-course.js` decides, `src/account/ticket-state.js` holds the words.

```mermaid
stateDiagram-v2
  [*] --> Confirmed: ticket bought
  Confirmed --> Released: checklist signed
  Released --> Confirmed: release withdrawn
  Confirmed --> InFlight: first movement
  Released --> InFlight: first movement
  InFlight --> HoursChecked: no contact for 10 minutes
  HoursChecked --> InFlight: seen again in the air
  InFlight --> Arrived: standing at the arrival airport
  HoursChecked --> Arrived: owner enters the arrival time
  Arrived --> Completed: hours credited
  HoursChecked --> CompletedWithoutHours: automatic arrival without reliable timing
  HoursChecked --> CompletedWithoutHours: 12 hours, not in the planner
  Confirmed --> Cancelled: flight or ticket cancelled
  Released --> Cancelled: flight or ticket cancelled
  Confirmed --> Replaced: another type, new ticket
  Released --> Replaced: another type, new ticket
  Completed --> [*]
  CompletedWithoutHours --> [*]
  Cancelled --> [*]
  Replaced --> [*]
```

## A completed flight: hours, log and aircraft

DA-FR-391, 394. A flight completes by itself or by «Завершить»; the order of the flights does not matter.

```mermaid
flowchart TD
    A["Прилёт виден в VATSIM"] --> Q["Очередь завершённых рейсов"]
    B["«Завершить»: указанное или текущее время"] --> Q
    Q -->|"по одному, каждый один раз"| H["Часы пассажирам"]
    Q --> L["Запись в журнале"]
    A --> P["Самолёт: место, рейсы, налёт"]
    B --> P
    C["«Отменить рейс»"] --> F["Самолёт свободен, налёт прежний"]
```

## «Кто на борту»: flight overview

DA-FR-390.

```mermaid
flowchart TD
    S["Открыта «Админка» или прошла минута"] --> A["Запрос списка бортов с правом passengers"]
    A --> L["Текущий рейс VATSIM, если он ещё идёт или запланирован"]
    A --> F["Будущие запланированные и опубликованные рейсы по времени вылета"]
    L --> M["Одна карточка на рейс: схема мест, занятость, пассажиры"]
    F --> M
    W["«Кто на борту» из расписания или чеклиста"] --> C["Фокус на карточке выбранного рейса"]
    M --> C
```

## Request: statuses

DA-FR-338. Verified Google project owner may move between any two distinct noncancelled states. The passenger can cancel their own New, Review or Confirmed request. Staff use their separate restricted service (New → Review/Declined, Review → Declined).

```mermaid
stateDiagram-v2
    state "Новая" as New
    state "Рассматривается" as Review
    state "Подтверждена" as Confirmed
    state "Отклонена" as Declined
    state "Завершена" as Completed
    state "Отменена" as Cancelled
    [*] --> New
    New --> Review
    New --> Confirmed
    New --> Declined
    New --> Completed
    Review --> New
    Review --> Confirmed
    Review --> Declined
    Review --> Completed
    Confirmed --> New
    Confirmed --> Review
    Confirmed --> Declined
    Confirmed --> Completed
    Declined --> New
    Declined --> Review
    Declined --> Confirmed
    Declined --> Completed
    Completed --> New
    Completed --> Review
    Completed --> Confirmed
    Completed --> Declined
    New --> Cancelled
    Review --> Cancelled
    Confirmed --> Cancelled
    Cancelled --> [*]
```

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
