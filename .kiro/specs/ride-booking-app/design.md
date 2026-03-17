# Design Document: Ride Booking Testing Platform

## Overview

The Ride Booking Testing Platform has three integrated parts:

1. **Ride Booking App** (System Under Test) — Node.js/Express REST API with a plain HTML/CSS/JS frontend, backed by MongoDB, handling user auth, ride booking, driver assignment, and ride history.
2. **Testing Dashboard** — UI and backend service that lets operators trigger Playwright test runs, stream live logs via SSE, and view aggregated pass/fail results.
3. **Playwright Automation Suite** — end-to-end tests covering auth flows, booking flows, failure scenarios, and cross-browser execution (Chromium, Firefox, WebKit).

---

## Architecture

```mermaid
graph TD
    subgraph Browser
        FE[Frontend HTML/CSS/JS]
        DASH[Dashboard UI HTML/CSS/JS]
    end
    subgraph Backend Node.js/Express
        AUTH[Auth Service /api/auth]
        RIDE[Ride Service /api/rides]
        DRIVER[Driver Service internal]
        DASHSVC[Dashboard Service /api/dashboard]
    end
    subgraph Data
        MONGO[(MongoDB)]
        REPORTS[/reports HTML]
    end
    PW[Playwright Tests /tests]

    FE -->|REST| AUTH
    FE -->|REST + JWT| RIDE
    RIDE --> DRIVER
    AUTH --> MONGO
    RIDE --> MONGO
    DRIVER --> MONGO
    DASHSVC --> MONGO
    DASH -->|REST| DASHSVC
    DASH -->|SSE| DASHSVC
    DASHSVC -->|spawn| PW
    PW -->|HTTP| AUTH
    PW -->|HTTP| RIDE
    PW --> REPORTS
```

### Directory Structure

```
/ride-booking-app
  /backend
    /controllers    authController.js, ridesController.js, dashboardController.js
    /models         User.js, Ride.js, Driver.js, TestRun.js
    /routes         auth.js, rides.js, dashboard.js
    /middleware     auth.js (JWT verification)
    /services       driverService.js, dashboardService.js
    server.js
    seed.js
  /frontend
    index.html      (login)
    signup.html
    booking.html
    history.html
  /dashboard
    index.html      (dashboard UI)
  /tests
    auth.spec.js
    booking.spec.js
    failure.spec.js
    playwright.config.js
  /reports
  .github/workflows/playwright.yml
  .env.example
```

---

## Components and Interfaces

### Auth Service

| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/api/auth/signup` | POST | None | Register new user |
| `/api/auth/login` | POST | None | Login, returns JWT |

```
POST /api/auth/signup  { username, email, password }
  201: { userId, username }
  400: { error: "..." }
  409: { error: "Email already registered" }

POST /api/auth/login  { email, password }
  200: { token, username }
  401: { error: "Invalid credentials" }
```

### Ride Service

All endpoints require `Authorization: Bearer <token>`.

| Endpoint | Method | Description |
|---|---|---|
| `/api/rides/book` | POST | Book a ride |
| `/api/rides/current` | GET | Get active ride |
| `/api/rides/:bookingId/cancel` | PATCH | Cancel a ride |
| `/api/rides/history` | GET | Get ride history |

```
POST /api/rides/book  { pickupLocation, dropLocation, rideType }
  201: { bookingId, driverName, vehicleNumber, rideType, status }
  400: { error: "..." }
  503: { error: "No drivers available" }

GET /api/rides/current
  200: { bookingId, pickupLocation, dropLocation, rideType, driverName, vehicleNumber, status }
  404: { error: "No active ride found" }

PATCH /api/rides/:bookingId/cancel
  200: { bookingId, status: "cancelled" }
  400: { error: "Only confirmed rides can be cancelled" }
  403: { error: "Forbidden" }

GET /api/rides/history
  200: [{ bookingId, pickupLocation, dropLocation, rideType, driverName, vehicleNumber, status, createdAt }]
```

### Driver Service (internal)

Called by Ride Service during booking. Uses atomic `findOneAndUpdate` to prevent concurrent double-assignment (see Concurrency section).

### Dashboard Service

| Endpoint | Method | Description |
|---|---|---|
| `/api/dashboard/run-tests` | POST | Trigger a Playwright run |
| `/api/dashboard/logs/:runId` | GET SSE | Stream log lines |
| `/api/dashboard/results/:runId` | GET | Single TestRun record |
| `/api/dashboard/results` | GET | All TestRun records |

```
POST /api/dashboard/run-tests  { browser: "chromium"|"firefox"|"webkit" }
  200: { runId }
  400: { error: "Invalid browser" }
  409: { error: "A test run is already in progress" }

GET /api/dashboard/logs/:runId  (SSE)
  event: "log"   data: "<log line>"
  event: "done"  data: ""

GET /api/dashboard/results/:runId
  200: { runId, browser, status, total, passed, failed, startTime, endTime }
  404: { error: "Not found" }

