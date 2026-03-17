# Implementation Plan: Ride Booking Testing Platform

## Overview

Incremental implementation across five groups: backend (auth, rides, driver, dashboard services), frontend (login, signup, booking, history pages), Playwright test suite (auth, booking, failure specs), CI/CD pipeline, and property-based tests woven throughout.

## Tasks

- [x] 1. Project scaffolding and configuration
  - Initialize `backend/` with `npm init`, install express, mongoose, bcryptjs, jsonwebtoken, dotenv, uuid, cors
  - Initialize `tests/` with `npm init`, install playwright, fast-check, supertest
  - Create `.env.example` with `MONGO_URI`, `JWT_SECRET`, `MOCK_DELAY_MS`, `PORT`
  - Create `backend/server.js` with Express app setup, JSON body parser, malformed-JSON error handler (400 "Invalid JSON"), and global error handler (500)
  - _Requirements: 14.4_

- [x] 2. Database models
  - [x] 2.1 Create `backend/models/User.js` — fields: username (required), email (unique, required), passwordHash, createdAt
    - _Requirements: 9.1_
  - [x] 2.2 Create `backend/models/Driver.js` — fields: name, vehicleNumber, inUse (default false)
    - _Requirements: 9.2, 5.1_
  - [x] 2.3 Create `backend/models/Ride.js` — fields: userId (ref User), driverId (ref Driver), pickupLocation, dropLocation, rideType (enum auto/cab/bike), status (enum confirmed/cancelled/completed), createdAt
    - _Requirements: 9.3_
  - [x] 2.4 Create `backend/models/TestRun.js` — fields: runId (unique), browser (enum), status (enum running/completed/failed), logs ([String]), total, passed, failed, startTime, endTime
    - _Requirements: 16.5, 18.1_
  - [x] 2.5 Create `backend/seed.js` — on startup, if Drivers collection is empty, insert at least 5 driver records
    - _Requirements: 9.4, 5.1_

- [x] 3. JWT middleware
  - Create `backend/middleware/auth.js` — reads `Authorization: Bearer <token>`, verifies with `JWT_SECRET`, attaches `req.user = { userId, username }`, returns 401 for missing/malformed/expired tokens
  - _Requirements: 3.1, 3.2_

- [x] 4. Auth service
  - [x] 4.1 Create `backend/controllers/authController.js` with `signup` and `login` handlers
    - `signup`: validate required fields (400), check duplicate email (409), bcrypt-hash password, save User, return 201 `{ userId, username }`
    - `login`: find user by email, compare bcrypt hash, return 200 `{ token, username }` or 401
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3_
  - [x] 4.2 Create `backend/routes/auth.js` and mount at `/api/auth` in server.js
    - _Requirements: 1.1, 2.1_
  - [ ]* 4.3 Write property test for auth round-trip (Property 1)
    - **Property 1: Auth Round-Trip** — generate random valid credentials, register then login, assert JWT returned and username matches
    - **Validates: Requirements 1.2, 2.2**
  - [ ]* 4.4 Write property test for duplicate email rejection (Property 2)
    - **Property 2: Duplicate Email Rejected** — register an email, register again, assert 409 and user count unchanged
    - **Validates: Requirements 1.3**
  - [ ]* 4.5 Write unit tests for auth endpoints (supertest)
    - Happy path signup and login, missing fields (400), duplicate email (409), wrong password (401)
    - _Requirements: 1.1–1.4, 2.1–2.3_

- [x] 5. Driver service
  - Create `backend/services/driverService.js` — `assignDriver()` uses atomic `findOneAndUpdate({ inUse: false }, { $set: { inUse: true } })` to claim a driver; returns 503-triggering error if none available; exports `releaseDriver(driverId)` to set `inUse: false`
  - _Requirements: 5.2, 5.3, 19.3_

