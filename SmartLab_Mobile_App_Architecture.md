# SmartLab Mobile App Architecture

**Project:** Smart Lab Equipment Lending & Tracking System (SmartLab), Group 4, AAU
**Based on:** Semester Project Proposal (d.md)
**Stack from the proposal:** React Native (Expo) app · Node.js + PostgreSQL server · Web dashboard · Email notifications

---

## 1. What the app must do

| Proposal requirement | Where the app handles it |
|---|---|
| Scan the AAU ID QR (file number) and item QR labels with the phone camera | `Scanner` module (Section 6) |
| Register students: link file number, name, ID number, university email | Assistant: Register Student screen |
| Labelled items scanned; small items picked from catalog with a quantity | Checkout cart (Section 7.1) |
| Refuse checkout if the student has unreturned items | Server enforces it; app shows the refusal right after the ID scan |
| Confirm the list and due time; email confirmation | Checkout confirm screen; server sends the email |
| Return: scan items, mark good or damaged | Return flow (Section 7.2) |
| Student mode: availability and own loans with due times | Student tabs |
| Needs internet to record transactions | Online-only writes with clear error and retry (Section 10) |
| Checkout in 60 seconds or less | Continuous scanning, no extra taps (Section 12) |

One app, **two roles**: `ASSISTANT` (lab assistant) and `STUDENT`. Staff admin work (catalog editing, reports) stays in the web dashboard, not the app.

---

## 2. System context

```mermaid
flowchart LR
    subgraph Phone["Smartphone"]
        APP["SmartLab App<br/>(React Native / Expo)"]
        CAM["Camera"]
    end
    APP -- "HTTPS + JSON (REST)" --> API["Node.js API server"]
    CAM --> APP
    API --> DB[("PostgreSQL")]
    API --> JOBS["Scheduler<br/>(reminder and overdue jobs)"]
    JOBS --> MAIL["Email service<br/>(SMTP or transactional API)"]
    API --> MAIL
    DASH["Staff Web Dashboard"] -- HTTPS --> API
    MAIL --> STU["Student university inbox"]
```

The app is a **thin client**. All rules (lending block, stock counts, due times, emails) live on the server, so the app, the dashboard and any future hardware (see the mechatronics file) follow the same logic.

---

## 3. Technology choices

| Concern | Choice | Why |
|---|---|---|
| Framework | **Expo (React Native) + TypeScript** | Named in the proposal; one codebase for Android and iOS; TypeScript catches API shape mistakes early |
| Navigation | **Expo Router** (file-based) | Separate route groups per role are simple to guard |
| QR scanning | **`expo-camera`** (`CameraView` with `barcodeScannerSettings={{ barcodeTypes: ['qr'] }}`) | Built in, no native module setup, works in Expo Go for development |
| Server state | **TanStack Query** | Caching, refetching, loading and error states for catalog and loans |
| Local UI state | **Zustand** | Small store for the checkout and return cart |
| Forms and validation | **react-hook-form + zod** | Same zod schemas can be shared with the Node server |
| HTTP | `fetch` wrapper (or axios) with auth header and an idempotency key | Section 9 |
| Secure storage | **`expo-secure-store`** | Stores access and refresh tokens |
| Feedback | `expo-haptics` + a short beep (`expo-audio`) | Confirms each scan without looking at the screen |
| Dates | `date-fns` | Due time display and countdowns |
| Builds | **EAS Build** (APK for the lab phone) | Install on the lab phone without the Play Store |

---

## 4. App layers

```mermaid
flowchart TB
    UI["Screens and components<br/>(app/ routes, components/)"]
    FEAT["Feature hooks<br/>(useCheckout, useReturn, useStudentLoans)"]
    STORE["Cart store (Zustand)"]
    QUERY["TanStack Query cache"]
    API["API client<br/>(auth, retries, idempotency, error mapping)"]
    SCAN["Scanner service<br/>(camera, QR parsing, debounce)"]
    SEC["Secure storage (tokens)"]

    UI --> FEAT
    UI --> SCAN
    FEAT --> STORE
    FEAT --> QUERY
    QUERY --> API
    API --> SEC
    SCAN --> FEAT
```

Rules for the layers:

- **Screens** only render and call feature hooks. They never call `fetch` directly.
- **Feature hooks** hold the workflow logic for one flow (checkout, return, registration).
- **API client** is the only code that talks to the network.
- **Scanner service** turns raw camera text into a typed result (`StudentQR`, `ItemQR` or `Unknown`). It knows nothing about checkout.

---

## 5. Folder structure

