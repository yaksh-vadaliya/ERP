import { Router } from 'express';
import { DocumentType } from '@prisma/client';
import { PERMISSIONS } from '@erp/shared';
import { assistantRouter } from './assistant.js';
import { auditRouter } from './audit.js';
import { authRouter } from './auth.js';
import { dashboardRouter } from './dashboard.js';
import { expensesRouter } from './expenses.js';
import { healthRouter } from './health.js';
import { inventoryRouter } from './inventory.js';
import { mastersRouter } from './masters.js';
import { createPartyRouter } from './parties.js';
import { paymentsRouter } from './payments.js';
import { productsRouter } from './products.js';
import { purchasesRouter } from './purchases.js';
import { reportsRouter } from './reports.js';
import { rolesRouter } from './roles.js';
import { salesRouter } from './sales.js';
import { settingsRouter } from './settings.js';
import { usersRouter } from './users.js';

export const v1Router = Router();

v1Router.use('/health', healthRouter);
v1Router.use('/assistant', assistantRouter);
v1Router.use('/auth', authRouter);
v1Router.use('/users', usersRouter);
v1Router.use('/roles', rolesRouter);
v1Router.use('/audit-logs', auditRouter);
v1Router.use('/settings', settingsRouter);
v1Router.use('/masters', mastersRouter);
v1Router.use(
  '/customers',
  createPartyRouter({
    entityType: 'Customer',
    docType: DocumentType.CUSTOMER,
    viewPermission: PERMISSIONS.CUSTOMERS_VIEW,
    managePermission: PERMISSIONS.CUSTOMERS_MANAGE,
  })
);
v1Router.use(
  '/suppliers',
  createPartyRouter({
    entityType: 'Supplier',
    docType: DocumentType.SUPPLIER,
    viewPermission: PERMISSIONS.SUPPLIERS_VIEW,
    managePermission: PERMISSIONS.SUPPLIERS_MANAGE,
  })
);
v1Router.use('/products', productsRouter);
v1Router.use('/inventory', inventoryRouter);
v1Router.use('/purchases', purchasesRouter);
v1Router.use('/sales', salesRouter);
v1Router.use('/payments', paymentsRouter);
v1Router.use('/expenses', expensesRouter);
v1Router.use('/dashboard', dashboardRouter);
v1Router.use('/reports', reportsRouter);
