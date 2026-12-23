import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import * as shared from '@erp/shared';
import {
  createCustomerSchema,
  updateCustomerSchema,
  updateExpenseSchema,
  updateProductSchema,
  updateSalesInvoiceSchema,
  updateSupplierSchema,
  updateTaxRateSchema,
} from '@erp/shared';

describe('Update schemas', () => {
  it('leave out fields that were not sent, so an update never resets saved values', () => {
    for (const schema of [
      updateCustomerSchema,
      updateSupplierSchema,
      updateProductSchema,
      updateSalesInvoiceSchema,
      updateExpenseSchema,
      updateTaxRateSchema,
    ]) {
      expect(schema.parse({})).toEqual({});
    }
    expect(updateCustomerSchema.parse({ name: ' Asha ' })).toEqual({ name: 'Asha' });
  });

  it('still check and clean the fields that were sent', () => {
    expect(updateCustomerSchema.parse({ gstin: '27abcde1234f1z5', phone: '' })).toEqual({ gstin: '27ABCDE1234F1Z5', phone: '' });
    expect(updateCustomerSchema.safeParse({ gstin: 'nope' }).success).toBe(false);
  });

  it('keep defaults when creating', () => {
    expect(createCustomerSchema.parse({ name: 'Asha' })).toMatchObject({ gstin: '', phone: '', openingBalance: 0 });
  });
});

describe('List limits', () => {
  it('reject an oversized list without checking every row, for every list in the shared schemas', () => {
    const isList = (field: unknown): boolean =>
      field instanceof z.ZodDefault || field instanceof z.ZodOptional ? isList(field.unwrap()) : field instanceof z.ZodArray;
    let lists = 0;
    for (const schema of Object.values(shared)) {
      if (!(schema instanceof z.ZodObject)) continue;
      for (const [key, field] of Object.entries(schema.shape)) {
        if (!isList(field)) continue;
        lists += 1;
        const issues = schema.safeParse({ [key]: Array(50_000).fill({}) }).error!.issues;
        expect(issues.filter((issue) => issue.path[0] === key)).toHaveLength(1);
      }
    }
    expect(lists).toBeGreaterThan(0);
  });
});
