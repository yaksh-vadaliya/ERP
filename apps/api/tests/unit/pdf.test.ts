import { PassThrough } from 'node:stream';
import type { Response } from 'express';
import { describe, expect, it } from 'vitest';
import { type InvoicePdfData, streamInvoicePdf } from '../../src/lib/pdf.js';

const line = (name: string) => ({
  sku: 'SKU', name, hsnCode: '', unitSymbol: 'pcs', quantity: 1, unitPrice: 1, discountAmount: 0, taxRatePercent: 0, cgstAmount: 0, sgstAmount: 0, igstAmount: 0, lineTotal: 1,
});

async function render(change: Partial<InvoicePdfData>): Promise<{ pages: number; fonts: string; headers: Record<string, string> }> {
  const out = new PassThrough();
  const headers: Record<string, string> = {};
  const res = Object.assign(out, { setHeader: (k: string, v: string) => (headers[k] = v) }) as unknown as Response;
  streamInvoicePdf(res, {
    invoiceNumber: 'INV-1', status: 'ISSUED', invoiceDate: new Date(), dueDate: null, isInterState: false, subtotal: 1, discountTotal: 0, cgstTotal: 0, sgstTotal: 0, igstTotal: 0, roundOff: 0, grandTotal: 1, paidAmount: 0, creditedAmount: 0, notes: '',
    business: { businessName: 'Shop', legalName: '', gstin: '', stateCode: '', address: '', phone: '', email: '', logoUrl: '', invoiceFooter: '' },
    customer: { name: 'Customer', address: '', phone: '', email: '', gstin: '', stateCode: '' },
    lines: [line('Valve')],
    ...change,
  });
  const chunks: Buffer[] = [];
  for await (const chunk of out) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString('latin1');
  return { pages: (text.match(/\/Type \/Page\b/g) ?? []).length, fonts: text, headers };
}

describe('Invoice PDF', () => {
  it('uses a font that has the letters for Hindi and Gujarati names', async () => {
    const { fonts } = await render({ lines: [line('शर्मा वाल्व'), line('બ્રાસ વાલ્વ')] });
    expect(fonts).toMatch(/NotoSansDevanagari/);
    expect(fonts).toMatch(/NotoSansGujarati/);
  });

  it('adds pages when names are long, and survives extreme text', async () => {
    expect((await render({ lines: Array(20).fill(line('Valve')) })).pages).toBe(1);
    expect((await render({ lines: Array(20).fill(line('Long name '.repeat(15))) })).pages).toBeGreaterThan(1);
    expect((await render({ lines: [line('x'.repeat(150)), line('😀 தமிழ்')], notes: 'word '.repeat(200) })).pages).toBeGreaterThan(0);
  });

  it('keeps the file name safe and ignores a damaged logo', async () => {
    const business = { businessName: 'Shop', legalName: '', gstin: '', stateCode: '', address: '', phone: '', email: '', logoUrl: 'data:image/png;base64,AAAA', invoiceFooter: '' };
    const { headers } = await render({ invoiceNumber: 'A"/\r\n1', business });
    expect(headers['Content-Disposition']).toBe('inline; filename="A_1.pdf"');
  });
});