```
smartlab-app/
├── app/                              # Expo Router routes
│   ├── _layout.tsx                   # Providers: QueryClient, auth, theme
│   ├── index.tsx                     # Redirects by role after login
│   ├── (auth)/
│   │   ├── login.tsx                 # Email + password (assistant) / email code (student)
│   │   └── verify-code.tsx
│   ├── (assistant)/                  # Guarded: role === ASSISTANT
│   │   ├── _layout.tsx               # Tabs: Counter, Loans, Items, Profile
│   │   ├── counter/index.tsx         # Start: Checkout | Return | Register
│   │   ├── checkout/scan-student.tsx
│   │   ├── checkout/cart.tsx         # Scan items + add small items
│   │   ├── checkout/confirm.tsx      # Due time, final list, submit
│   │   ├── return/scan-student.tsx
│   │   ├── return/items.tsx          # Scan items, mark good/damaged
│   │   ├── register/scan-id.tsx
│   │   ├── register/details.tsx
│   │   ├── loans/index.tsx           # Active and overdue loans
│   │   └── items/[id].tsx            # Item detail and current holder
│   └── (student)/                    # Guarded: role === STUDENT
│       ├── _layout.tsx               # Tabs: Availability, My Items, Profile
│       ├── availability/index.tsx
│       ├── availability/[typeId].tsx
│       └── my-items/index.tsx
├── src/
│   ├── api/
│   │   ├── client.ts                 # fetch wrapper, token refresh, error mapping
│   │   ├── endpoints.ts              # Typed functions, one per endpoint
│   │   └── schemas.ts                # zod schemas shared with the server
│   ├── features/
│   │   ├── auth/                     # AuthProvider, useAuth, role guard
│   │   ├── checkout/                 # useCheckout, cart store
│   │   ├── return/                   # useReturn
│   │   ├── registration/
│   │   └── catalog/                  # useCatalog, useAvailability
│   ├── scanner/
│   │   ├── ScannerView.tsx           # CameraView wrapper, viewfinder, torch toggle
│   │   ├── parseQr.ts                # Raw text -> StudentQR | ItemQR | Unknown
│   │   └── useScanDebounce.ts        # Ignore the same code for ~1.5 s
│   ├── components/                   # Buttons, ItemRow, LoanCard, StatusBadge, EmptyState
│   ├── lib/                          # dates, haptics, sounds, idempotency key
│   └── theme/
├── app.config.ts                     # Camera permission text, API URL per environment
└── eas.json
```

---

## 6. QR scanning design

### 6.1 Two kinds of QR codes

| Code | Content | Who makes it |
|---|---|---|
| AAU ID card | Student file number, in the university's existing format | University (we cannot change it) |
| Item label | Our own format, for example `SL:ITEM:<asset_tag>`, e.g. `SL:ITEM:ESP32-0007` | We print them |

The prefix `SL:ITEM:` lets the app tell an item label from an ID card instantly and reject random QR codes (Wi-Fi codes, URLs).

**First task in week 1:** scan 10 to 20 real AAU ID cards and write down the exact text they contain. `parseQr.ts` must match that format with a regular expression. Do not assume it.

### 6.2 `parseQr` contract

```ts
type ScanResult =
  | { kind: 'student'; fileNumber: string }
  | { kind: 'item'; assetTag: string }
  | { kind: 'unknown'; raw: string };
```

Each screen accepts only what it expects. The Scan Student screen ignores item codes with a hint ("That is an item label, scan the ID card"), and the Cart screen does the reverse.

### 6.3 Scanner behaviour

- **Continuous scan mode** on the cart screen: the camera stays open, every new item is added with a beep and haptic tick. This is what makes the 60-second target realistic.
- **Debounce:** ignore the same code for about 1.5 seconds so one label is not added twice.
- **Duplicate guard:** an item already in the cart shows "Already added" instead of adding again.
- **Torch toggle** for dim benches; this helps the 90% scan success target.
- **Manual entry fallback:** type the asset tag or file number if a label is damaged.

---

## 7. Main flows

### 7.1 Checkout

```mermaid
sequenceDiagram
    actor LA as Lab assistant
    participant App
    participant API
    participant DB as PostgreSQL
    participant Mail

    LA->>App: Scan student AAU ID
    App->>API: GET /students/by-file/{fileNumber}
    API->>DB: Find student and open loans
    API-->>App: Student + canBorrow (false if open loans)
    alt Student has unreturned items
        App-->>LA: Red banner "Blocked: 2 items not returned" + list
    else Student not registered
        App-->>LA: "Not registered" -> go to Register
    else Allowed
        loop Each labelled item
            LA->>App: Scan item QR
            App->>API: GET /items/by-tag/{assetTag}
            API-->>App: Item (status must be AVAILABLE)
        end
        LA->>App: Add small items from catalog + quantity
        LA->>App: Pick due time, confirm
        App->>API: POST /loans (Idempotency-Key)
        API->>DB: One transaction: re-check rule, lock items, decrement stock, insert loan
        API-->>App: 201 Loan created
        API->>Mail: Confirmation email
        App-->>LA: Success screen
    end
```

