import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import { registerFonts, textHeight, writeText } from './pdfText.js';

export interface InvoicePdfData {
  invoiceNumber: string;
  status: string;
  invoiceDate: Date;
  dueDate: Date | null;
  isInterState: boolean;
  /** False for a business without GST: no tax columns, and it may not be called a tax invoice. */
  gstInvoice: boolean;
  subtotal: number;
  discountTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  roundOff: number;
  grandTotal: number;
  paidAmount: number;
  creditedAmount: number;
  notes: string;
  business: {
    businessName: string;
    legalName: string;
    gstin: string;
    stateCode: string;
    address: string;
    phone: string;
    email: string;
    logoUrl: string;
    invoiceFooter: string;
  };
  customer: {
    name: string;
    address: string;
    phone: string;
    email: string;
    gstin: string;
    stateCode: string;
  };
  lines: Array<{
    sku: string;
    name: string;
    hsnCode: string;
    unitSymbol: string;
    quantity: number;
    unitPrice: number;
    discountAmount: number;
    taxRatePercent: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    lineTotal: number;
  }>;
}

const LEFT = 40;
const RIGHT = 555;
const PAGE_END = 755; // the footer goes below this
const INK = '#0F172A';
const money = (n: number) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rupees = (n: number) => `₹${money(n)}`;
const fmtDate = (d: Date) => d.toISOString().slice(0, 10);

type Column = { title: string; x: number; width: number; align: 'left' | 'right' };

const GST_COLUMNS: Column[] = [
  { title: '#', x: 46, width: 18, align: 'left' },
  { title: 'Item / HSN', x: 66, width: 160, align: 'left' },
  { title: 'Qty', x: 230, width: 50, align: 'right' },
  { title: 'Rate', x: 284, width: 62, align: 'right' },
  { title: 'Disc', x: 350, width: 46, align: 'right' },
  { title: 'GST', x: 400, width: 66, align: 'right' },
  { title: 'Total', x: 470, width: 79, align: 'right' },
];
const PLAIN_COLUMNS: Column[] = [
  { title: '#', x: 46, width: 18, align: 'left' },
  { title: 'Item', x: 66, width: 210, align: 'left' },
  { title: 'Qty', x: 280, width: 56, align: 'right' },
  { title: 'Rate', x: 340, width: 66, align: 'right' },
  { title: 'Disc', x: 410, width: 56, align: 'right' },
  { title: 'Total', x: 470, width: 79, align: 'right' },
];

