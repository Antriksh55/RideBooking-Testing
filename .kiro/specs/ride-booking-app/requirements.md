# Requirements Document

## Introduction

A complete Ride Booking Testing Platform consisting of three integrated parts: (1) a simplified ride booking web application inspired by Uber/Namma Yatri, (2) a Testing Dashboard that allows operators to trigger Playwright tests, stream live logs, and view results, and (3) a Playwright automation suite covering authentication, booking flows, failure scenarios, and cross-browser compatibility. The application is built with a Node.js/Express backend, MongoDB database, plain HTML/CSS/JS frontends, and Playwright for end-to-end testing.

## Glossary

- **System**: The Ride Booking Web Application as a whole
- **Auth_Service**: The backend component responsible for user registration, login, and JWT issuance
- **Ride_Service**: The backend component responsible for booking, cancelling, and retrieving rides
- **Driver_Service**: The backend component responsible for randomly assigning a driver to a booking
- **User**: A registered person who books rides through the application
- **Driver**: A simulated driver entity stored in the database with a name and vehicle number
- **Booking**: A ride request created by a User, containing pickup location, drop location, vehicle type, assigned driver, status, and a unique booking ID
- **JWT**: JSON Web Token used for stateless authentication
- **Ride_Type**: One of three vehicle categories: auto, cab, or bike
- **Booking_Status**: One of: pending, confirmed, cancelled, completed
- **Frontend**: The browser-based HTML/CSS/JavaScript user interface
- **Playwright**: The end-to-end testing framework used to validate the application across browsers
- **Test_Runner**: The Playwright test execution environment
- **Dashboard**: The Testing Dashboard UI and backend that allows operators to trigger test runs, stream logs, and view results
- **Dashboard_Service**: The backend component that spawns Playwright processes, streams output, and persists test results
- **TestRun**: A record of a single Playwright test execution, containing browser selection, status, log output, and result counts
- **TestResult**: Aggregated counts (total, passed, failed) for a completed TestRun

## Requirements

### Requirement 1: User Registration

**User Story:** As a new visitor, I want to create an account, so that I can log in and book rides.

#### Acceptance Criteria

1. THE Auth_Service SHALL expose a POST `/api/auth/signup` endpoint that accepts a username, email, and password.
2. WHEN a signup request is received with a unique email, THE Auth_Service SHALL store the user with a bcrypt-hashed password and return a 201 status with the created user's ID and username.
3. IF a signup request is received with an email that already exists in the database, THEN THE Auth_Service SHALL return a 409 status with a descriptive error message.
4. IF a signup request is received with a missing username, email, or password field, THEN THE Auth_Service SHALL return a 400 status with a descriptive validation error message.
5. THE Frontend SHALL provide a signup form with fields for username, email, and password, and a submit button.
6. WHEN the signup form is submitted successfully, THE Frontend SHALL redirect the User to the login page.
7. IF the signup form submission returns an error, THEN THE Frontend SHALL display the error message inline on the signup page without a full page reload.

---

### Requirement 2: User Authentication

**User Story:** As a registered user, I want to log in with my credentials, so that I can access ride booking features.

#### Acceptance Criteria

1. THE Auth_Service SHALL expose a POST `/api/auth/login` endpoint that accepts an email and password.
2. WHEN a login request is received with valid credentials, THE Auth_Service SHALL return a 200 status with a signed JWT and the user's username.
3. IF a login request is received with an unregistered email or incorrect password, THEN THE Auth_Service SHALL return a 401 status with a descriptive error message.
4. THE Frontend SHALL store the JWT in localStorage upon successful login.
5. THE Frontend SHALL provide a login form with fields for email and password, and a submit button.
6. WHEN the login form is submitted successfully, THE Frontend SHALL redirect the User to the ride booking page.
7. IF the login form submission returns an error, THEN THE Frontend SHALL display the error message inline on the login page.
8. THE Frontend SHALL provide a logout button on all authenticated pages that clears the JWT from localStorage and redirects the User to the login page.

---

### Requirement 3: Route Protection

**User Story:** As the system, I want to protect ride-related pages and APIs, so that only authenticated users can access them.

#### Acceptance Criteria

1. WHEN a request to any `/api/rides/*` endpoint is received without a valid JWT in the Authorization header, THE Ride_Service SHALL return a 401 status with an error message.
2. WHEN a request to any `/api/rides/*` endpoint is received with an expired or malformed JWT, THE Ride_Service SHALL return a 401 status with a descriptive error message.
3. WHEN an unauthenticated User navigates to the ride booking page, THE Frontend SHALL redirect the User to the login page.

---

### Requirement 4: Ride Booking

