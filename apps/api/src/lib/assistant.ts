import { PERMISSIONS, type AssistantReply, type PermissionKey } from '@erp/shared';
import { getCustomerBalances, getSupplierBalances, type PartyBalanceSummary } from './ledger.js';
import { round2 } from './money.js';
import { prisma } from './prisma.js';
import { getStockStatus } from './stock.js';

// Built-in assistant: matches common questions by keyword and answers from the
// database. No AI service is involved, and it only ever reads.

interface Intent {
  /** Every pattern must match the question. */
  patterns: RegExp[];
  permission?: PermissionKey;
  answer: (question: string) => Promise<AssistantReply> | AssistantReply;
}

const LIMIT = 8;
const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function howTo(patterns: RegExp[], permission: PermissionKey, answer: string, href: string, label: string): Intent {
  return {
    patterns: [/\b(how|where|steps?|can i|want to)\b/, ...patterns],
    permission,
    answer: () => ({ answer, link: { href, label } }),
  };
}

const HOW_TO: Intent[] = [
  howTo([/credit ?note|return/], PERMISSIONS.SALES_CREDIT_NOTE, 'Open Sales & Invoices, press View on the finalized invoice, then Issue Credit Note.', '/sales', 'Open Sales'),
  howTo([/purchase|goods|\bpo\b/], PERMISSIONS.PURCHASES_VIEW, 'Open Purchases and press + New Purchase Order. After Mark Ordered, use Receive Goods to add the stock.', '/purchases', 'Open Purchases'),
  howTo([/invoice|\bbill\b|\bsale\b/], PERMISSIONS.SALES_MANAGE, 'Open Sales & Invoices and press + New Invoice. Add the lines, Save Draft, then Finalize Invoice. Stock is deducted when you finalize.', '/sales', 'Open Sales'),
  howTo([/payment|\breceipt\b|money/], PERMISSIONS.PAYMENTS_MANAGE, 'Open Payments and press + Customer Receipt for money received, or + Supplier Payment for money you paid.', '/payments', 'Open Payments'),
  howTo([/expense/], PERMISSIONS.EXPENSES_MANAGE, 'Open Expenses and press + New Expense. It counts in totals once it is posted.', '/expenses', 'Open Expenses'),
  howTo([/stock|inventory/], PERMISSIONS.INVENTORY_ADJUST, 'Open Inventory and press + Adjust Stock. Choose the product and enter the quantity and reason.', '/inventory', 'Open Inventory'),
  howTo([/customer/], PERMISSIONS.CUSTOMERS_MANAGE, 'Open Customers and press + New Customer.', '/customers', 'Open Customers'),
  howTo([/supplier/], PERMISSIONS.SUPPLIERS_MANAGE, 'Open Suppliers and press + New Supplier.', '/suppliers', 'Open Suppliers'),
  howTo([/product|item/], PERMISSIONS.PRODUCTS_MANAGE, 'Open Products and press + New Product.', '/products', 'Open Products'),
  howTo([/report|export|csv/], PERMISSIONS.REPORTS_VIEW, 'Open Reports, choose a report and press Run Report. Export to CSV is there if your role allows it.', '/reports', 'Open Reports'),
  howTo([/user|password|\brole/], PERMISSIONS.USERS_MANAGE, 'Open Users & Roles. Use + New User to add someone, or Reset Password next to an existing user.', '/users', 'Open Users & Roles'),
];

/** Start and end of the period named in the question, as UTC dates. Defaults to this month. */
function period(question: string): { from: Date; to: Date; label: string } {
  // en-CA formats as YYYY-MM-DD in the server's local date.
  const today = new Date(new Date().toLocaleDateString('en-CA'));
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  if (/\btoday/.test(question)) return { from: today, to: today, label: 'today' };
  if (/\byesterday/.test(question)) {
    const d = new Date(today.getTime() - 86_400_000);
    return { from: d, to: d, label: 'yesterday' };
  }
  if (/last month/.test(question)) {
    return { from: new Date(Date.UTC(y, m - 1, 1)), to: new Date(Date.UTC(y, m, 0)), label: 'last month' };
  }
  if (/\byear/.test(question)) {
    return { from: new Date(Date.UTC(y, 0, 1)), to: today, label: 'this year' };
  }
  return { from: new Date(Date.UTC(y, m, 1)), to: today, label: 'this month' };
}

