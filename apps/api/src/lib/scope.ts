import { Prisma } from '@prisma/client';

type Data = Record<string, unknown>;

/** The field that holds the business, for every model that belongs to one. */
const OWNER_FIELD = new Map<string, 'businessId' | 'id'>([['BusinessSettings', 'id']]);
/** Relations of each model: field name to the model it points at. */
const RELATIONS = new Map<string, Map<string, string>>();

for (const model of Prisma.dmmf.datamodel.models) {
  if (model.fields.some((f) => f.name === 'businessId')) OWNER_FIELD.set(model.name, 'businessId');
  RELATIONS.set(model.name, new Map(model.fields.filter((f) => f.kind === 'object').map((f) => [f.name, f.type])));
}

export const SCOPED_MODELS: ReadonlySet<string> = new Set(OWNER_FIELD.keys());

const isObject = (value: unknown): value is Data => typeof value === 'object' && value !== null && !Array.isArray(value) && !(value instanceof Date);

/** Marks a new record, and any records created along with it, as belonging to the business. */
function stamp(model: string, data: unknown, businessId: string): unknown {
  if (Array.isArray(data)) return data.map((d) => stamp(model, d, businessId));
  const field = OWNER_FIELD.get(model);
  return { ...stampNested(model, (data ?? {}) as Data, businessId), ...(field ? { [field]: businessId } : {}) };
}

function stampNested(model: string, data: Data, businessId: string): Data {
  const out: Data = { ...data };
  for (const [name, target] of RELATIONS.get(model) ?? []) {
    const nested = out[name];
    if (!isObject(nested)) continue;
    out[name] = Object.fromEntries(
      Object.entries(nested).map(([action, value]) => {
        if (action === 'create') return [action, stamp(target, value, businessId)];
        if (action === 'createMany') return [action, { ...(value as Data), data: stamp(target, (value as Data).data, businessId) }];
        // Anything else could reach a record that has not been checked. Query it directly instead.
        throw new Error(`Nested "${action}" on ${model}.${name} is not allowed`);
      })
    );
  }
  return out;
}

/** Limits a query to one business. */
export function scopeArgs(model: string, operation: string, args: unknown, businessId: string): unknown {
  const field = OWNER_FIELD.get(model);
  if (!field) return args;
  const input = { ...((args ?? {}) as Data) };

  if (operation === 'create' || operation === 'createMany' || operation === 'createManyAndReturn') {
    return { ...input, data: stamp(model, input.data, businessId) };
  }
  if (['findRaw', 'aggregateRaw'].includes(operation)) throw new Error(`${operation} cannot be limited to a business`);

  // Last, so nothing in the caller's filter can replace it.
  const scoped: Data = { ...input, where: { ...((input.where ?? {}) as Data), [field]: businessId } };
  if (operation === 'upsert') {
    scoped.create = stamp(model, input.create, businessId);
    scoped.update = keepOwner(model, field, input.update, businessId);
  } else if (operation.startsWith('update')) {
    scoped.data = keepOwner(model, field, input.data, businessId);
  }
  return scoped;
}

/** A change may not move a record to another business. */
function keepOwner(model: string, field: string, data: unknown, businessId: string): Data {
  const change = (data ?? {}) as Data;
  if (field in change) throw new Error(`${model}.${field} cannot be changed`);
  return stampNested(model, change, businessId);
}
