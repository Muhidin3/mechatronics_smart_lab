# SmartLab server

Express 5 API written in strict TypeScript. Node.js 24 runs the TypeScript source directly. This package does not read the Expo environment or import mobile code. No app changes are needed to test it.

## Layout

- `src/server.ts` starts the listener and mail worker. `src/app.ts` assembles Express.
- `src/routes/` groups handlers by feature.
- `src/http/` handles validation, authentication, roles, retries, request limits and errors.
- `src/security/` handles passwords, tokens and emailed codes.
- `src/db/` contains database access, migrations and seeding.
- `src/services/` delivers mail. `tests/` contains the HTTP and database tests.

## Run locally

From this directory in PowerShell, run the following commands.

```powershell
npm.cmd ci
Copy-Item .env.example .env
```

Set a unique STAFF_PASSWORD of at least 12 characters in .env. Keep that file private. Then run

```powershell
npm.cmd run seed -- --demo
npm.cmd start
```

The optional demo adds nine catalog types, QR units including ARD-0001, and abebe.kebede@aau.edu.et (UGR/1234/15). There are no initial loans. Skip --demo to create just the assistant. Seeding leaves existing accounts and stock unchanged. Remove the seed password from .env after provisioning.

Visit http://127.0.0.1:3000/health to check the database. Local development uses a single embedded PostgreSQL instance (PGlite) in ./data. Stop the server before running the seed command again. Console mail prints private codes and receipts to the terminal. Use only synthetic data in this mode.

## HTTP contract

JSON under /api/v1. Send Authorization with a Bearer access token except for routes marked Public. Errors have code, message and optional details. Use an Idempotency-Key header on checkout, returns and project submission. Reuse the key with the identical JSON body for a retry. A changed payload under the same key returns 409.

| Method and path | Permission | Request or behavior |
| --- | --- | --- |
| POST /auth/login | Public | email, password |
| POST /auth/register | Public | firstName, lastName, idNumber (three letters, slash, four digits, slash, two digits, e.g. UGR/3290/12, case insensitive) and email ending in @aau.edu.et. Each name must contain 1–60 characters after trimming. |
| POST /auth/register/confirm | Public | email, code, password. Creates a student after email verification. |
| POST /auth/forgot-password | Public | email. Sends a reset code for an existing account. |
| POST /auth/reset-password | Public | email, code, password. Revokes existing sessions and outstanding sign-in codes. |
| POST /auth/student/request-code | Public | email. Generic acknowledgment even for unknown addresses |
| POST /auth/student/verify-code | Public | email, six-digit code as a string |
| POST /auth/refresh | Public | refreshToken. Rotates both tokens |
| POST /auth/logout | Signed in | Revoke current session |
| POST /students | Assistant | fullName, email ending in @aau.edu.et, fileNumber, idNumber |
| GET /students/by-file/:file | Assistant | URL-encode slashes. Returns student, openLoan and canBorrow |
| GET /item-types | Signed in | Optional search and category |
| GET /item-types/:id | Signed in | Units and availability. Only assistants see holders |
| POST /item-types | Assistant | name, category, tracked, optional stock for bulk items |
| PATCH /item-types/:id | Assistant | Optional name, category, stock. Stock sets available bulk count |
| POST /items | Assistant | itemTypeId and assetTag without SL:ITEM: prefix |
| PATCH /items/:id | Assistant | status AVAILABLE, DAMAGED or RETIRED. Loaned units are protected |
| GET /items/by-tag/:tag | Assistant | Unit and type name |
| POST /loans | Assistant | studentId, dueAt, optional checkoutStartedAt, lines containing itemId or itemTypeId and qty |
| POST /loans/:id/returns | Assistant | lines with lineId, returnedQty, condition GOOD or DAMAGED, optional note |
| GET /loans | Assistant | status OPEN (default), CLOSED or ALL. Optional overdue=true |
| GET /returns | Assistant | Return history with condition, notes and operator |
| GET /me/loans | Student | Own current and past loans |
| GET /projects | Signed in | Own requests for students, all for assistants. PDF bytes omitted |
| POST /projects | Student | title, members, items with itemTypeId and qty, note with kind text and text or kind pdf, name and base64 (2 MiB decoded) |
| GET /projects/:id/note | Owner or assistant | Full note |
| POST /projects/:id/review | Assistant | status APPROVED or DECLINED and feedback string. Approval rechecks availability without reserving stock |
| POST /scan-events | Assistant | events array with at, screen, source and kind |
| GET /metrics | Assistant | Scan counts and average checkout duration in seconds |

Use ISO timestamps with timezone offsets. Checkout, returns and project changes serialize under a PostgreSQL transaction lock for a single lab. Failed requests roll back stock, receipts and retry records together. Damaged bulk components leave circulation. Tracked units remain marked DAMAGED until staff update them.

## Deployment

Set CODE_SECRET in the production secret store. Generate it once with the following command and keep the same value across restarts.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Upgrading or rotating this secret invalidates outstanding email codes. Request fresh codes after the one-minute resend interval. In development, omitting CODE_SECRET generates a temporary key at startup. Production SMTP requires smtps:// or smtp:// with requireTLS=true.

Use a dedicated empty PostgreSQL database and set DATABASE_URL, NODE_ENV=production, MAIL_MODE=smtp, SMTP_URL and MAIL_FROM. Supply credentials through private environment configuration. Use TLS for remote database and mail connections. The database role needs schema creation and migration privileges. Back up existing databases before startup. The server automatically applies accounts.sql and student-id.sql as needed to reach version 3. Pending registration codes issued before version 3 must be requested again. Restrict access to PDFs, identity data and email records. PDF checks cover size, encoding and file signature only.

## Student signup and password recovery

The mobile registration and recovery forms currently validate locally. For direct API testing, request a code, then submit the six-digit string with the same email and a new password of 12–256 characters. Each code is specific to one purpose and expires after ten minutes or five failed attempts. Requests within one minute do not resend. A generic acknowledgment does not confirm delivery. Use the existing login endpoint after confirmation.

Students can sign in after confirmation. Before checkout, an assistant must submit the matching email with the verified student name and both university identifiers through POST /students. This completes the existing record and preserves its account ID.

Run npm run seed once with staff credentials, then npm start without those credentials. Place the service behind HTTPS. Keep one app process for the in-memory rate limits. Each direct IP gets 300 API requests per minute with a separate cap of 20 per public authentication endpoint per minute. Requests with bodies must use uncompressed application/json. Public authentication accepts 8192 bytes, project submission 3200000 bytes and other writes 512000 bytes. The limiter uses the direct peer IP, so a proxy shares the limit across clients unless configured separately. Access tokens last 15 minutes, rotating refresh tokens 30 days. Codes expire after 10 minutes or five attempts. Requests are spaced one minute apart per account.

The server polls queued mail every 30 seconds. Loans longer than 24 hours receive a reminder 24 hours before due. Overdue notices are scheduled at the due time. Closing the loan cancels pending reminders and overdue notices. SMTP failures retry after five minutes. Delivery is at least once, so a crash after SMTP acceptance may cause duplicates. Monitor unsent mail and failed delivery logs. Sign-in codes are sent immediately.

## Checks

Run npm test for isolated embedded database tests, including loopback HTTP startup and persistence. Tests use temporary data and captured mail. Run npm run check to check formatting, type-check source and tests, and execute the suite. External PostgreSQL connections and SMTP delivery need staging verification before deployment.
