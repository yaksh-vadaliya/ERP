import { z } from 'zod';
import { money } from './fields.js';
import { partialForUpdate } from './partial.js';

export const INDIAN_STATES = [
  { code: '01', name: 'Jammu & Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '26', name: 'Dadra & Nagar Haveli and Daman & Diu' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman & Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
  { code: '38', name: 'Ladakh' },
] as const;

const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

const optionalGstin = z
  .string()
  .trim()
  .toUpperCase()
  .refine((val) => val === '' || gstinRegex.test(val), 'Enter a valid 15-character GSTIN (e.g. 27ABCDE1234F1Z5)')
  .default('');

const optionalStateCode = z
  .string()
  .trim()
  .refine((val) => val === '' || /^[0-9]{2}$/.test(val), 'State code must be 2 digits')
  .default('');

const safeLogoUrl = z
  .string()
  .trim()
  .max(350_000, 'Logo image is too large (max 250 KB)')
  .refine(
    (val) =>
      val === '' ||
      /^https?:\/\/.+/i.test(val) ||
      /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(val),
    'Logo must be an http(s) URL or a PNG/JPEG/WebP image'
  )
  .default('');

const GSTIN_NEEDED = { path: ['gstin'], message: 'Enter your GSTIN, or choose that you are not registered for GST' };
const GSTIN_STATE = { path: ['gstin'], message: 'The first 2 digits of a GSTIN are its state code, which does not match the state you chose' };

/** What a new business owner fills in the first time they sign in. */
export const setupBusinessSchema = z
  .object({
    businessName: z.string().trim().min(2, 'Enter your business name').max(150),
    ownerName: z.string().trim().min(2, "Enter the owner's name").max(100),
    phone: z.string().trim().min(6, 'Enter a phone number').max(30),
    stateCode: z.enum(INDIAN_STATES.map((s) => s.code) as [string, ...string[]], { message: 'Choose your state' }),
    address: z.string().trim().min(5, 'Enter your address').max(500),
    gstRegistered: z.boolean({ message: 'Choose whether you are registered for GST' }),
    gstin: optionalGstin,
    email: z.string().trim().refine((v) => v === '' || z.string().email().safeParse(v).success, 'Enter a valid email address').default(''),
    logoUrl: safeLogoUrl,
    invoicePrefix: z.string().trim().min(1, 'Enter an invoice prefix').max(15).default('INV-'),
  })
  .refine((b) => !b.gstRegistered || b.gstin !== '', GSTIN_NEEDED)
  .refine((b) => !b.gstRegistered || b.gstin === '' || b.gstin.startsWith(b.stateCode), GSTIN_STATE);

export type SetupBusinessInput = z.input<typeof setupBusinessSchema>;

export const updateBusinessSettingsSchema = z.object({
  ownerName: z.string().trim().max(100).optional(),
  gstRegistered: z.boolean().optional(),
  businessName: z.string().trim().min(2, 'Business name is required').max(150),
  legalName: z.string().trim().max(150).default(''),
  gstin: optionalGstin,
  stateCode: optionalStateCode,
  address: z.string().trim().max(500).default(''),
  phone: z.string().trim().max(30).default(''),
  email: z.string().trim().refine((v) => v === '' || z.string().email().safeParse(v).success, 'Invalid email').default(''),
  logoUrl: safeLogoUrl,
  invoiceFooter: z.string().trim().max(500).default('Thank you for your business.'),
  currencyCode: z.string().trim().min(3).max(5).default('INR'),
  timezone: z.string().trim().min(2).max(60).default('Asia/Kolkata'),
  defaultReorderLevel: z.coerce.number().min(0, 'Default reorder level cannot be negative').max(1_000_000),
  enableRoundOff: z.boolean().default(false),
});

export const updateNumberSequenceSchema = z.object({
  prefix: z.string().trim().min(1, 'Prefix is required').max(15),
  nextNumber: z.coerce.number().int().min(1, 'Next number must be at least 1').max(999_999_999),
  padding: z.coerce.number().int().min(1).max(10),
});

export const taxRateSchema = z.object({
  name: z.string().trim().min(1, 'Tax rate name is required').max(60),
  ratePercent: z.coerce.number().min(0, 'Rate cannot be negative').max(100, 'Rate cannot exceed 100%'),
  isDefault: z.boolean().optional().default(false),
});

export const updateTaxRateSchema = partialForUpdate(taxRateSchema);

export const simpleMasterNameSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
});

export const unitOfMeasureSchema = z.object({
  name: z.string().trim().min(1, 'Unit name is required').max(60),
  symbol: z.string().trim().min(1, 'Unit symbol is required').max(15),
});

const partyBaseSchema = z.object({
  code: z.string().trim().toUpperCase().max(30).optional().default(''),
  name: z.string().trim().min(2, 'Name is required').max(150),
  contactPerson: z.string().trim().max(100).optional().default(''),
  phone: z.string().trim().max(30).optional().default(''),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => v === '' || z.string().email().safeParse(v).success, 'Enter a valid email address')
    .optional()
    .default(''),
  address: z.string().trim().max(500).optional().default(''),
  stateCode: optionalStateCode.optional().default(''),
  gstin: optionalGstin.optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
  openingBalance: money('Opening balance cannot be negative').optional().default(0),
});

export const createCustomerSchema = partyBaseSchema;
export const updateCustomerSchema = partialForUpdate(partyBaseSchema);

export const createSupplierSchema = partyBaseSchema;
export const updateSupplierSchema = partialForUpdate(partyBaseSchema);

export const createProductSchema = z.object({
  sku: z.string().trim().toUpperCase().min(1, 'SKU is required').max(50),
  name: z.string().trim().min(2, 'Product name is required').max(150),
  categoryId: z.string().uuid('Select a category'),
  unitId: z.string().uuid('Select a unit of measure'),
  taxRateId: z.string().uuid('Select a tax rate'),
  hsnCode: z.string().trim().max(20).optional().default(''),
  purchaseCost: money('Purchase cost cannot be negative'),
  sellingPrice: money('Selling price cannot be negative'),
  reorderLevel: z.coerce.number().min(0, 'Reorder level cannot be negative').max(999_999_999).optional(),
  isActive: z.boolean().optional().default(true),
});

export const updateProductSchema = partialForUpdate(createProductSchema);

export const archiveToggleSchema = z.object({
  isArchived: z.boolean(),
});

export type UpdateBusinessSettingsInput = z.infer<typeof updateBusinessSettingsSchema>;
export type UpdateNumberSequenceInput = z.infer<typeof updateNumberSequenceSchema>;
export type TaxRateInput = z.infer<typeof taxRateSchema>;
export type UnitOfMeasureInput = z.infer<typeof unitOfMeasureSchema>;
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;
export type UpdateSupplierInput = z.infer<typeof updateSupplierSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