GET /api/dashboard/results
  200: [{ runId, browser, status, total, passed, failed, startTime, endTime }]
```

### JWT Middleware

Reads `Authorization: Bearer <token>`, verifies with `JWT_SECRET`, attaches `req.user = { userId, username }`. Returns 401 for missing, malformed, or expired tokens.

---

## Data Models

### User

```js
{
  _id: ObjectId,
  username: String,     // required
  email: String,        // required, unique
  passwordHash: String, // bcrypt hash
  createdAt: Date
}
```

### Driver

```js
{
  _id: ObjectId,
  name: String,
  vehicleNumber: String,
  inUse: Boolean        // default false, concurrency control
}
```

### Ride

```js
{
  _id: ObjectId,
  userId: ObjectId,     // ref: User
  driverId: ObjectId,   // ref: Driver
  pickupLocation: String,
  dropLocation: String,
  rideType: String,     // enum: ["auto", "cab", "bike"]
  status: String,       // enum: ["confirmed", "cancelled", "completed"]
  createdAt: Date
}
```

### TestRun

```js
{
  _id: ObjectId,
  runId: String,        // UUID, unique
  browser: String,      // enum: ["chromium", "firefox", "webkit"]
  status: String,       // enum: ["running", "completed", "failed"]
  logs: [String],       // buffered lines for late-joining SSE clients
  total: Number,
  passed: Number,
  failed: Number,
  startTime: Date,
  endTime: Date
}
```

---

## Concurrency Considerations

When two simultaneous POST `/api/rides/book` requests arrive, a naive `find()` + `save()` pattern can assign the same driver to both. The mitigation is **atomic findOneAndUpdate**:

```js
// driverService.js
const driver = await Driver.findOneAndUpdate(
  { inUse: false },
  { $set: { inUse: true } },
  { new: true }
);
// After ride completes or is cancelled:
await Driver.findByIdAndUpdate(driverId, { $set: { inUse: false } });
```

MongoDB's document-level atomic operations ensure only one booking claims a given driver at a time. The mock delay (`MOCK_DELAY_MS`, default 500 ms) makes this race condition observable during manual testing.

---

## Mock Delay

```js
const delay = parseInt(process.env.MOCK_DELAY_MS ?? '500');
await new Promise(resolve => setTimeout(resolve, delay));
```

Set `MOCK_DELAY_MS=0` in test environments to keep the suite fast.

---

## CI/CD

`.github/workflows/playwright.yml` triggers on push/PR to `main`:

```yaml
name: Playwright Tests
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
        working-directory: backend
      - run: npx playwright install --with-deps
        working-directory: tests
      - name: Start backend
        run: node server.js &
        working-directory: backend
        env:
          MONGO_URI: ${{ secrets.MONGO_URI }}
          JWT_SECRET: ${{ secrets.JWT_SECRET }}
          MOCK_DELAY_MS: 0
      - run: npx playwright test
        working-directory: tests
        env:
          BASE_URL: http://localhost:3000
          TEST_EMAIL: test@example.com
          TEST_PASSWORD: password123
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: playwright-report
          path: reports/
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Auth Round-Trip

*For any* valid username, email, and password, registering a new user and then logging in with those credentials should return a JWT and the correct username.

**Validates: Requirements 1.2, 2.2**

---

### Property 2: Duplicate Email Rejected

*For any* email already registered in the system, a second signup request with that same email should return a 409 status and the user count should remain unchanged.

**Validates: Requirements 1.3**

---

### Property 3: Unauthenticated Ride Access Denied

*For any* request to any `/api/rides/*` endpoint that lacks a valid JWT (absent, malformed, or expired), the system should return a 401 status.

**Validates: Requirements 3.1, 3.2**

---

### Property 4: Booking Creates Confirmed Ride with Valid Driver

*For any* authenticated user and valid combination of pickup location, drop location, and ride type, a booking request should return a 201 status with a booking ID and a driver whose ID exists in the Drivers collection, and the created Ride record should have status "confirmed".

**Validates: Requirements 4.4, 5.2**

---

### Property 5: Cancel Confirmed Ride Transitions Status

*For any* confirmed booking belonging to the authenticated user, sending a cancel request should update the booking status to "cancelled" and return 200; a subsequent GET `/api/rides/current` should no longer return that booking as active.

**Validates: Requirements 7.2**

---

### Property 6: Cancel Authorization Enforced

*For any* booking belonging to user A, a cancel request authenticated as user B should return a 403 status and the booking status should remain unchanged.

**Validates: Requirements 7.3**

---

### Property 7: Ride History Ordering Invariant

*For any* user with N bookings, the GET `/api/rides/history` response should contain exactly N bookings ordered by `createdAt` descending — for every adjacent pair, `bookings[i].createdAt >= bookings[i+1].createdAt`.

**Validates: Requirements 8.1**

---