function balanceReply(rows: PartyBalanceSummary[], heading: string, none: string, href: string): AssistantReply {
  const owing = rows.filter((r) => r.outstandingBalance > 0).sort((a, b) => b.outstandingBalance - a.outstandingBalance);
  if (owing.length === 0) return { answer: none };
  const total = round2(owing.reduce((sum, r) => sum + r.outstandingBalance, 0));
  return {
    answer: `${heading} ${rupees(total)} in total (${owing.length}).`,
    items: owing.slice(0, LIMIT).map((r) => ({ label: r.name, value: rupees(r.outstandingBalance) })),
    link: { href, label: 'See all' },
  };
}

/** Finds the one party whose name is mentioned in the question. */
function mentioned<T extends { name: string }>(question: string, rows: T[]): T | undefined {
  return rows.find((r) => question.includes(r.name.toLowerCase()));
}

async function productStock(question: string): Promise<AssistantReply | null> {
  const products = await prisma.product.findMany({
    where: { isArchived: false },
    select: { name: true, sku: true, currentStock: true, unit: { select: { symbol: true } } },
  });
  const matches = products.filter(
    (p) => question.includes(p.name.toLowerCase()) || question.includes(p.sku.toLowerCase())
  );
  if (matches.length === 0) return null;
  return {
    answer: 'Current stock:',
    items: matches.slice(0, LIMIT).map((p) => ({
      label: `${p.name} (${p.sku})`,
      value: `${Number(p.currentStock)} ${p.unit.symbol}`,
    })),
    link: { href: '/inventory', label: 'Open Inventory' },
  };
}

const DATA: Intent[] = [
  {
    patterns: [/low|out of stock|reorder|running out|shortage/],
    permission: PERMISSIONS.PRODUCTS_VIEW,
    answer: async () => {
      const products = await prisma.product.findMany({
        where: { isArchived: false, isActive: true },
        select: { name: true, currentStock: true, reorderLevel: true, unit: { select: { symbol: true } } },
        orderBy: [{ currentStock: 'asc' }, { name: 'asc' }],
      });
      const low = products.filter((p) => getStockStatus(Number(p.currentStock), Number(p.reorderLevel)) !== 'IN_STOCK');
      if (low.length === 0) return { answer: 'No products are low or out of stock.' };
      return {
        answer: `${low.length} product(s) are low or out of stock.`,
        items: low.slice(0, LIMIT).map((p) => ({ label: p.name, value: `${Number(p.currentStock)} ${p.unit.symbol}` })),
        link: { href: '/inventory', label: 'Open Inventory' },
      };
    },
  },
  {
    patterns: [/overdue|past due|late/],
    permission: PERMISSIONS.SALES_VIEW,
    answer: async () => {
      const invoices = await prisma.salesInvoice.findMany({
        where: {
          status: { in: ['ISSUED', 'PARTIALLY_PAID'] },
          dueDate: { lt: new Date(new Date().toISOString().slice(0, 10)) },
        },
        orderBy: { dueDate: 'asc' },
        include: { customer: { select: { name: true } } },
      });
      if (invoices.length === 0) return { answer: 'No invoices are overdue.' };
      return {
        answer: `${invoices.length} invoice(s) are overdue.`,
        items: invoices.slice(0, LIMIT).map((i) => ({
          label: `${i.invoiceNumber} · ${i.customer.name}`,
          value: `due ${i.dueDate!.toISOString().slice(0, 10)}`,
        })),
        link: { href: '/sales', label: 'Open Sales' },
      };
    },
  },
  {
    patterns: [/supplier|payable|\b(do )?(i|we) owe\b|to pay/],
    permission: PERMISSIONS.SUPPLIERS_VIEW,
    answer: async (q) => {
      const rows = await getSupplierBalances();
      const one = mentioned(q, rows);
      if (one) return { answer: `You owe ${one.name} ${rupees(one.outstandingBalance)}.`, link: { href: '/suppliers', label: 'Open Suppliers' } };
      return balanceReply(rows, 'You owe suppliers', 'You do not owe any supplier.', '/suppliers');
    },
  },
  {
    patterns: [/owes?\b|receivable|dues?\b|outstanding|pending|balance|customer/],
    permission: PERMISSIONS.CUSTOMERS_VIEW,
    answer: async (q) => {
      const rows = await getCustomerBalances();
      const one = mentioned(q, rows);
      if (one) return { answer: `${one.name} owes ${rupees(one.outstandingBalance)}.`, link: { href: '/customers', label: 'Open Customers' } };
      return balanceReply(rows, 'Customers owe you', 'No customer owes you money.', '/customers');
    },
  },
  {
    patterns: [/\b(sales?|sold|revenue|turnover)\b/],
    permission: PERMISSIONS.SALES_VIEW,
    answer: async (q) => {
      const { from, to, label } = period(q);
      const agg = await prisma.salesInvoice.aggregate({
        where: { status: { in: ['ISSUED', 'PARTIALLY_PAID', 'PAID'] }, invoiceDate: { gte: from, lte: to } },
        _sum: { grandTotal: true },
        _count: { id: true },
      });
      return {
        answer: `Sales ${label}: ${rupees(Number(agg._sum.grandTotal ?? 0))} from ${agg._count.id} invoice(s).`,
        link: { href: '/sales', label: 'Open Sales' },
      };
    },
  },
  {
    patterns: [/purchase|bought/],
    permission: PERMISSIONS.PURCHASES_VIEW,
    answer: async (q) => {
      const { from, to, label } = period(q);
      const agg = await prisma.goodsReceipt.aggregate({
        where: { status: 'CONFIRMED', receiptDate: { gte: from, lte: to } },
        _sum: { grandTotal: true },
        _count: { id: true },
      });
      return {
        answer: `Purchases ${label}: ${rupees(Number(agg._sum.grandTotal ?? 0))} from ${agg._count.id} goods receipt(s).`,
        link: { href: '/purchases', label: 'Open Purchases' },
      };
    },
  },
  {
    patterns: [/expense|spent|spend/],
    permission: PERMISSIONS.EXPENSES_VIEW,
    answer: async (q) => {
      const { from, to, label } = period(q);
      const agg = await prisma.expense.aggregate({
        where: { status: 'POSTED', expenseDate: { gte: from, lte: to } },
        _sum: { amount: true },
        _count: { id: true },
      });
      return {
        answer: `Expenses ${label}: ${rupees(Number(agg._sum.amount ?? 0))} across ${agg._count.id} entries.`,
        link: { href: '/expenses', label: 'Open Expenses' },
      };
    },
  },
];

