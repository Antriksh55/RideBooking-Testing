require('dotenv').config();
const { test, expect, request } = require('@playwright/test');

const BASE_URL      = process.env.BASE_URL      || 'http://localhost:3000';
const TEST_EMAIL    = process.env.TEST_EMAIL    || 'testuser@example.com';
const TEST_PASSWORD = process.env.TEST_PASSWORD || 'testpassword123';

// Reset all driver state and cancel active rides before each test
test.beforeEach(async () => {
  const ctx = await request.newContext({ baseURL: BASE_URL });
  await ctx.post('/api/test/reset');
  await ctx.dispose();
});

// Helper: log in and navigate to the booking page
async function loginAndGoToBooking(page) {
  console.log('[booking] Navigating to login page');
  await page.goto('/index.html');
  await page.getByTestId('email-input').fill(TEST_EMAIL);
  await page.getByTestId('password-input').fill(TEST_PASSWORD);
  await page.getByTestId('login-btn').click();
  await page.waitForURL(/booking\.html/, { timeout: 10000 });
  console.log('[booking] Reached booking page');
}

// Helper: fill and submit the booking form, wait for confirmation section
async function bookRide(page, rideType = 'auto') {
  await page.getByTestId('pickup-input').fill('MG Road');
  await page.getByTestId('drop-input').fill('Koramangala');
  await page.getByTestId('ride-type-select').selectOption(rideType);
  console.log(`[booking] Submitting booking form with rideType="${rideType}"`);
  await page.getByTestId('book-btn').click();

  // Wait for the confirmation section to become visible
  const confirmSection = page.locator('#confirmation-section');
  await expect(confirmSection).toBeVisible({ timeout: 10000 });
  console.log('[booking] Confirmation section visible');
}

// Scoped helpers — read from confirmation section only
function confirmBookingId(page)   { return page.locator('#confirm-booking-id'); }
function confirmDriverName(page)  { return page.locator('#confirm-driver-name'); }
function confirmRideType(page)    { return page.locator('#confirm-ride-type'); }
function confirmStatus(page)      { return page.locator('#confirm-ride-status'); }
function confirmCancelBtn(page)   { return page.locator('#confirm-cancel-btn'); }

test.describe('Ride Booking', () => {
  test('book ride with type auto shows confirmation', async ({ page }) => {
    await loginAndGoToBooking(page);
    await bookRide(page, 'auto');

    const bookingId = await confirmBookingId(page).textContent();
    expect(bookingId).toBeTruthy();
    console.log(`[booking] bookingId: ${bookingId}`);

    const driverName = await confirmDriverName(page).textContent();
    expect(driverName).toBeTruthy();

    const rideType = await confirmRideType(page).textContent();
    expect(rideType).toContain('auto');
  });

  test('book ride with type cab shows confirmation', async ({ page }) => {
    await loginAndGoToBooking(page);
    await bookRide(page, 'cab');

    const rideType = await confirmRideType(page).textContent();
    expect(rideType).toContain('cab');
  });

  test('book ride with type bike shows confirmation', async ({ page }) => {
    await loginAndGoToBooking(page);
    await bookRide(page, 'bike');

    const rideType = await confirmRideType(page).textContent();
    expect(rideType).toContain('bike');
  });

  test('booked ride shows confirmed status', async ({ page }) => {
    await loginAndGoToBooking(page);
    await bookRide(page, 'auto');

    const status = await confirmStatus(page).textContent();
    console.log(`[booking] ride status: ${status}`);
    expect(status).toContain('confirmed');
  });

  test('cancel ride changes status to cancelled', async ({ page }) => {
    await loginAndGoToBooking(page);
    await bookRide(page, 'auto');

    console.log('[booking] Clicking cancel button');
    await confirmCancelBtn(page).click();

    // Wait for button to enter cancelling state before asserting status
    await expect(confirmCancelBtn(page)).toBeDisabled({ timeout: 5000 });
    await expect(confirmStatus(page)).toContainText('cancelled', { timeout: 10000 });
    console.log('[booking] Ride successfully cancelled');
  });
});
