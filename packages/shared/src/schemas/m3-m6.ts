import { z } from 'zod';
import { partialForUpdate } from './partial.js';

// Every list needs a limit: Zod checks it before reading the rows, so a huge list cannot use up the server's memory.
const MAX_ROWS = 1000;
const MAX_ROWS_MESSAGE = `Use at most ${MAX_ROWS} rows`;

// --- M3: Inventory & Stock Movements ---
export const STOCK_MOVEMENT_TYPES = [
  'OPENING_STOCK',
  'PURCHASE_RECEIPT',
  'SALES_ISSUE',
  'SALES_RETURN',
  'MANUAL_ADJUSTMENT',
  'CORRECTION',
] as const;

export const stockAdjustmentSchema = z.object({
  productId: z.string().uuid('Select a valid product'),
  movementType: z.enum(['OPENING_STOCK', 'MANUAL_ADJUSTMENT', 'CORRECTION', 'SALES_RETURN']),
  quantityDelta: z.coerce
    .number()
    .refine((n) => Number.isFinite(n) && n !== 0, 'Quantity change cannot be zero')
    .refine((n) => Math.abs(n) <= 1_000_000, 'Quantity change is too large'),
  reason: z.string().trim().min(3, 'Reason is required (min 3 characters)').max(300),
});

// --- M4: Purchases & Goods Receiving ---
export const purchaseLineInputSchema = z.object({
  productId: z.string().uuid('Select a valid product'),
  orderedQty: z.coerce.number().positive('Ordered quantity must be greater than 0').max(1_000_000),
  unitCost: z.coerce.number().min(0, 'Unit cost cannot be negative').max(999_999_999),
  discountAmount: z.coerce.number().min(0).max(999_999_999).optional().default(0),
  taxRatePercent: z.coerce.number().min(0).max(100),
});

export const createPurchaseOrderSchema = z.object({
  supplierId: z.string().uuid('Select a supplier'),
  orderDate: z.string().min(1, 'Order date is required'),
  expectedDate: z.string().optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
  status: z.enum(['DRAFT', 'ORDERED']).optional().default('DRAFT'),
  lines: z.array(purchaseLineInputSchema).min(1, 'Add at least one line item').max(MAX_ROWS, MAX_ROWS_MESSAGE),
});

export const updatePurchaseOrderSchema = z.object({
  supplierId: z.string().uuid().optional(),
  orderDate: z.string().min(1).optional(),
  expectedDate: z.string().optional(),
  notes: z.string().trim().max(1000).optional(),
  lines: z.array(purchaseLineInputSchema).min(1).max(MAX_ROWS, MAX_ROWS_MESSAGE).optional(),
});

export const goodsReceiptLineInputSchema = z.object({
  purchaseOrderLineId: z.string().uuid().optional(),
  productId: z.string().uuid('Select a valid product'),
  receivedQty: z.coerce.number().positive('Received quantity must be greater than 0').max(1_000_000),
  unitCost: z.coerce.number().min(0).max(999_999_999),
  taxRatePercent: z.coerce.number().min(0).max(100),
});

export const confirmGoodsReceiptSchema = z.object({
  purchaseOrderId: z.string().uuid().optional(),
  supplierId: z.string().uuid('Select a supplier'),
  receiptDate: z.string().min(1, 'Receipt date is required'),
  supplierInvoiceRef: z.string().trim().max(100).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
  lines: z.array(goodsReceiptLineInputSchema).min(1, 'Receive at least one line item').max(MAX_ROWS, MAX_ROWS_MESSAGE),
});

export const cancelReasonSchema = z.object({
  reason: z.string().trim().min(3, 'Reason is required (min 3 characters)').max(300),
});

// --- M5: Sales, GST Invoicing & Credit Notes ---
export const salesLineInputSchema = z.object({
  productId: z.string().uuid('Select a valid product'),
  description: z.string().trim().max(300).optional().default(''),
  quantity: z.coerce.number().positive('Quantity must be greater than 0').max(1_000_000),
  unitPrice: z.coerce.number().min(0, 'Unit price cannot be negative').max(999_999_999),
  discountAmount: z.coerce.number().min(0).max(999_999_999).optional().default(0),
  taxRatePercent: z.coerce.number().min(0).max(100),
});