const SUGGESTIONS: Array<{ text: string; permission: PermissionKey }> = [
  { text: 'What is low in stock?', permission: PERMISSIONS.PRODUCTS_VIEW },
  { text: 'Who owes me money?', permission: PERMISSIONS.CUSTOMERS_VIEW },
  { text: 'Sales this month', permission: PERMISSIONS.SALES_VIEW },
  { text: 'Any overdue invoices?', permission: PERMISSIONS.SALES_VIEW },
  { text: 'How do I create an invoice?', permission: PERMISSIONS.SALES_MANAGE },
];

const denied: AssistantReply = { answer: 'Your role does not have access to that information.' };

export async function answerQuestion(input: string, permissions: Set<PermissionKey>): Promise<AssistantReply> {
  const question = input.toLowerCase().replace(/\s+/g, ' ').trim();
  const allowed = (p?: PermissionKey) => !p || permissions.has(p);
  const find = (intents: Intent[]) => intents.find((i) => i.patterns.every((re) => re.test(question)));

  // "how much" and "how many" ask for data, not instructions.
  const guide = /how (much|many)/.test(question) ? undefined : find(HOW_TO);
  if (guide) return allowed(guide.permission) ? guide.answer(question) : denied;

  if (/stock|how many|quantity|available/.test(question) && allowed(PERMISSIONS.PRODUCTS_VIEW)) {
    const stock = await productStock(question);
    if (stock) return stock;
  }

  const data = find(DATA);
  if (data) return allowed(data.permission) ? data.answer(question) : denied;

  return {
    answer: 'I can answer questions about stock, dues, sales, purchases, expenses and how to use the app. Try one of these:',
    suggestions: SUGGESTIONS.filter((s) => allowed(s.permission)).map((s) => s.text),
  };
}