**User Story:** As a logged-in user, I want to enter pickup and drop locations and select a vehicle type, so that I can confirm a ride booking.

#### Acceptance Criteria

1. THE Frontend SHALL provide a ride booking form with fields for pickup location, drop location, and a selection of ride types: auto, cab, and bike.
2. WHEN the booking form is submitted with valid pickup location, drop location, and ride type, THE Frontend SHALL send a POST request to `/api/rides/book` with the JWT in the Authorization header.
3. THE Ride_Service SHALL expose a POST `/api/rides/book` endpoint that accepts pickup location, drop location, and ride type.
4. WHEN a valid booking request is received, THE Ride_Service SHALL invoke the Driver_Service to assign a driver, create a Booking record with status "confirmed", and return a 201 status with the booking ID, assigned driver name, vehicle number, and ride type.
5. IF a booking request is received with a missing pickup location, drop location, or ride type, THEN THE Ride_Service SHALL return a 400 status with a descriptive validation error message.
6. WHEN a booking is confirmed, THE Frontend SHALL display the booking ID, assigned driver name, vehicle number, and ride type on a booking confirmation view.

---

### Requirement 5: Driver Assignment Simulation

**User Story:** As the system, I want to randomly assign an available driver from the database, so that each booking has a simulated driver.

#### Acceptance Criteria

1. THE Driver_Service SHALL maintain a Drivers collection in the database with at least 5 pre-seeded driver records, each containing a name and vehicle number.
2. WHEN a booking is created, THE Driver_Service SHALL select one driver at random from the Drivers collection and associate the driver's ID with the Booking record.
3. IF no drivers exist in the Drivers collection, THEN THE Driver_Service SHALL return an error causing THE Ride_Service to return a 503 status with the message "No drivers available".

---

### Requirement 6: View Current Ride

**User Story:** As a logged-in user, I want to view my current active ride, so that I can see the booking details and driver information.

#### Acceptance Criteria

1. THE Ride_Service SHALL expose a GET `/api/rides/current` endpoint that returns the most recent Booking with status "confirmed" for the authenticated User.
2. WHEN a GET `/api/rides/current` request is received and an active booking exists, THE Ride_Service SHALL return a 200 status with the booking ID, pickup location, drop location, ride type, driver name, vehicle number, and booking status.
3. IF no active booking exists for the authenticated User, THEN THE Ride_Service SHALL return a 404 status with the message "No active ride found".
4. THE Frontend SHALL display the current ride details on the ride booking page when an active booking exists.

---

### Requirement 7: Cancel Ride

**User Story:** As a logged-in user, I want to cancel my current ride, so that I can change my plans.

#### Acceptance Criteria

1. THE Ride_Service SHALL expose a PATCH `/api/rides/:bookingId/cancel` endpoint.
2. WHEN a cancel request is received for a Booking with status "confirmed" that belongs to the authenticated User, THE Ride_Service SHALL update the Booking status to "cancelled" and return a 200 status with the updated booking.
3. IF a cancel request is received for a Booking that does not belong to the authenticated User, THEN THE Ride_Service SHALL return a 403 status with a descriptive error message.
4. IF a cancel request is received for a Booking with a status other than "confirmed", THEN THE Ride_Service SHALL return a 400 status with the message "Only confirmed rides can be cancelled".
5. THE Frontend SHALL provide a cancel button on the current ride view that sends the cancel request and updates the UI to reflect the cancelled status.

---

### Requirement 8: Ride History

**User Story:** As a logged-in user, I want to view all my past rides, so that I can track my travel history.

#### Acceptance Criteria

1. THE Ride_Service SHALL expose a GET `/api/rides/history` endpoint that returns all Booking records for the authenticated User, ordered by creation date descending.
2. WHEN a GET `/api/rides/history` request is received, THE Ride_Service SHALL return a 200 status with an array of bookings, each containing booking ID, pickup location, drop location, ride type, driver name, vehicle number, booking status, and creation date.
3. WHEN the history array is empty, THE Ride_Service SHALL return a 200 status with an empty array.
4. THE Frontend SHALL provide a ride history page that displays all past bookings in a list, showing ride type, pickup, drop, driver name, status, and date for each entry.
5. WHEN the ride history list is empty, THE Frontend SHALL display the message "No ride history found".

---

### Requirement 9: Database Schema

**User Story:** As a developer, I want well-defined database collections, so that data is stored consistently.

#### Acceptance Criteria