- [x] 6. Ride service
  - [x] 6.1 Create `backend/controllers/ridesController.js` with `bookRide`, `getCurrentRide`, `cancelRide`, `getRideHistory` handlers
    - `bookRide`: validate fields (400), apply `MOCK_DELAY_MS` delay, call `driverService.assignDriver()`, create Ride with status "confirmed", return 201 `{ bookingId, driverName, vehicleNumber, rideType, status }`
    - `getCurrentRide`: find most recent confirmed ride for `req.user.userId`, return 200 or 404
    - `cancelRide`: find ride by bookingId, enforce ownership (403), enforce status "confirmed" (400), update to "cancelled", call `releaseDriver`, return 200
    - `getRideHistory`: return all rides for user ordered by createdAt desc, always 200
    - _Requirements: 4.3, 4.4, 4.5, 6.1, 6.2, 6.3, 7.1, 7.2, 7.3, 7.4, 8.1, 8.2, 8.3, 19.1_
  - [x] 6.2 Create `backend/routes/rides.js`, apply JWT middleware to all routes, mount at `/api/rides` in server.js
    - _Requirements: 3.1, 3.2_
  - [ ]* 6.3 Write property test for unauthenticated ride access denied (Property 3)
    - **Property 3: Unauthenticated Ride Access Denied** — random ride endpoints with absent/malformed/expired tokens, assert 401
    - **Validates: Requirements 3.1, 3.2**
  - [ ]* 6.4 Write property test for booking creates confirmed ride with valid driver (Property 4)
    - **Property 4: Booking Creates Confirmed Ride with Valid Driver** — random pickup/drop/rideType, book, assert 201 and driverId exists in Drivers collection
    - **Validates: Requirements 4.4, 5.2**
  - [ ]* 6.5 Write property test for cancel confirmed ride transitions status (Property 5)
    - **Property 5: Cancel Confirmed Ride Transitions Status** — book then cancel, assert status "cancelled" and current ride returns 404
    - **Validates: Requirements 7.2**
  - [ ]* 6.6 Write property test for cancel authorization enforced (Property 6)
    - **Property 6: Cancel Authorization Enforced** — book as user A, cancel as user B, assert 403 and status unchanged
    - **Validates: Requirements 7.3**
  - [ ]* 6.7 Write property test for ride history ordering invariant (Property 7)
    - **Property 7: Ride History Ordering Invariant** — book N rides, assert history length N and each adjacent pair satisfies createdAt[i] >= createdAt[i+1]
    - **Validates: Requirements 8.1**
  - [ ]* 6.8 Write property test for booking JSON round-trip (Property 8)
    - **Property 8: Booking JSON Round-Trip** — generate valid Booking objects, serialize to JSON and deserialize, assert all fields equivalent
    - **Validates: Requirements 14.3**
  - [ ]* 6.9 Write property test for mock delay observed (Property 12)
    - **Property 12: Mock Delay Observed** — time booking requests, assert elapsed >= MOCK_DELAY_MS
    - **Validates: Requirements 19.1**
  - [ ]* 6.10 Write property test for concurrent bookings get distinct drivers (Property 13)
    - **Property 13: Concurrent Bookings Get Distinct Drivers** — fire 2 concurrent booking requests when ≥2 drivers available, assert distinct driverIds in responses
    - **Validates: Requirements 19.3**
  - [ ]* 6.11 Write unit tests for ride endpoints (supertest)
    - Book ride happy path, missing fields (400), no drivers (503), get current ride (200/404), cancel (200/400/403), history (200 with array)
    - _Requirements: 4.3–4.6, 6.1–6.3, 7.1–7.4, 8.1–8.3_

- [ ] 7. Checkpoint — backend core complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Dashboard service
  - [x] 8.1 Create `backend/services/dashboardService.js` — manages active run state, spawns Playwright child process with `--project=<browser>`, buffers stdout/stderr lines into TestRun.logs, emits SSE events to connected clients, parses output for pass/fail counts on exit, updates TestRun status/counts/endTime
    - _Requirements: 16.2, 16.4, 16.5, 17.2, 17.3, 17.5, 18.1, 18.2_
  - [x] 8.2 Create `backend/controllers/dashboardController.js` with `runTests`, `streamLogs`, `getResult`, `getAllResults` handlers
    - `runTests`: validate browser (400), reject if run in progress (409), create TestRun record, call dashboardService, return 200 `{ runId }`
    - `streamLogs`: set SSE headers, look up runId (404 if missing), replay buffered logs, subscribe to live events, send "done" on completion
    - `getResult`: return single TestRun by runId (404 if missing)
    - `getAllResults`: return all TestRuns ordered by startTime desc
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 17.1, 17.4, 18.3, 18.4, 18.5_
  - [x] 8.3 Create `backend/routes/dashboard.js` and mount at `/api/dashboard` in server.js
    - _Requirements: 16.1, 17.1, 18.3, 18.5_
  - [ ]* 8.4 Write property test for dashboard run returns valid runId (Property 9)
    - **Property 9: Dashboard Run Returns Valid RunId** — POST run-tests for each valid browser, assert 200 with non-empty runId, GET results/:runId returns matching browser and valid status
    - **Validates: Requirements 16.2, 18.3**
  - [ ]* 8.5 Write property test for log buffer completeness (Property 10)
    - **Property 10: Log Buffer Completeness** — complete a TestRun, connect to SSE after completion, assert all buffered log lines received followed by "done" event
    - **Validates: Requirements 17.5**
  - [ ]* 8.6 Write property test for result counts invariant (Property 11)
    - **Property 11: Result Counts Invariant** — retrieve completed TestRun records, assert passed >= 0, failed >= 0, passed + failed <= total
    - **Validates: Requirements 18.1**
  - [ ]* 8.7 Write unit tests for dashboard endpoints (supertest)
    - Trigger run (200), invalid browser (400), concurrent run rejection (409), get results (200/404), SSE connection lifecycle
    - _Requirements: 16.1–16.5, 17.1–17.5, 18.1–18.5_

