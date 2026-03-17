# Ride Booking Testing Platform

A complete ride booking web application with a testing dashboard and Playwright E2E automation.

## Project Structure

```
/
├── backend/          Node.js + Express API (MVC)
├── frontend/         HTML/CSS/JS ride booking app
├── dashboard/        Testing dashboard UI
├── tests/            Playwright E2E test suite
├── reports/          Playwright HTML reports (auto-generated)
└── .github/workflows CI/CD pipeline
```

## Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)
- Git

---

## Setup

### 1. Install backend dependencies

```bash
cd backend
npm install
```

### 2. Configure environment

```bash
cp .env.example backend/.env
```

Edit `backend/.env`:

```
MONGO_URI=mongodb://localhost:27017/ride-booking
JWT_SECRET=your_secret_key_here
MOCK_DELAY_MS=500
PORT=3000
```

### 3. Install Playwright and browsers

```bash
cd tests
npm install
npx playwright install
```

---

## Running the Application

### Start the backend (serves frontend + dashboard too)

```bash
cd backend
npm start
```

The server starts on `http://localhost:3000` and serves:
- Frontend app → `http://localhost:3000/index.html`
- Dashboard UI → `http://localhost:3000/dashboard/`
- API → `http://localhost:3000/api/`
- Reports → `http://localhost:3000/reports/`

---

## Running Tests

### Run all Playwright tests (all browsers)

```bash
cd tests
npx playwright test
```

### Run on a specific browser

```bash
npx playwright test --project=chromium
npx playwright test --project=firefox
npx playwright test --project=webkit
```

### Run a specific spec file

```bash
npx playwright test auth.spec.js
npx playwright test booking.spec.js
npx playwright test failure.spec.js
```

### View the HTML report

```bash
npx playwright show-report ../reports
```

---

## Environment Variables for Tests

Create `tests/.env`:

```
BASE_URL=http://localhost:3000
TEST_EMAIL=testuser@example.com
TEST_PASSWORD=testpassword123
TEST_USERNAME=testuser
```

> **Note:** The test user must be registered before running auth/booking tests.  
> Sign up once via `http://localhost:3000/signup.html` or via the API:
> ```bash
> curl -X POST http://localhost:3000/api/auth/signup \
>   -H "Content-Type: application/json" \
>   -d '{"username":"testuser","email":"testuser@example.com","password":"testpassword123"}'
> ```

---

## API Reference

### Auth

| Method | Endpoint              | Body                          | Response              |
|--------|-----------------------|-------------------------------|-----------------------|
| POST   | /api/auth/signup      | username, email, password     | 201 { userId, username } |
| POST   | /api/auth/login       | email, password               | 200 { token, username }  |

### Rides (require `Authorization: Bearer <token>`)

| Method | Endpoint                        | Body / Params                        | Response |
|--------|---------------------------------|--------------------------------------|----------|
| POST   | /api/rides/book                 | pickupLocation, dropLocation, rideType | 201 booking |
| GET    | /api/rides/current              | —                                    | 200 / 404 |
| PATCH  | /api/rides/:bookingId/cancel    | —                                    | 200 / 400 / 403 |
| GET    | /api/rides/history              | —                                    | 200 array |

### Dashboard

| Method | Endpoint                          | Body / Params | Response |
|--------|-----------------------------------|---------------|----------|
| POST   | /api/dashboard/run-tests          | browser       | 200 { runId } |
| GET    | /api/dashboard/logs/:runId        | —             | SSE stream |
| GET    | /api/dashboard/results/:runId     | —             | 200 TestRun |
| GET    | /api/dashboard/results            | —             | 200 array |

---

## CI/CD

GitHub Actions workflow at `.github/workflows/playwright.yml` runs on every push/PR to `main`.

Required GitHub Secrets:
- `MONGO_URI` — MongoDB connection string
- `JWT_SECRET` — JWT signing secret
- `TEST_EMAIL` (optional, defaults to testuser@example.com)
- `TEST_PASSWORD` (optional, defaults to testpassword123)

---

## How Automation Improves Reliability Over Manual Testing

| Aspect | Manual Testing | Playwright Automation |
|--------|---------------|----------------------|
| Speed | Minutes per test cycle | Seconds per full suite |
| Consistency | Human error possible | Deterministic, repeatable |
| Cross-browser | Tedious to repeat | Runs Chromium + Firefox + WebKit in parallel |
| Regression detection | Easy to miss | Every PR is validated |
| Failure evidence | Screenshots taken manually | Auto-captured on failure, attached to HTML report |
| Retry on flakiness | Manual re-run | `retries: 2` built into config |

---

## Concurrency Note

When two users book simultaneously, a naive `find()` + `save()` pattern can assign the same driver to both requests. This app uses MongoDB's atomic `findOneAndUpdate` to prevent this:

```js
const driver = await Driver.findOneAndUpdate(
  { inUse: false },
  { $set: { inUse: true } },
  { new: true }
);
```

This guarantees only one booking claims a given driver at a time. The `MOCK_DELAY_MS` environment variable (default 500ms) simulates real API latency and makes this race condition observable during load testing.
