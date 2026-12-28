import { BadRequestException } from '@nestjs/common';

export function slugify(input: string): string {
  return (
    input
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'company'
  );
}

/** Converts an optional ISO date string into Date | null | undefined (undefined = "not provided"). */
export function toDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new BadRequestException(`Invalid date: ${value}`);
  return d;
}

export function assertDateRange(start?: Date | null, end?: Date | null) {
  if (start && end && end < start) throw new BadRequestException('End date must be after start date');
}

/** Returns { field: { from, to } } for keys that changed, used for the audit trail. */
export function diffChanges(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  keys?: string[],
): Record<string, { from: unknown; to: unknown }> {
  const out: Record<string, { from: unknown; to: unknown }> = {};
  const fields = keys ?? Object.keys(after);
  for (const k of fields) {
    if (!(k in after) || k === 'updatedAt' || k === 'createdAt') continue;
    const a = normalise(before[k]);
    const b = normalise(after[k]);
    if (JSON.stringify(a) !== JSON.stringify(b)) out[k] = { from: a, to: b };
  }
  return out;
}

function normalise(v: unknown): unknown {
  if (v instanceof Date) return v.toISOString();
  if (v && typeof v === 'object' && 'toFixed' in (v as object)) return String(v); // Prisma.Decimal
  return v ?? null;
}

/** Removes keys whose value is undefined so Prisma treats them as "not provided". */
export function compact<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}