Key point: the app shows `canBorrow` early so the assistant does not waste time, but **the server checks the rule again inside the transaction** when the loan is created. The app's check is for speed, the server's check is the real one.

### 7.2 Return

1. Scan the student ID. The app loads the student's open loan.
2. Scan each returned item. The app ticks it off the loan list. Items not on the loan show "Not borrowed by this student".
3. Confirm small item quantities (returned quantity may be less than borrowed).
4. Mark each item **Good** or **Damaged** (optional note).
5. `POST /loans/{id}/returns`. The server updates item status and stock, closes the loan if everything is back, and sends the return email.
6. If anything is still missing, the screen shows what is outstanding, and the student stays blocked.

### 7.3 Registration

1. Scan the AAU ID. If the file number already exists, show the existing student.
2. Enter name, ID number and university email.
3. `POST /students`. The server validates the email domain (the AAU email domain) and uniqueness of the file number.
4. Optional: the server emails a welcome link so the student can sign in to student mode.

### 7.4 Student mode

- **Availability:** list of item types with available counts, search and category filter. Pull to refresh.
- **My Items:** current loan with due time, a countdown, and an overdue badge. History of past loans.
- Read-only. Students cannot create loans from their phone.

---

## 8. Data model (as seen by the app)

```mermaid
erDiagram
    STUDENT ||--o{ LOAN : has
    LOAN ||--|{ LOAN_LINE : contains
    ITEM_TYPE ||--o{ ITEM : "unit of"
    ITEM_TYPE ||--o{ LOAN_LINE : "small items by qty"
    ITEM ||--o{ LOAN_LINE : "labelled item"
    STAFF ||--o{ LOAN : "issued by"

    STUDENT {
        uuid id
        string fileNumber "from AAU ID QR, unique"
        string idNumber
        string fullName
        string email "university email"
    }
    ITEM_TYPE {
        uuid id
        string name "e.g. Arduino Uno, LED 5mm"
        string category
        bool tracked "true = QR per unit, false = by quantity"
        int stockQty "for untracked types"
    }
    ITEM {
        uuid id
        string assetTag "printed in QR"
        enum status "AVAILABLE, ON_LOAN, DAMAGED, RETIRED"
    }
    LOAN {
        uuid id
        datetime createdAt
        datetime dueAt
        enum status "OPEN, CLOSED"
    }
    LOAN_LINE {
        uuid id
        int qty "1 for labelled items"
        int returnedQty
        enum condition "GOOD, DAMAGED, null"
    }
    STAFF {
        uuid id
        string email
        enum role "ASSISTANT, ADMIN"
    }
```

Database-side protections the server should have (the app relies on them):

- Partial unique index: **one OPEN loan per student** (`UNIQUE (student_id) WHERE status = 'OPEN'`). This makes the lending rule impossible to break, even with two phones at once.
- `stock_qty >= 0` check constraint on small items.
- Status change on a labelled item uses `SELECT ... FOR UPDATE` so two counters cannot lend the same unit.

---

## 9. API contract used by the app

All endpoints are under `/api/v1`, JSON, bearer token auth.

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | `/auth/login` | assistant | Email + password, returns tokens |
| POST | `/auth/student/request-code` | student | Sends a 6-digit code to the university email |
| POST | `/auth/student/verify-code` | student | Returns tokens |
| POST | `/auth/refresh` | any | New access token |
| GET | `/students/by-file/{fileNumber}` | assistant | Student, open loan, `canBorrow` |
| POST | `/students` | assistant | Register a student |
| GET | `/items/by-tag/{assetTag}` | assistant | One labelled item and its status |
| GET | `/item-types?search=&category=` | any | Catalog with available counts |
| POST | `/loans` | assistant | Create a loan (checkout) |
| POST | `/loans/{id}/returns` | assistant | Record returned lines and condition |
| GET | `/loans?status=OPEN&overdue=true` | assistant | Counter list of active and overdue loans |
| GET | `/me/loans` | student | Own current and past loans |

**Checkout request:**

```json
{
  "studentId": "b6f1...",
  "dueAt": "2026-12-12T17:00:00+03:00",
  "lines": [
    { "itemId": "9c2e..." },
    { "itemId": "41aa..." },
    { "itemTypeId": "led-5mm-red", "qty": 10 }
  ]
}
```

**Error format** (the app maps `code` to a friendly message):

