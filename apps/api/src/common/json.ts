import { Prisma } from '@prisma/client';

/** Converts DTO class instances / plain values into a Prisma JSON input (undefined stays undefined). */
export function toJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined;
  if (value === null) return [] as Prisma.InputJsonValue;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

/** Trims every string in an array and removes empties / duplicates. */
export function cleanList(values: string[] | undefined): string[] | undefined {
  if (values === undefined) return undefined;
  return [...new Set(values.map((v) => v.trim()).filter(Boolean))];
}
