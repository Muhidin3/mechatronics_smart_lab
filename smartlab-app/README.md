# SmartLab mobile app

React Native (Expo SDK 58) app for the SmartLab lending system. The design is described in
[../SmartLab_Mobile_App_Architecture.md](../SmartLab_Mobile_App_Architecture.md).

## Run it

```bash
npm install
npx expo start
```

Install **Expo Go** on an Android phone, scan the QR code shown in the terminal, and the app opens.
Phone and computer must be on the same Wi-Fi (or run `npx expo start --tunnel`).

## Demo mode (no server yet)

If `EXPO_PUBLIC_API_URL` is not set, the app uses a built-in mock server ([src/api/mock-api.ts](src/api/mock-api.ts))
that applies the same lending rules the real server must apply. Data resets when the app reloads.

| Who | Sign in with |
|---|---|
| Lab assistant | `assistant@aau.edu.et` / `smartlab` |
| Student | `abebe.kebede@aau.edu.et` (or `hana.tesfaye@aau.edu.et`, `dawit.alemu@aau.edu.et`), code `123456` |

Demo codes to try (type them with **Type code instead**, or make QR codes from them with any QR generator):

| Code | What it is |
|---|---|
| `UGR/1234/15` | Abebe: can borrow |
| `UGR/2345/15` | Hana: **blocked**, has an overdue Arduino + 5 LEDs |
| `UGR/3456/14` | Dawit: has a pending request from the app (Arduino, breadboard, 2 jumper packs) |
| `UGR/7777/15` | Not registered → registration flow |
| `SL:ITEM:ARD-0002` … `ARD-0005` | Arduino Uno units (`ARD-0001` is on loan) |
| `SL:ITEM:ESP32-0001` … `ESP32-0004` | ESP32 boards |
| `SL:ITEM:US-0001` … `US-0003` | Ultrasonic sensors |
| `SL:ITEM:MM-0001`, `MM-0002` | Multimeters |

Small items (LEDs, jumper wires, resistors, buttons, breadboards) are added from **+ Add small items** in the cart.

## Connect the real server

Create `.env.local`:

```
EXPO_PUBLIC_API_URL=https://your-server.example.com
```

The app calls `<url>/api/v1/...` as listed in section 9 of the architecture document. Response shapes are
checked with the zod schemas in [src/api/types.ts](src/api/types.ts).

The app also uses these endpoints, which are not in the architecture document's table yet:

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/item-types/{id}` | any | One item type with `units` (labelled units and status) and `holders` (who has it, due time). **Send `holders: []` to students.** |
| POST | `/scan-events` | assistant | Body `{ events: [{ at, screen, source: "camera" \| "manual", kind }] }`. Used to measure the 90% scan success target; the app retries failed sends and never blocks on them. |
| GET | `/me/borrow-requests` | student | The student's borrow requests, newest first: `[{ id, status, createdAt, lines: [{ itemTypeId, name, qty }] }]`, status `PENDING` \| `FULFILLED` \| `DECLINED` \| `CANCELLED`. |
| POST | `/me/borrow-requests` | student | Body `{ lines: [{ itemTypeId, qty }] }`, with `Idempotency-Key`. Reserves nothing. All-or-nothing: reject with `STUDENT_HAS_OPEN_LOAN`, `REQUEST_ALREADY_PENDING` (one pending request per student), `INSUFFICIENT_STOCK` (a line asks for more than available) or `VALIDATION_ERROR` (no lines, an item type listed twice, quantity < 1). |
| POST | `/me/borrow-requests/{id}/cancel` | student | Cancels a `PENDING` request; returns it. |
| GET | `/borrow-requests?status=PENDING` | assistant | Requests oldest first, each with `student` (same shape as in loans). Polled every 30 s by the Requests tab and the Counter screen. |
| POST | `/borrow-requests/{id}/decline` | assistant | Body `{ note? }` (max 300 characters, shown to the student). Only for `PENDING`; returns the request with `note`. |

`GET /students/by-file/{fileNumber}` may also return `pendingRequest` (the student's `PENDING` request or `null`); checkout shows it as a checklist.
When a loan is created for a student, mark their `PENDING` request `FULFILLED` (the assistant may hand out a different selection).

`POST /loans/{id}/returns` lines may carry an optional `note` (damage description, only sent with `condition: "DAMAGED"`),
and loan lines may return it as `note`.

## Security behaviour

- Assistant mode signs out after **30 minutes without a touch**, also if the app was closed and reopened later.
- An expired session (refresh token rejected) signs out with a message on the login screen.

## Item label format

Item QR labels must contain `SL:ITEM:<ASSET-TAG>`, for example `SL:ITEM:ESP32-0007`.

## Before the pilot: AAU ID card format

The exact text inside the AAU ID card QR code is not confirmed yet. Scan 10–20 real cards, then update
`STUDENT_PATTERNS` in [src/scanner/parse-qr.ts](src/scanner/parse-qr.ts) and set `ACCEPT_UNRECOGNISED_AS_STUDENT` to `false`.

## Checks

```bash
npm test             # unit tests + smoke tests that click through the whole app (assistant and student)
npm run typecheck
npm run lint
```

## Build an APK for the lab phone

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

[eas.json](eas.json) already has a `preview` profile that builds an installable APK. The first build asks to link
the project to an Expo account.

## Code map

```
src/app/(auth)        login, student email code
src/app/(assistant)   counter (checkout, return, register), loans, items, account
src/app/(student)     my items, availability, profile
src/api               API interface, HTTP client, mock server, shared types
src/scanner           camera view, QR parsing, scan debounce
src/features          checkout cart store, return draft, student scan hook, session store
src/components        UI building blocks, loan card, catalog list
```
