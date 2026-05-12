import { test, expect } from '@playwright/test';

test('verify home page and check for console errors', async ({ page }) => {
  const logs: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') logs.push(msg.text());
  });

  await page.goto('http://localhost:3000');
  
  // Check title or main content
  await expect(page).toHaveTitle(/D&D Web Game/i);

  // Check for critical console errors
  if (logs.length > 0) {
    console.error('Console errors found:', logs);
  }
  expect(logs.length).toBe(0);
  
  console.log('Page loaded successfully without console errors.');
});