1. THE System SHALL maintain a Users collection with fields: id, username, email (unique), hashed password, and created date.
2. THE System SHALL maintain a Drivers collection with fields: id, name, and vehicle number.
3. THE System SHALL maintain a Rides collection with fields: id, user ID (reference to Users), driver ID (reference to Drivers), pickup location, drop location, ride type, booking status, and created date.
4. WHEN the application starts for the first time, THE System SHALL seed the Drivers collection with at least 5 driver records if the collection is empty.

---

### Requirement 10: Playwright Authentication Tests

**User Story:** As a QA engineer, I want automated authentication tests, so that login and signup flows are continuously validated.

#### Acceptance Criteria

1. THE Test_Runner SHALL include a test that submits valid credentials and asserts the User is redirected to the ride booking page.
2. THE Test_Runner SHALL include a test that submits invalid credentials and asserts an error message is displayed on the login page.
3. THE Test_Runner SHALL include a test that completes the full signup flow with a unique email and asserts the User is redirected to the login page.
4. THE Test_Runner SHALL include a test that clicks the logout button and asserts the User is redirected to the login page and the JWT is removed from localStorage.
5. WHEN any authentication test fails after the first attempt, THE Test_Runner SHALL retry the test up to 2 additional times before marking it as failed.

---

### Requirement 11: Playwright Ride Booking Tests

**User Story:** As a QA engineer, I want automated ride booking tests, so that the booking flow is continuously validated.

#### Acceptance Criteria

1. THE Test_Runner SHALL include a test that logs in, fills the booking form with valid data, selects each ride type (auto, cab, bike) in separate test cases, and asserts the booking confirmation view displays a booking ID and driver details.
2. THE Test_Runner SHALL include a test that logs in, books a ride, and asserts the current ride view displays the correct booking details.
3. THE Test_Runner SHALL include a test that logs in, books a ride, clicks cancel, and asserts the ride status changes to "cancelled" in the UI.
4. WHEN any ride booking test fails after the first attempt, THE Test_Runner SHALL retry the test up to 2 additional times before marking it as failed.

---

### Requirement 12: Playwright Failure Scenario Tests

**User Story:** As a QA engineer, I want automated failure scenario tests, so that error handling and access control are continuously validated.

#### Acceptance Criteria

1. THE Test_Runner SHALL include a test that navigates to the ride booking page without logging in and asserts the User is redirected to the login page.
2. THE Test_Runner SHALL include a test that submits the booking form with empty pickup or drop location fields and asserts a validation error is displayed.
3. THE Test_Runner SHALL include a test that attempts to cancel an already-cancelled ride and asserts an appropriate error message is displayed.
4. WHEN any failure scenario test fails after the first attempt, THE Test_Runner SHALL retry the test up to 2 additional times before marking it as failed.

---

### Requirement 13: Cross-Browser and Reporting

**User Story:** As a QA engineer, I want tests to run across multiple browsers with an HTML report, so that compatibility issues are caught early.

#### Acceptance Criteria

1. THE Test_Runner SHALL execute all Playwright tests against Chromium, Firefox, and WebKit browser engines.
2. THE Test_Runner SHALL generate an HTML test report after each test run, saved to the `playwright-report` directory.
3. THE Test_Runner SHALL read the base URL and test credentials from environment variables defined in a `.env` file, with fallback defaults for local development.
4. THE Test_Runner SHALL capture a screenshot on test failure and attach it to the HTML report.

---

### Requirement 14: Parser and Serializer Round-Trip (API Contracts)

**User Story:** As a developer, I want API request and response bodies to be consistently serialized and deserialized, so that data integrity is maintained across the network boundary.

#### Acceptance Criteria

1. THE Ride_Service SHALL parse incoming JSON request bodies for all POST and PATCH endpoints.
2. THE Ride_Service SHALL serialize all response objects to JSON before sending.
3. FOR ALL valid Booking objects, serializing to JSON and then deserializing SHALL produce an equivalent Booking object (round-trip property).
4. IF a request body contains malformed JSON, THEN THE System SHALL return a 400 status with the message "Invalid JSON".

---

### Requirement 15: Testing Dashboard UI

**User Story:** As a QA engineer or operator, I want a dashboard UI to trigger test runs and monitor results, so that I can run and observe Playwright tests without using the command line.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a web page with a "Run Tests" button, a browser selection dropdown (Chromium, Firefox, WebKit), a Live Logs section, a Test Results section, and a "View Report" button.
2. WHEN the "Run Tests" button is clicked, THE Dashboard SHALL disable the button, clear previous logs and results, and send a POST request to `/api/dashboard/run-tests` with the selected browser.
3. WHEN a test run is in progress, THE Dashboard SHALL stream log lines into the Live Logs section in real time as they are produced.
4. WHEN a test run completes, THE Dashboard SHALL display the total test count, passed count, and failed count in the Test Results section.
5. WHEN the "View Report" button is clicked, THE Dashboard SHALL open the Playwright HTML report in a new browser tab.
6. WHEN a test run is in progress, THE Dashboard SHALL show a visual indicator (e.g., spinner or status text) to communicate that tests are running.
7. IF a test run request fails to start, THE Dashboard SHALL display an error message in the Live Logs section.

