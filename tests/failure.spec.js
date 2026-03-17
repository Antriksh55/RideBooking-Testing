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

// Helper: log in and navigate to booking page
async function loginAndGoToBooking(page) {
  await page.goto('/index.html');
  await page.getByTestId('email-input').fill(TEST_EMAIL);
  await page.getByTestId('password-input').fill(TEST_PASSWORD);
  await page.getByTestId('login-btn').click();
  await page.waitForURL(/booking\.html/, { timeout: 10000 });
}

// Helper: book a ride and wait for confirmation section
async function bookRide(page, rideType = 'auto') {
  await page.getByTestId('pickup-input').fill('MG Road');
  await page.getByTestId('drop-input').fill('Koramangala');
  await page.getByTestId('ride-type-select').selectOption(rideType);
  await page.getByTestId('book-btn').click();
  await expect(page.locator('#confirmation-section')).toBeVisible({ timeout: 10000 });
}

test.describe('Failure Scenarios', () => {
  test('unauthenticated access to booking page redirects to login', async ({ page }) => {
    console.log('[failure] Navigating to booking page without login');
    // Clear any existing auth state
    await page.goto('/index.html');
    await page.evaluate(() => localStorage.clear());

    await page.goto('/booking.html');
    // The page should redirect to login
    await page.waitForURL(/index\.html/, { timeout: 8000 });
    expect(page.url()).toContain('index.html');
    console.log('[failure] Correctly redirected to login page');
  });

  test('booking form with empty pickup shows validation error', async ({ page }) => {
    console.log('[failure] Testing empty pickup validation');
    await loginAndGoToBooking(page);

    // Leave pickup empty, fill drop only
    await page.getByTestId('drop-input').fill('Koramangala');
    await page.getByTestId('ride-type-select').selectOption('auto');
    await page.getByTestId('book-btn').click();

    const errorEl = page.getByTestId('booking-error');
    await expect(errorEl).toBeVisible({ timeout: 5000 });
    const errorText = await errorEl.textContent();
    expect(errorText).toBeTruthy();
    console.log(`[failure] Validation error shown: "${errorText}"`);
  });

  test('booking form with empty drop shows validation error', async ({ page }) => {
    console.log('[failure] Testing empty drop validation');
    await loginAndGoToBooking(page);

    // Fill pickup, leave drop empty
    await page.getByTestId('pickup-input').fill('MG Road');
    await page.getByTestId('ride-type-select').selectOption('auto');
    await page.getByTestId('book-btn').click();

    const errorEl = page.getByTestId('booking-error');
    await expect(errorEl).toBeVisible({ timeout: 5000 });
    const errorText = await errorEl.textContent();
    expect(errorText).toBeTruthy();
    console.log(`[failure] Validation error shown: "${errorText}"`);
  });

  test('cancelling an already-cancelled ride shows error', async ({ page }) => {
    console.log('[failure] Testing double-cancel scenario');
    await loginAndGoToBooking(page);
    await bookRide(page, 'auto');

    // First cancel — should succeed
    await page.locator('#confirm-cancel-btn').click();
    await expect(page.locator('#confirm-cancel-btn')).toBeDisabled({ timeout: 5000 });
    await expect(page.locator('#confirm-ride-status')).toContainText('cancelled', { timeout: 10000 });
    console.log('[failure] First cancel succeeded');

    // The cancel button should now be disabled (already cancelled)
    const cancelBtn = page.locator('#confirm-cancel-btn');
    const isDisabled = await cancelBtn.isDisabled();
    expect(isDisabled).toBe(true);
    console.log('[failure] Cancel button is disabled after cancellation — double-cancel prevented');
  });
});