```json
{ "code": "STUDENT_HAS_OPEN_LOAN", "message": "...", "details": { "openItems": [...] } }
```

Error codes to handle: `STUDENT_NOT_FOUND`, `STUDENT_HAS_OPEN_LOAN`, `ITEM_NOT_AVAILABLE`, `INSUFFICIENT_STOCK`, `ITEM_NOT_IN_LOAN`, `VALIDATION_ERROR`, `UNAUTHORIZED`.

**Idempotency:** every `POST /loans` and `POST /loans/{id}/returns` carries an `Idempotency-Key` header (a UUID made when the confirm screen opens). If the network drops after the server saved the loan and the assistant presses Retry, the server returns the same loan instead of creating a second one.

---

## 10. Connectivity and errors

The proposal says the app needs internet to record transactions. Keep it that way (no offline queue; offline sync for a lending system is hard to get right in 5 weeks), but handle it well:

- An **offline banner** at the top (from `@react-native-community/netinfo`).
- The cart is kept in the Zustand store (persisted with AsyncStorage), so a dropped connection does not lose the scanned items.
- Confirm button shows a spinner and is disabled while submitting; on failure it shows **Retry**, which reuses the same idempotency key.
- Read screens (catalog, loans) show cached data with a "Last updated" time when offline.

---

## 11. Security

| Risk | Control |
|---|---|
| Someone uses another person's ID card | Assistant checks the photo on the card (as stated in the proposal). The app shows the student's name in large text after the scan to make this check easy |
| Student signs in as someone else | Student login is a code sent to the **university email**, not the ID QR. The file number alone never logs anyone in |
| Student calls assistant endpoints | Server checks the role on every endpoint; the app's route guards are only for the interface |
| Token theft | Short-lived access token (15 min) + refresh token in `expo-secure-store` |
| Fake item QR codes | Server only accepts asset tags that exist in the database |
| Lab phone left unlocked | Auto sign-out of assistant mode after 30 min idle, PIN to unlock |
| Student personal data | HTTPS only; students only see their own loans |

---

## 12. Meeting the performance targets

| Target (from proposal) | Design support | How to measure in the app |
|---|---|---|
| ≥ 90% scan success | Torch toggle, viewfinder guide, laminated labels at ≥ 2.5 cm, high QR error correction (level Q or H) when printing labels | Log every scan attempt and result to the server (`scan_events` table) during the pilot |
| ≤ 60 s checkout | Continuous scanning, default due time pre-filled (e.g. end of day), recently used small items at the top of the picker | Record `startedAt` (ID scan) and `confirmedAt`; the server stores the duration |
| Lending rule always enforced | Server transaction + partial unique index | Automated tests: student with open loan, two simultaneous checkouts |
| Reminder 24 h before due | Server scheduler | Compare `email_log.sentAt` with `loan.dueAt` |
| Overdue notice within 1 h | Scheduler runs every 10–15 minutes | Same as above |

Note on the scheduler: free hosting tiers often put the server to sleep. Use a hosted cron (for example the host's cron feature or a free external cron that calls a protected `/jobs/run` endpoint every 10 minutes) so reminders still go out on time.

---

## 13. Testing plan for the app

- **Unit tests (Jest):** `parseQr` with real ID card strings, cart store (add, remove, duplicates, quantities), error-code mapping.
- **Component tests (React Native Testing Library):** blocked student banner, cart, return checklist.
- **API tests on the server (Jest + Supertest):** lending rule, stock never negative, idempotent retries, role checks.
- **Device tests:** at least 3 different phones (one low-end Android) under lab lighting, ID cards and labels at different angles.
- **Pilot:** one week at the counter, compare times with the paper logbook.

---

## 14. Build order (fits the proposal timeline)

| Dates | App work |
|---|---|
| until 13 Dec | Project setup, auth, `parseQr` from real ID cards, Scan Student screen, catalog list |
| 14 – 18 Dec | Checkout cart and confirm, Return flow, Registration → **checkout and return end to end** (proposal milestone 18 Dec) |
| 19 – 26 Dec | Student mode screens, offline banner, error mapping, scan logging, APK via EAS |
| 27 Dec – 9 Jan | Pilot fixes, speed tuning of the checkout screen |
| 10 – 14 Jan | Final tests, screenshots and diagrams for the report |

---

## 15. Screen list summary

**Assistant:** Login · Counter home · Scan Student (checkout) · Blocked Student · Cart (scan + small items) · Small Item Picker · Confirm Checkout · Checkout Success · Scan Student (return) · Return Checklist · Return Success · Register: Scan ID · Register: Details · Loans (active / overdue) · Item Detail · Profile.

**Student:** Login (email code) · Availability · Item Type Detail · My Items · Loan History · Profile.
