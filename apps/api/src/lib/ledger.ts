import { prisma } from './prisma.js';
import { round2 } from './money.js';

export interface PartyBalanceSummary {
  partyId: string;
  code: string;
  name: string;
  phone: string;
  openingBalance: number;
  totalBilled: number;
  totalCredited: number;
  totalPaid: number;
  outstandingBalance: number;
}

export async function getCustomerBalances(customerId?: string): Promise<PartyBalanceSummary[]> {
  const customers = await prisma.customer.findMany({
    where: customerId ? { id: customerId } : undefined,
    orderBy: { name: 'asc' },
    include: {
      salesInvoices: {
        where: { status: { in: ['ISSUED', 'PARTIALLY_PAID', 'PAID'] } },
        select: { grandTotal: true },
      },
      creditNotes: {
        select: { grandTotal: true },
      },
      receipts: {
        where: { status: 'POSTED' },
        select: { amount: true },
      },
    },
  });

  const balances = customers.map((c) => {
    const openingBalance = round2(Number(c.openingBalance));
    const totalBilled = round2(c.salesInvoices.reduce((acc, inv) => acc + Number(inv.grandTotal), 0));
    const totalCredited = round2(c.creditNotes.reduce((acc, cn) => acc + Number(cn.grandTotal), 0));
    const totalPaid = round2(c.receipts.reduce((acc, r) => acc + Number(r.amount), 0));
    const outstandingBalance = round2(openingBalance + totalBilled - totalCredited - totalPaid);
    return {
      partyId: c.id,
      code: c.code,
      name: c.name,
      phone: c.phone,
      openingBalance,
      totalBilled,
      totalCredited,
      totalPaid,
      outstandingBalance,
    };
  });

  if (customerId) return balances;
  const archived = new Set(customers.filter((p) => p.isArchived).map((p) => p.id));
  return balances.filter((b) => !archived.has(b.partyId) || b.outstandingBalance !== 0);
}

export async function getSupplierBalances(supplierId?: string): Promise<PartyBalanceSummary[]> {
  const suppliers = await prisma.supplier.findMany({
    where: supplierId ? { id: supplierId } : undefined,
    orderBy: { name: 'asc' },
    include: {
      goodsReceipts: {
        where: { status: 'CONFIRMED' },
        select: { grandTotal: true },
      },
      payments: {
        where: { status: 'POSTED' },
        select: { amount: true },
      },
    },
  });

  const balances = suppliers.map((s) => {
    const openingBalance = round2(Number(s.openingBalance));
    const totalBilled = round2(s.goodsReceipts.reduce((acc, gr) => acc + Number(gr.grandTotal), 0));
    const totalPaid = round2(s.payments.reduce((acc, p) => acc + Number(p.amount), 0));
    const outstandingBalance = round2(openingBalance + totalBilled - totalPaid);
    return {
      partyId: s.id,
      code: s.code,
      name: s.name,
      phone: s.phone,
      openingBalance,
      totalBilled,
      totalCredited: 0,
      totalPaid,
      outstandingBalance,
    };
  });

  if (supplierId) return balances;
  const archived = new Set(suppliers.filter((p) => p.isArchived).map((p) => p.id));
  return balances.filter((b) => !archived.has(b.partyId) || b.outstandingBalance !== 0);
}

/** Finished invoices dated in the period, less what credit notes have since taken off them. */
export async function getSales(from: Date, to: Date): Promise<{ count: number; credited: number; net: number }> {
  const { _sum, _count } = await prisma.salesInvoice.aggregate({
    where: { status: { in: ['ISSUED', 'PARTIALLY_PAID', 'PAID'] }, invoiceDate: { gte: from, lte: to } },
    _sum: { grandTotal: true, creditedAmount: true },
    _count: { id: true },
  });
  const credited = Number(_sum.creditedAmount ?? 0);
  return { count: _count.id, credited, net: round2(Number(_sum.grandTotal ?? 0) - credited) };
}