### Property 8: Booking JSON Round-Trip

*For any* valid Booking object, serializing it to JSON and then deserializing it should produce an object with equivalent field values (bookingId, pickupLocation, dropLocation, rideType, status, driverName, vehicleNumber).

**Validates: Requirements 14.3**

---

### Property 9: Dashboard Run Returns Valid RunId

*For any* valid browser value (chromium, firefox, webkit), a POST to `/api/dashboard/run-tests` should return a 200 status with a non-empty `runId`, and a subsequent GET `/api/dashboard/results/:runId` should return a record with matching browser and a valid status.

**Validates: Requirements 16.2, 18.3**

---

### Property 10: Log Buffer Completeness

*For any* completed TestRun, a client that connects to the SSE log stream after the run finishes should receive all buffered log lines followed by a "done" event — no log lines should be missing.

**Validates: Requirements 17.5**

---

### Property 11: Result Counts Invariant

*For any* completed TestRun record, `passed` and `failed` should each be non-negative integers and their sum should be less than or equal to `total`.

**Validates: Requirements 18.1**

---

### Property 12: Mock Delay Observed

*For any* booking request, the elapsed response time should be greater than or equal to `MOCK_DELAY_MS` milliseconds.

**Validates: Requirements 19.1**

---

### Property 13: Concurrent Bookings Get Distinct Drivers

*For any* two concurrent booking requests submitted simultaneously when at least two drivers are available and not in use, each response should reference a different driver ID.

**Validates: Requirements 19.3**

---

## Error Handling

| Scenario | HTTP Status | Response |
|---|---|---|
| Missing required fields | 400 | `{ error: "<description>" }` |
| Malformed JSON body | 400 | `{ error: "Invalid JSON" }` |
| Duplicate email on signup | 409 | `{ error: "Email already registered" }` |
| Invalid credentials | 401 | `{ error: "Invalid credentials" }` |
| Missing or invalid JWT | 401 | `{ error: "Unauthorized" }` |
| Forbidden resource access | 403 | `{ error: "Forbidden" }` |
| Resource not found | 404 | `{ error: "..." }` |
| No drivers available | 503 | `{ error: "No drivers available" }` |
| Test run already in progress | 409 | `{ error: "A test run is already in progress" }` |
| Invalid browser selection | 400 | `{ error: "Invalid browser" }` |
| Unhandled server error | 500 | `{ error: "Internal server error" }` |

All error responses use the shape `{ error: string }`. Express error-handling middleware catches unhandled exceptions and returns 500.

---

## Testing Strategy

### Dual Testing Approach

Both unit/integration tests and property-based tests are required and complementary:

- **Unit/integration tests** (supertest) — specific examples, edge cases, error conditions, integration points
- **Property-based tests** (fast-check) — universal properties across many randomly generated inputs

### Unit / Integration Tests (supertest)

Focus areas:
- Happy-path flow: signup, login, book, cancel, history
- Edge cases: empty fields, duplicate email, cancel already-cancelled ride, no drivers
- Integration: JWT middleware, driver assignment, SSE connection lifecycle
- Dashboard: run-tests, results retrieval, concurrent run rejection (409)

### Property-Based Tests (fast-check)

Each property test runs a minimum of **100 iterations**. Each test is tagged:

`// Feature: ride-booking-app, Property <N>: <property_text>`

| Property | Test Description | Pattern |
|---|---|---|
| P1 | Generate random credentials, register then login | Round-trip |
| P2 | Register email, register again, assert 409 | Error condition |
| P3 | Random ride endpoints + bad tokens, assert 401 | Error condition |
| P4 | Random pickup/drop/rideType, book, assert driver in DB | Invariant |
| P5 | Book then cancel, assert status + current ride gone | Round-trip |
| P6 | Book as user A, cancel as user B, assert 403 | Error condition |
| P7 | Book N rides, assert history sorted descending | Invariant |
| P8 | Generate Booking objects, serialize/deserialize | Round-trip |
| P9 | POST run-tests for each browser, assert runId + results | Round-trip |
| P10 | Complete a run, connect late to SSE, assert all logs | Invariant |
| P11 | Retrieve completed runs, assert passed+failed <= total | Invariant |
| P12 | Time booking requests, assert elapsed >= MOCK_DELAY_MS | Invariant |
| P13 | Fire 2 concurrent bookings, assert distinct driverIds | Invariant |

### Playwright E2E Tests

Three spec files:

- `auth.spec.js` — valid login, invalid login, signup flow, logout
- `booking.spec.js` — book each ride type, view current ride, cancel ride
- `failure.spec.js` — unauthenticated access, empty form fields, cancel already-cancelled

`playwright.config.js` configuration:
- Projects: chromium, firefox, webkit
- Retries: 2
- On failure: capture screenshot, attach to HTML report
- Reporter: HTML (output to `/reports`)
- Base URL and credentials from `.env` with fallback defaults for local dev
