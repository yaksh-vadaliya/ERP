import PDFDocument from 'pdfkit';
import type { Response } from 'express';

export interface InvoicePdfData {
  invoiceNumber: string;
  status: string;
  invoiceDate: Date;
  dueDate: Date | null;
  isInterState: boolean;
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

const fmtMoney = (n: number) => `INR ${n.toFixed(2)}`;
const fmtDate = (d: Date) => d.toISOString().slice(0, 10);

export function streamInvoicePdf(res: Response, data: InvoicePdfData): void {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${data.invoiceNumber}.pdf"`);
  doc.pipe(res);

  // Header
  let headerTop = 40;
  if (data.business.logoUrl.startsWith('data:image/png;base64,') || data.business.logoUrl.startsWith('data:image/jpeg;base64,')) {
    try {
      const base64 = data.business.logoUrl.split(',')[1];
      const buf = Buffer.from(base64, 'base64');
      doc.image(buf, 40, headerTop, { fit: [64, 48] });
    } catch {
      // Ignore invalid logo buffer cleanly
    }
  }

  doc.fontSize(16).font('Helvetica-Bold').text(data.business.businessName, 115, headerTop);
  doc.fontSize(9).font('Helvetica');
  if (data.business.legalName) doc.text(data.business.legalName, 115);
  if (data.business.address) doc.text(data.business.address, 115, undefined, { width: 260 });
  if (data.business.gstin) doc.text(`GSTIN: ${data.business.gstin}${data.business.stateCode ? ` (State ${data.business.stateCode})` : ''}`, 115);
  if (data.business.phone || data.business.email) {
    doc.text([data.business.phone, data.business.email].filter(Boolean).join(' | '), 115);
  }

  // Invoice Title Box (Right)
  doc.fontSize(18).font('Helvetica-Bold').text('TAX INVOICE', 380, 40, { align: 'right' });
  doc.fontSize(10).font('Helvetica');
  doc.text(`Invoice #: ${data.invoiceNumber}`, 380, 66, { align: 'right' });
  doc.text(`Date: ${fmtDate(data.invoiceDate)}`, { align: 'right' });
  if (data.dueDate) doc.text(`Due Date: ${fmtDate(data.dueDate)}`, { align: 'right' });
  doc.text(`Status: ${data.status}`, { align: 'right' });

  doc.moveTo(40, 128).lineTo(555, 128).stroke('#CBD5E1');

  // Bill To
  doc.fontSize(9).font('Helvetica-Bold').text('BILL TO:', 40, 140);
  doc.font('Helvetica').fontSize(10).text(data.customer.name, 40, 154);
  doc.fontSize(9);
  if (data.customer.address) doc.text(data.customer.address, 40, undefined, { width: 280 });
  if (data.customer.phone) doc.text(`Phone: ${data.customer.phone}`);
  if (data.customer.gstin) doc.text(`GSTIN: ${data.customer.gstin}`);
  doc.text(
    `Supply Type: ${data.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}`,
    350,
    154,
    { align: 'right' }
  );

  // Table Header
  let y = Math.max(doc.y + 18, 220);
  doc.rect(40, y, 515, 22).fill('#F1F5F9');
  doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8.5);
  doc.text('#', 46, y + 7, { width: 18 });
  doc.text('Item / HSN', 66, y + 7, { width: 165 });
  doc.text('Qty', 235, y + 7, { width: 45, align: 'right' });
  doc.text('Rate', 284, y + 7, { width: 58, align: 'right' });
  doc.text('Disc', 346, y + 7, { width: 45, align: 'right' });
  doc.text('GST', 395, y + 7, { width: 68, align: 'right' });
  doc.text('Total', 468, y + 7, { width: 80, align: 'right' });

  y += 28;
  doc.font('Helvetica').fontSize(8.5);

  data.lines.forEach((line, idx) => {
    if (y > 700) {
      doc.addPage();
      y = 50;
    }
    const taxSum = line.cgstAmount + line.sgstAmount + line.igstAmount;
    doc.text(String(idx + 1), 46, y, { width: 18 });
    doc.text(`${line.name} (${line.sku})${line.hsnCode ? ` [HSN ${line.hsnCode}]` : ''}`, 66, y, { width: 165 });
    doc.text(`${line.quantity} ${line.unitSymbol}`, 235, y, { width: 45, align: 'right' });
    doc.text(line.unitPrice.toFixed(2), 284, y, { width: 58, align: 'right' });
    doc.text(line.discountAmount.toFixed(2), 346, y, { width: 45, align: 'right' });
    doc.text(`${line.taxRatePercent}% (${taxSum.toFixed(2)})`, 395, y, { width: 68, align: 'right' });
    doc.text(line.lineTotal.toFixed(2), 468, y, { width: 80, align: 'right' });
    y += 22;
    doc.moveTo(40, y - 4).lineTo(555, y - 4).stroke('#E2E8F0');
  });

  // Totals
  y += 12;
  const summaryRows: Array<[string, string, boolean?]> = [
    ['Subtotal (Taxable):', fmtMoney(data.subtotal)],
    ...(data.discountTotal > 0 ? [['Discount:', fmtMoney(data.discountTotal)] as [string, string]] : []),
    ...(data.isInterState
      ? [['IGST:', fmtMoney(data.igstTotal)] as [string, string]]
      : [
          ['CGST:', fmtMoney(data.cgstTotal)] as [string, string],
          ['SGST:', fmtMoney(data.sgstTotal)] as [string, string],
        ]),
    ...(data.roundOff !== 0 ? [['Round Off:', fmtMoney(data.roundOff)] as [string, string]] : []),
    ['Grand Total:', fmtMoney(data.grandTotal), true],
    ['Paid:', fmtMoney(data.paidAmount)],
    ...(data.creditedAmount > 0 ? [['Credited:', fmtMoney(data.creditedAmount)] as [string, string]] : []),
    ['Balance Due:', fmtMoney(Math.max(0, data.grandTotal - data.paidAmount - data.creditedAmount)), true],
  ];

  for (const [label, val, bold] of summaryRows) {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 10 : 9);
    doc.text(label, 350, y, { width: 110, align: 'right' });
    doc.text(val, 465, y, { width: 85, align: 'right' });
    y += 16;
  }

  if (data.notes) {
    y += 10;
    doc.font('Helvetica-Bold').fontSize(8.5).text('Notes:', 40, y);
    doc.font('Helvetica').text(data.notes, 40, y + 12, { width: 320 });
  }

  if (data.business.invoiceFooter) {
    doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text(data.business.invoiceFooter, 40, 770, {
      width: 515,
      align: 'center',
    });
  }

  doc.end();
}