---

### Requirement 16: Dashboard Backend — Trigger Tests

**User Story:** As the Dashboard UI, I want a backend endpoint to start a Playwright test run, so that tests can be triggered programmatically.

#### Acceptance Criteria

1. THE Dashboard_Service SHALL expose a POST `/api/dashboard/run-tests` endpoint that accepts a `browser` field (one of: chromium, firefox, webkit).
2. WHEN a valid run-tests request is received, THE Dashboard_Service SHALL spawn a Playwright child process targeting the specified browser and return a 200 status with a `runId` that uniquely identifies the test run.
3. IF a run-tests request is received with an invalid or missing browser value, THEN THE Dashboard_Service SHALL return a 400 status with a descriptive validation error.
4. IF a test run is already in progress, THEN THE Dashboard_Service SHALL return a 409 status with the message "A test run is already in progress".
5. THE Dashboard_Service SHALL create a TestRun record in the database when a run starts, with status "running", the selected browser, and the start timestamp.

---

### Requirement 17: Dashboard Backend — Stream Logs

**User Story:** As the Dashboard UI, I want to receive live log output from a running test, so that I can display progress in real time.

#### Acceptance Criteria

1. THE Dashboard_Service SHALL expose a GET `/api/dashboard/logs/:runId` endpoint that streams log lines for the specified TestRun using Server-Sent Events (SSE).
2. WHEN a log line is produced by the Playwright child process, THE Dashboard_Service SHALL emit it as an SSE event to all connected clients for that runId.
3. WHEN the Playwright process exits, THE Dashboard_Service SHALL emit a final SSE event with the event type "done" and then close the SSE connection.
4. IF the requested runId does not exist, THEN THE Dashboard_Service SHALL return a 404 status.
5. THE Dashboard_Service SHALL buffer log lines produced before a client connects so that late-joining clients receive the full log history for a run.

---

### Requirement 18: Dashboard Backend — Store and Retrieve Results

**User Story:** As the Dashboard UI, I want to retrieve the results of a completed test run, so that I can display pass/fail counts.

#### Acceptance Criteria

1. WHEN a Playwright process exits, THE Dashboard_Service SHALL parse the stdout/stderr output to extract total, passed, and failed test counts and persist them on the TestRun record.
2. THE Dashboard_Service SHALL update the TestRun record status to "completed" (or "failed" if the process exited with a non-zero code and no results were parsed) and record the end timestamp.
3. THE Dashboard_Service SHALL expose a GET `/api/dashboard/results/:runId` endpoint that returns the TestRun record including browser, status, total, passed, failed counts, start time, and end time.
4. IF the requested runId does not exist, THEN THE Dashboard_Service SHALL return a 404 status.
5. THE Dashboard_Service SHALL expose a GET `/api/dashboard/results` endpoint that returns all TestRun records ordered by start time descending.

---

### Requirement 19: Mock Delay and Concurrency Awareness

**User Story:** As a developer, I want the booking API to simulate realistic latency and document concurrency considerations, so that the system behaves like a real-world service under test.

#### Acceptance Criteria

1. THE Ride_Service SHALL introduce a configurable mock delay (default 500 ms, overridable via environment variable `MOCK_DELAY_MS`) on the POST `/api/rides/book` endpoint to simulate real API latency.
2. THE System documentation SHALL describe the concurrency issue where two simultaneous booking requests could be assigned the same driver, and SHALL document the chosen mitigation strategy (e.g., optimistic locking or sequential driver selection).
3. WHEN two concurrent booking requests arrive, THE Ride_Service SHALL ensure each request is assigned a distinct driver if multiple drivers are available.

---

### Requirement 20: CI/CD Integration

**User Story:** As a developer, I want a GitHub Actions workflow configuration, so that Playwright tests run automatically on every push or pull request.

#### Acceptance Criteria

1. THE System SHALL include a `.github/workflows/playwright.yml` file that defines a CI job triggered on push and pull_request events to the main branch.
2. THE CI job SHALL install Node.js dependencies, install Playwright browsers, start the backend server, and run the full Playwright test suite.
3. THE CI job SHALL upload the Playwright HTML report as a build artifact on completion.
4. THE CI job SHALL set required environment variables (base URL, test credentials) via GitHub Actions environment variables or secrets.