export function streamInvoicePdf(res: Response, data: InvoicePdfData): void {
  const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true, info: { Title: `Invoice ${data.invoiceNumber}` } });
  registerFonts(doc);
  const gst = data.gstInvoice;
  const columns = gst ? GST_COLUMNS : PLAIN_COLUMNS;

  // Numbering prefixes are free text, so keep the file name to safe characters.
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${data.invoiceNumber.replace(/[^\w.-]+/g, '_')}.pdf"`);
  doc.pipe(res);
  doc.fillColor(INK);

  // Business, beside its logo if it has one
  const { business, customer } = data;
  let businessX = LEFT;
  if (/^data:image\/(png|jpe?g);base64,/.test(business.logoUrl)) {
    try {
      doc.image(Buffer.from(business.logoUrl.split(',')[1]!, 'base64'), LEFT, 40, { fit: [64, 48] });
      businessX = 115;
    } catch {
      // A damaged logo should not stop the invoice.
    }
  }
  const businessWidth = 370 - businessX;
  let y = writeText(doc, business.businessName, businessX, 38, { width: businessWidth, size: 16, bold: true }) + 2;
  for (const text of [
    business.legalName,
    business.address,
    gst && business.gstin ? `GSTIN: ${business.gstin}${business.stateCode ? ` (State ${business.stateCode})` : ''}` : '',
    [business.phone, business.email].filter(Boolean).join(' | '),
  ]) {
    y = writeText(doc, text, businessX, y, { width: businessWidth });
  }

  // Invoice details
  const side = { width: RIGHT - 380, align: 'right' } as const;
  let sideY = writeText(doc, gst ? 'TAX INVOICE' : 'INVOICE', 380, 38, { ...side, size: 18, bold: true }) + 2;
  for (const text of [
    `Invoice #: ${data.invoiceNumber}`,
    `Date: ${fmtDate(data.invoiceDate)}`,
    data.dueDate ? `Due date: ${fmtDate(data.dueDate)}` : '',
    `Status: ${data.status.replace(/_/g, ' ')}`,
  ]) {
    sideY = writeText(doc, text, 380, sideY, { ...side, size: 10 });
  }

  y = Math.max(y, sideY, 90) + 10;
  doc.moveTo(LEFT, y).lineTo(RIGHT, y).stroke('#CBD5E1');
  y += 12;

  // Customer
  if (gst) writeText(doc, `Supply type: ${data.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}`, 350, y, { width: RIGHT - 350, align: 'right' });
  y = writeText(doc, 'BILL TO', LEFT, y, { width: 300, bold: true });
  y = writeText(doc, customer.name, LEFT, y, { width: 300, size: 11, bold: true });
  for (const text of [customer.address, customer.phone && `Phone: ${customer.phone}`, gst && customer.gstin ? `GSTIN: ${customer.gstin}` : '']) {
    y = writeText(doc, text, LEFT, y, { width: 300 });
  }
  y += 14;

  // Lines. The heading repeats on every page.
  const heading = () => {
    doc.rect(LEFT, y, RIGHT - LEFT, 22).fill('#F1F5F9').fillColor(INK);
    for (const c of columns) writeText(doc, c.title, c.x, y + 5, { width: c.width, align: c.align, size: 8.5, bold: true });
    y += 28;
  };
  const newPage = () => {
    doc.addPage();
    doc.fillColor(INK);
    y = 40;
  };
  heading();
  data.lines.forEach((line, i) => {
    const cells = [
      String(i + 1),
      `${line.name} (${line.sku})${gst && line.hsnCode ? ` [HSN ${line.hsnCode}]` : ''}`,
      `${line.quantity} ${line.unitSymbol}`,
      money(line.unitPrice),
      money(line.discountAmount),
      ...(gst ? [`${line.taxRatePercent}% (${money(line.cgstAmount + line.sgstAmount + line.igstAmount)})`] : []),
      money(line.lineTotal),
    ];
    const height = Math.max(...columns.map((c, n) => textHeight(doc, cells[n]!, { width: c.width, size: 8.5 })));
    if (y + height + 10 > PAGE_END) {
      newPage();
      heading();
    }
    columns.forEach((c, n) => writeText(doc, cells[n]!, c.x, y, { width: c.width, align: c.align, size: 8.5 }));
    y += height + 4;
    doc.moveTo(LEFT, y).lineTo(RIGHT, y).stroke('#E2E8F0');
    y += 6;
  });

  // Totals stay together on one page.
  const balance = data.status === 'CANCELLED' ? 0 : Math.max(0, Math.round((data.grandTotal - data.paidAmount - data.creditedAmount) * 100) / 100);
  const totals: Array<[label: string, amount: number, bold?: boolean]> = [
    [gst ? 'Taxable amount' : 'Subtotal', data.subtotal],
    ...(!gst ? [] : data.isInterState ? ([['IGST', data.igstTotal]] as Array<[string, number]>) : ([['CGST', data.cgstTotal], ['SGST', data.sgstTotal]] as Array<[string, number]>)),
    ...(data.roundOff !== 0 ? ([['Round off', data.roundOff]] as Array<[string, number]>) : []),
    ['Grand total', data.grandTotal, true],
    ['Paid', data.paidAmount],
    ...(data.creditedAmount > 0 ? ([['Credited', data.creditedAmount]] as Array<[string, number]>) : []),
    ['Balance due', balance, true],
  ];
  y += 6;
  if (y + totals.length * 17 > PAGE_END) newPage();
  if (data.discountTotal > 0) writeText(doc, `Includes ${rupees(data.discountTotal)} discount`, LEFT, y, { width: 280 });
  for (const [label, amount, bold] of totals) {
    const style = { bold, size: bold ? 10.5 : 9, align: 'right' } as const;
    writeText(doc, label, 320, y, { ...style, width: 110 });
    writeText(doc, rupees(amount), 435, y, { ...style, width: RIGHT - 441 });
    y += 17;
  }

  if (data.notes) {
    y += 10;
    if (y + textHeight(doc, data.notes, { width: 515, size: 8.5 }) + 14 > PAGE_END) newPage();
    y = writeText(doc, 'Notes', LEFT, y, { width: 515, size: 8.5, bold: true });
    writeText(doc, data.notes, LEFT, y, { width: 515, size: 8.5 });
  }

  // Footer and page number on every page. No margin, or writing this low would add a page.
  const pages = doc.bufferedPageRange().count;
  for (let page = 0; page < pages; page += 1) {
    doc.switchToPage(page);
    doc.page.margins.bottom = 0;
    doc.fillColor('#475569');
    writeText(doc, business.invoiceFooter, LEFT, 768, { width: 515, size: 8.5, align: 'center' });
    if (pages > 1) writeText(doc, `${data.invoiceNumber}, page ${page + 1} of ${pages}`, LEFT, 808, { width: 515, size: 7.5, align: 'center' });
  }

  doc.end();
}
