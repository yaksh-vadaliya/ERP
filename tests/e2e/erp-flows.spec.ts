import { expect, test } from '@playwright/test';

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@erp.local';
const ADMIN_PASS = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';
const STAFF_EMAIL = process.env.SEED_STAFF_EMAIL || 'staff@erp.local';
const STAFF_PASS = process.env.SEED_STAFF_PASSWORD || 'Staff@12345';

test.describe('Khatavo Browser E2E Flows', () => {
  test('enforces Staff RBAC boundaries in UI and redirects after sign-out', async ({ page }) => {
    await page.goto('/login', { waitUntil: 'networkidle' });
    await page.getByLabel(/Email address/i).fill(STAFF_EMAIL);
    await page.getByLabel(/^Password/i).fill(STAFF_PASS);
    await page.getByRole('button', { name: 'Sign In' }).click();

    await page.waitForURL('**/dashboard');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    // Staff must NOT see Admin-only navigation links
    const nav = page.getByRole('navigation', { name: 'Primary' });
    await expect(nav.getByRole('link', { name: 'Settings' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Users & Roles' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Audit Logs' })).toHaveCount(0);

    // Direct navigation to restricted route shows Access Restricted
    await page.goto('/settings');
    await expect(page.getByRole('heading', { name: 'Access Restricted' })).toBeVisible();

    // Sign out redirects to /login
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.waitForURL('**/login');
  });

  test('executes Admin master creation -> inventory adjustment -> sales invoice -> receipt -> report check', async ({
    page,
  }) => {
    const suffix = Date.now();
    const customerName = `E2E Customer ${suffix}`;
    const productSku = `E2E-${suffix}`;
    const productName = `E2E Brass Valve ${suffix}`;

    // 1. Login as Admin
    await page.goto('/login', { waitUntil: 'networkidle' });
    await page.getByLabel(/Email address/i).fill(ADMIN_EMAIL);
    await page.getByLabel(/^Password/i).fill(ADMIN_PASS);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('**/dashboard');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    // 2. Create Customer
    await page.goto('/customers', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '+ New Customer' }).click();
    await page.getByLabel(/Business \/ Full Name/i).fill(customerName);
    await page.getByLabel(/Phone/i).fill('9876501234');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('button', { name: customerName })).toBeVisible();

    // 3. Create Product
    await page.goto('/products', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '+ New Product' }).click();
    await page.getByLabel(/SKU \/ Code/i).fill(productSku);
    await page.getByLabel(/Product Name/i).fill(productName);
    await page.getByLabel(/Purchase Cost/i).fill('100');
    await page.getByLabel(/Selling Price/i).fill('250');
    await page.getByRole('button', { name: 'Save Product' }).click();
    await expect(page.getByRole('cell', { name: productName })).toBeVisible();

    // 4. Adjust Opening Stock (+10) in Inventory & verify negative-stock error shows INSIDE dialog
    await page.goto('/inventory', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '+ Adjust Stock' }).click();
    const productSelect = page.getByLabel('Product');
    const optionValue = await productSelect
      .locator('option', { hasText: productSku })
      .first()
      .getAttribute('value');
    expect(optionValue).toBeTruthy();
    await productSelect.selectOption(optionValue!);
    await page.getByLabel('Movement Type').selectOption('MANUAL_ADJUSTMENT');
    await page.getByLabel(/Quantity Delta/i).fill('-5');
    await page.getByLabel(/Reason/i).fill('Should fail negative stock');
    await page.getByRole('button', { name: 'Post Adjustment' }).click();
    await expect(page.locator('dialog[open]').getByRole('alert')).toContainText('Insufficient stock');

    await page.getByLabel('Movement Type').selectOption('OPENING_STOCK');
    await page.getByLabel(/Quantity Delta/i).fill('10');
    await page.getByLabel(/Reason/i).fill('E2E initial stock');
    await page.getByRole('button', { name: 'Post Adjustment' }).click();
    await expect(page.getByText('Stock adjustment posted successfully.')).toBeVisible();

    // 5. Create & Finalize Sales Invoice (Qty 2 -> ₹500 + GST)
    await page.goto('/sales', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '+ New Invoice' }).click();
    const custSelect = page.getByLabel(/Customer/i);
    const custOptionVal = await custSelect
      .locator('option', { hasText: customerName })
      .first()
      .getAttribute('value');
    await custSelect.selectOption(custOptionVal!);

    const lineProdSelect = page.getByLabel('Line 1 product');
    const lineProdVal = await lineProdSelect
      .locator('option', { hasText: productSku })
      .first()
      .getAttribute('value');
    await lineProdSelect.selectOption(lineProdVal!);
    await page.locator('input[placeholder="Qty"]').fill('2');
    await page.getByRole('button', { name: 'Save Draft' }).click();
    await expect(page.getByText('Draft invoice created.')).toBeVisible();

    // Open draft detail and finalize
    const draftRow = page.locator('tr', { hasText: customerName }).first();
    await draftRow.getByRole('button', { name: 'View' }).click();
    await page.getByRole('button', { name: 'Finalize Invoice' }).click();
    await expect(page.getByText(/finalized and stock deducted/i)).toBeVisible();

    // 6. Record Payment (₹300 partial receipt)
    await page.goto('/payments', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '+ Customer Receipt' }).click();
    const payParty = page.locator('#pay-party');
    const payPartyVal = await payParty
      .locator('option', { hasText: customerName })
      .first()
      .getAttribute('value');
    await payParty.selectOption(payPartyVal!);
    await page.getByLabel(/Amount/i).fill('300');
    await page.getByRole('button', { name: 'Post Payment' }).click();
    await expect(page.getByText('Customer receipt posted.')).toBeVisible();

    // 7. Verify Expenses Draft -> Edit -> Post flow
    await page.goto('/expenses', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '+ New Expense' }).click();
    await page.getByLabel(/Amount/i).fill('450');
    await page.getByLabel(/Description/i).fill(`E2E Courier ${suffix}`);
    const postNowCheckbox = page.getByLabel(/Post expense immediately/i);
    if (await postNowCheckbox.isChecked()) {
      await postNowCheckbox.uncheck();
    }
    await page.getByRole('button', { name: 'Save Expense' }).click();
    await expect(page.getByText('Expense saved.')).toBeVisible();

    const expRow = page.locator('tr', { hasText: `E2E Courier ${suffix}` }).first();
    await expRow.getByRole('button', { name: 'Edit' }).click();
    await page.getByLabel(/Amount/i).fill('500');
    await page.getByRole('button', { name: 'Save Expense' }).click();
    await expect(page.getByText('Draft expense updated.')).toBeVisible();
    await expRow.getByRole('button', { name: 'Post' }).click();
    await expect(expRow.getByText('POSTED')).toBeVisible();

    // 8. Verify Reports page loads and shows data
    await page.goto('/reports', { waitUntil: 'networkidle' });
    await expect(page.getByRole('link', { name: 'Export CSV' })).toBeVisible();
    await page.getByRole('tab', { name: 'Inventory' }).click();
    await expect(page.getByRole('cell', { name: productName })).toBeVisible();
  });
});