export const createSalesInvoiceSchema = z.object({
  customerId: z.string().uuid('Select a customer'),
  invoiceDate: z.string().min(1, 'Invoice date is required'),
  dueDate: z.string().optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
  lines: z.array(salesLineInputSchema).min(1, 'Add at least one line item').max(MAX_ROWS, MAX_ROWS_MESSAGE),
});

export const updateSalesInvoiceSchema = partialForUpdate(createSalesInvoiceSchema);

export const createCreditNoteSchema = z.object({
  salesInvoiceId: z.string().uuid('Select an invoice'),
  issueDate: z.string().min(1, 'Issue date is required'),
  reason: z.string().trim().min(3, 'Reason is required').max(300),
  restockItems: z.boolean().default(true),
  lines: z
    .array(
      z.object({
        invoiceLineId: z.string().uuid('Select invoice line'),
        quantity: z.coerce.number().positive('Quantity must be greater than 0').max(1_000_000),
      })
    )
    .min(1, 'Select at least one item to credit')
    .max(MAX_ROWS, MAX_ROWS_MESSAGE),
});

// --- M6: Payments, Allocations & Expenses ---
export const allocationInputSchema = z.object({
  documentId: z.string().uuid(),
  allocatedAmount: z.coerce.number().positive('Allocated amount must be positive').max(999_999_999),
});

export const createCustomerReceiptSchema = z.object({
  customerId: z.string().uuid('Select a customer'),
  receiptDate: z.string().min(1, 'Receipt date is required'),
  amount: z.coerce.number().positive('Amount must be greater than 0').max(999_999_999),
  paymentMethodId: z.string().uuid('Select a payment method'),
  reference: z.string().trim().max(100).optional().default(''),
  notes: z.string().trim().max(500).optional().default(''),
  allocations: z.array(allocationInputSchema).max(MAX_ROWS, MAX_ROWS_MESSAGE).optional().default([]),
});

export const createSupplierPaymentSchema = z.object({
  supplierId: z.string().uuid('Select a supplier'),
  paymentDate: z.string().min(1, 'Payment date is required'),
  amount: z.coerce.number().positive('Amount must be greater than 0').max(999_999_999),
  paymentMethodId: z.string().uuid('Select a payment method'),
  reference: z.string().trim().max(100).optional().default(''),
  notes: z.string().trim().max(500).optional().default(''),
  allocations: z.array(allocationInputSchema).max(MAX_ROWS, MAX_ROWS_MESSAGE).optional().default([]),
});

export const createExpenseSchema = z.object({
  expenseDate: z.string().min(1, 'Expense date is required'),
  categoryId: z.string().uuid('Select an expense category'),
  amount: z.coerce.number().positive('Amount must be greater than 0').max(999_999_999),
  paymentMethodId: z.string().uuid('Select a payment method'),
  reference: z.string().trim().max(100).optional().default(''),
  description: z.string().trim().min(2, 'Description is required').max(500),
  attachmentPath: z.string().trim().max(500).optional().default(''),
  postImmediately: z.boolean().optional().default(false),
});

export const updateExpenseSchema = partialForUpdate(createExpenseSchema.omit({ postImmediately: true }));

export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;
export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;
export type UpdatePurchaseOrderInput = z.infer<typeof updatePurchaseOrderSchema>;
export type ConfirmGoodsReceiptInput = z.infer<typeof confirmGoodsReceiptSchema>;
export type CreateSalesInvoiceInput = z.infer<typeof createSalesInvoiceSchema>;
export type UpdateSalesInvoiceInput = z.infer<typeof updateSalesInvoiceSchema>;
export type CreateCreditNoteInput = z.infer<typeof createCreditNoteSchema>;
export type CreateCustomerReceiptInput = z.infer<typeof createCustomerReceiptSchema>;
export type CreateSupplierPaymentInput = z.infer<typeof createSupplierPaymentSchema>;
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;
