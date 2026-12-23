import { z } from 'zod';

type WithoutDefault<S> =
  S extends z.ZodDefault<infer Inner> ? WithoutDefault<Inner> : S extends z.ZodOptional<infer Inner> ? WithoutDefault<Inner> : S;

type UpdateShape<Shape extends z.ZodRawShape> = {
  [K in keyof Shape]: z.ZodOptional<Extract<WithoutDefault<Shape[K]>, z.ZodType>>;
};

/**
 * Makes every field optional and drops its default, so an update only touches the fields it was sent.
 * Zod's own `.partial()` fills in defaults, which would blank out saved values.
 */
export function partialForUpdate<Shape extends z.ZodRawShape>(schema: z.ZodObject<Shape>): z.ZodObject<UpdateShape<Shape>> {
  const shape = Object.fromEntries(
    Object.entries(schema.shape).map(([key, value]) => {
      let field = value as z.ZodType;
      while (field instanceof z.ZodDefault || field instanceof z.ZodOptional) field = field.unwrap() as z.ZodType;
      return [key, field.optional()];
    })
  );
  return z.object(shape) as unknown as z.ZodObject<UpdateShape<Shape>>;
}