- [x] 9. Frontend — login and signup pages
  - [x] 9.1 Create `frontend/index.html` (login page) — form with email and password fields, submit button, inline error display; on success store JWT in localStorage and redirect to `booking.html`; if no JWT on load, stay on page
    - _Requirements: 2.4, 2.5, 2.6, 2.7_
  - [x] 9.2 Create `frontend/signup.html` — form with username, email, password fields, submit button, inline error display; on success redirect to `index.html`
    - _Requirements: 1.5, 1.6, 1.7_

- [x] 10. Frontend — booking page
  - Create `frontend/booking.html` — on load redirect to login if no JWT; booking form with pickupLocation, dropLocation, rideType (auto/cab/bike) select; on submit POST `/api/rides/book` with JWT; show confirmation view with bookingId, driverName, vehicleNumber, rideType; show current ride section if active ride exists (GET `/api/rides/current`); cancel button calls PATCH cancel endpoint and updates UI; logout button clears JWT and redirects to login
  - _Requirements: 3.3, 4.1, 4.2, 4.6, 6.4, 7.5, 2.8_

- [x] 11. Frontend — ride history page
  - Create `frontend/history.html` — on load redirect to login if no JWT; fetch GET `/api/rides/history` and render list with rideType, pickup, drop, driverName, status, date per entry; show "No ride history found" when empty; logout button
  - _Requirements: 8.4, 8.5, 2.8_

- [x] 12. Dashboard UI
  - Create `dashboard/index.html` — browser dropdown (Chromium/Firefox/WebKit), "Run Tests" button (disables during run, shows spinner), Live Logs section (SSE stream), Test Results section (total/passed/failed), "View Report" button (opens `/reports/index.html` in new tab); display error in logs section if run fails to start
  - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7_

- [ ] 13. Checkpoint — frontend and dashboard UI complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 14. Playwright configuration
  - Create `tests/playwright.config.js` — projects: chromium, firefox, webkit; retries: 2; on failure: screenshot attached to report; reporter: HTML output to `../reports`; baseURL and credentials from `.env` with fallback defaults
  - _Requirements: 10.5, 11.4, 12.4, 13.1, 13.2, 13.3, 13.4_

- [x] 15. Playwright auth tests
  - Create `tests/auth.spec.js` with four tests:
    - Valid login → redirected to booking page
    - Invalid credentials → error message displayed on login page
    - Full signup flow with unique email → redirected to login page
    - Logout → redirected to login page, JWT removed from localStorage
  - _Requirements: 10.1, 10.2, 10.3, 10.4_

- [x] 16. Playwright booking tests
  - Create `tests/booking.spec.js` with tests:
    - Book with rideType "auto" → confirmation view shows bookingId and driver details
    - Book with rideType "cab" → confirmation view shows bookingId and driver details
    - Book with rideType "bike" → confirmation view shows bookingId and driver details
    - Login, book, view current ride → correct booking details displayed
    - Login, book, cancel → ride status shows "cancelled" in UI
  - _Requirements: 11.1, 11.2, 11.3_

- [x] 17. Playwright failure scenario tests
  - Create `tests/failure.spec.js` with tests:
    - Navigate to booking page without login → redirected to login page
    - Submit booking form with empty pickup → validation error displayed
    - Submit booking form with empty drop → validation error displayed
    - Cancel an already-cancelled ride → appropriate error message displayed
  - _Requirements: 12.1, 12.2, 12.3_

- [x] 18. CI/CD pipeline
  - Create `.github/workflows/playwright.yml` — trigger on push/PR to main; steps: checkout, setup Node 20, `npm ci` in backend, `npx playwright install --with-deps` in tests, start backend with `node server.js &`, run `npx playwright test`, upload `reports/` as artifact; set MONGO_URI, JWT_SECRET, BASE_URL, TEST_EMAIL, TEST_PASSWORD, MOCK_DELAY_MS=0 via env/secrets
  - _Requirements: 20.1, 20.2, 20.3, 20.4_

- [x] 19. Final checkpoint — all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Property tests use fast-check with a minimum of 100 iterations each
- Unit/integration tests use supertest against the Express app directly
- Each property test must include the tag comment: `// Feature: ride-booking-app, Property <N>: <property_text>`
- Set `MOCK_DELAY_MS=0` in test environments to keep the suite fast
- The `inUse` flag on Driver plus atomic `findOneAndUpdate` is the concurrency mitigation for Requirement 19.3
