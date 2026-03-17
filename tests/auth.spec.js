require('dotenv').config();
const { test, expect } = require('@playwright/test');

const TEST_EMAIL = process.env.TEST_EMAIL || 'testuser@example.com';
const TEST_PASSWORD = process.env.TEST_PASSWORD || 'testpassword123';
const TEST_USERNAME = process.env.TEST_USERNAME || 'testuser';

test.describe('Authentication', () => {
  test('valid login redirects to booking page', async ({ page }) => {
    console.log('[auth] Navigating to login page');
    await page.goto('/index.html');

    console.log('[auth] Filling in valid credentials');
    await page.getByTestId('email-input').fill(TEST_EMAIL);
    await page.getByTestId('password-input').fill(TEST_PASSWORD);

    console.log('[auth] Clicking login button');
    await page.getByTestId('login-btn').click();

    console.log('[auth] Waiting for redirect to booking page');
    await page.waitForURL(/booking\.html/);
    expect(page.url()).toContain('booking.html');
    console.log('[auth] Valid login test passed');
  });

  test('invalid login shows error message', async ({ page }) => {
    console.log('[auth] Navigating to login page');
    await page.goto('/index.html');

    console.log('[auth] Filling in invalid credentials');
    await page.getByTestId('email-input').fill(TEST_EMAIL);
    await page.getByTestId('password-input').fill('wrongpassword');

    console.log('[auth] Clicking login button');
    await page.getByTestId('login-btn').click();

    console.log('[auth] Waiting for error message');
    const errorMsg = page.getByTestId('error-msg');
    await expect(errorMsg).toBeVisible();
    const errorText = await errorMsg.textContent();
    expect(errorText).toBeTruthy();
    console.log(`[auth] Error message displayed: "${errorText}"`);
  });

  test('signup flow with unique email redirects to login', async ({ page }) => {
    console.log('[auth] Navigating to signup page');
    await page.goto('/signup.html');

    const uniqueEmail = `testuser_${Date.now()}@example.com`;
    console.log(`[auth] Signing up with unique email: ${uniqueEmail}`);

    await page.getByTestId('username-input').fill(TEST_USERNAME);
    await page.getByTestId('email-input').fill(uniqueEmail);
    await page.getByTestId('password-input').fill(TEST_PASSWORD);

    console.log('[auth] Clicking signup button');
    await page.getByTestId('signup-btn').click();

    console.log('[auth] Waiting for redirect to login page');
    await page.waitForURL(/index\.html/);
    expect(page.url()).toContain('index.html');
    console.log('[auth] Signup flow test passed');
  });

  test('logout clears token and redirects to login', async ({ page }) => {
    console.log('[auth] Navigating to login page');
    await page.goto('/index.html');

    console.log('[auth] Logging in with valid credentials');
    await page.getByTestId('email-input').fill(TEST_EMAIL);
    await page.getByTestId('password-input').fill(TEST_PASSWORD);
    await page.getByTestId('login-btn').click();

    console.log('[auth] Waiting for booking page');
    await page.waitForURL(/booking\.html/);

    console.log('[auth] Clicking logout button');
    await page.getByTestId('logout-btn').click();

    console.log('[auth] Waiting for redirect to login page');
    await page.waitForURL(/index\.html/);
    expect(page.url()).toContain('index.html');

    console.log('[auth] Verifying token is cleared from localStorage');
    const token = await page.evaluate(() => localStorage.getItem('token'));
    expect(token).toBeFalsy();
    console.log('[auth] Logout test passed');
  });
});
