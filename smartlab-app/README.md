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

### Try the project workflow

1. Tap a test account to fill its credentials, then press **Sign in**. Mock students use the demo code as the password. **Register** and **Forgot password?** validate locally only. Neither screen calls the server.
2. In **Requests**, tap **+ New request**. Add a title, a written note or PDF (up to 2 MB), at least one teammate and quantities from the catalog.
3. Sign out in **Profile**. Sign in as the lab assistant on the same running app. Open **Reviews**, expand the project, read the note, and approve or decline with optional feedback.
4. Sign back in as the same student to check **Requests**. Approval does not reserve stock. The counter still records the actual checkout.

### Project API for a connected server

The HTTP client expects authenticated JSON endpoints. The schemas are in [src/api/types.ts](src/api/types.ts). A server implementation is required for shared, durable records.

| Endpoint | Contract |
|---|---|
| GET /projects | Return Project[] for the signed-in student or all projects for staff. Omit PDF bytes. |
| POST /projects | Student only. Accept ProjectInput and Idempotency-Key, infer ownership from the session, check stock and return the pending Project. |
| GET /projects/{id}/note | Return ConceptNote to the submitting student or staff only. PDF bytes use base64. |
| POST /projects/{id}/review | Staff only. Accept Decision, validate stock on approval and atomically update a pending Project. Return the updated Project. |

Demo codes to try (type them with **Type code instead**, or make QR codes from them with any QR generator):

| Code | What it is |
|---|---|
| `UGR/1234/15` | Abebe: can borrow |
| `UGR/2345/15` | Hana: **blocked**, has an overdue Arduino + 5 LEDs |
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
