import { BadRequestException } from '@nestjs/common';
import { EvidenceClassification } from '@prisma/client';
import { IntakeField, IntakeSection } from './sectors';

export interface IntakeFieldMeta {
  classification: EvidenceClassification;
  sourceLabel?: string;
  sourceUrl?: string;
  checkedAt?: string;
}

export type IntakeMetaMap = Record<string, IntakeFieldMeta>;

export type IntakeValue = string | number | boolean | string[];
export type IntakeAnswers = Record<string, Record<string, IntakeValue>>;

export interface MissingField {
  sectionKey: string;
  sectionTitle: string;
  fieldKey: string;
  label: string;
}

export interface IntakeProgress {
  completion: number; // 0-100, based on required fields
  requiredTotal: number;
  requiredFilled: number;
  answeredTotal: number;
  missing: MissingField[];
}

const MAX_TEXT = 500;
const MAX_TEXTAREA = 10_000;
const MAX_LIST_ITEMS = 50;
const MAX_LIST_ITEM = 500;

/**
 * Validates and normalises a single field value. Returns undefined for "empty" (the key is dropped).
 * Throws a descriptive error string on invalid input.
 */
export function cleanFieldValue(field: IntakeField, raw: unknown): IntakeValue | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;

  switch (field.type) {
    case 'text':
    case 'textarea': {
      if (typeof raw !== 'string') throw `${field.label} must be text`;
      const v = raw.trim();
      const max = field.type === 'text' ? MAX_TEXT : MAX_TEXTAREA;
      if (v.length > max) throw `${field.label} must be at most ${max} characters`;
      return v || undefined;
    }
    case 'url': {
      if (typeof raw !== 'string') throw `${field.label} must be a URL`;
      const v = raw.trim();
      if (!v) return undefined;
      try {
        const u = new URL(v);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error();
      } catch {
        throw `${field.label} must be a valid http(s) URL`;
      }
      return v.slice(0, 2000);
    }
    case 'number': {
      const n = typeof raw === 'string' ? Number(raw.trim()) : raw;
      if (typeof n !== 'number' || !Number.isFinite(n)) throw `${field.label} must be a number`;
      return n;
    }
    case 'boolean': {
      if (typeof raw !== 'boolean') throw `${field.label} must be true or false`;
      return raw;
    }
    case 'date': {
      if (typeof raw !== 'string' || Number.isNaN(new Date(raw).getTime())) throw `${field.label} must be a date`;
      return raw.slice(0, 10);
    }
    case 'select': {
      if (typeof raw !== 'string' || !field.options?.includes(raw)) throw `${field.label} has an invalid option`;
      return raw;
    }
    case 'multiselect': {
      if (!Array.isArray(raw)) throw `${field.label} must be a list of options`;
      const values = [...new Set(raw.map(String))];
      const invalid = values.filter((v) => !field.options?.includes(v));
      if (invalid.length) throw `${field.label} has invalid options: ${invalid.join(', ')}`;
      return values.length ? values : undefined;
    }
    case 'list': {
      if (!Array.isArray(raw)) throw `${field.label} must be a list`;
      const values = raw
        .map((v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : ''))
        .filter(Boolean);
      if (values.length > MAX_LIST_ITEMS) throw `${field.label} can have at most ${MAX_LIST_ITEMS} items`;
      if (values.some((v) => v.length > MAX_LIST_ITEM)) throw `${field.label} items must be at most ${MAX_LIST_ITEM} characters`;
      return values.length ? values : undefined;
    }
  }
}

/** Validates intake answers against the schema. Unknown sections/fields are dropped. Partial answers are allowed. */
export function validateIntake(sections: IntakeSection[], input: unknown): IntakeAnswers {
  if (input !== undefined && input !== null && (typeof input !== 'object' || Array.isArray(input))) {
    throw new BadRequestException('Intake must be an object of sections');
  }
  const source = (input ?? {}) as Record<string, unknown>;
  const errors: string[] = [];
  const out: IntakeAnswers = {};

  for (const section of sections) {
    const rawSection = source[section.key];
    if (rawSection === undefined || rawSection === null) continue;
    if (typeof rawSection !== 'object' || Array.isArray(rawSection)) {
      errors.push(`Section "${section.title}" must be an object`);
      continue;
    }
    const answers: Record<string, IntakeValue> = {};
    for (const field of section.fields) {
      try {
        const v = cleanFieldValue(field, (rawSection as Record<string, unknown>)[field.key]);
        if (v !== undefined) answers[field.key] = v;
      } catch (e) {
        errors.push(String(e));
      }
    }
    if (Object.keys(answers).length) out[section.key] = answers;
  }

  if (errors.length) throw new BadRequestException({ message: 'Intake validation failed', errors });
  return out;
}

/** Validates a flat attributes object (used for sector-specific offering attributes). */
export function validateAttributes(fields: IntakeField[], input: unknown): Record<string, IntakeValue> {
  if (input === undefined || input === null) return {};
  if (typeof input !== 'object' || Array.isArray(input)) throw new BadRequestException('attributes must be an object');
  const errors: string[] = [];
  const out: Record<string, IntakeValue> = {};
  for (const field of fields) {
    try {
      const v = cleanFieldValue(field, (input as Record<string, unknown>)[field.key]);
      if (v !== undefined) out[field.key] = v;
    } catch (e) {
      errors.push(String(e));
    }
  }
  if (errors.length) throw new BadRequestException({ message: 'Attribute validation failed', errors });
  return out;
}

function isFilled(v: unknown): boolean {
  if (v === undefined || v === null) return false;
  if (typeof v === 'string') return v.trim().length > 0;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'number') return Number.isFinite(v);
  return typeof v === 'boolean';
}

export function intakeProgress(sections: IntakeSection[], answers: unknown): IntakeProgress {
  const data = (answers && typeof answers === 'object' ? answers : {}) as Record<string, Record<string, unknown>>;
  const missing: MissingField[] = [];
  let requiredTotal = 0;
  let requiredFilled = 0;
  let answeredTotal = 0;

  for (const section of sections) {
    const s = data[section.key] ?? {};
    for (const field of section.fields) {
      const filled = isFilled(s[field.key]);
      if (filled) answeredTotal++;
      if (!field.required) continue;
      requiredTotal++;
      if (filled) requiredFilled++;
      else missing.push({ sectionKey: section.key, sectionTitle: section.title, fieldKey: field.key, label: field.label });
    }
  }

  return {
    completion: requiredTotal === 0 ? 100 : Math.round((requiredFilled / requiredTotal) * 100),
    requiredTotal,
    requiredFilled,
    answeredTotal,
    missing,
  };
}

const VALID_CLASSIFICATIONS = new Set<string>(Object.values(EvidenceClassification));

/** Validates per-field epistemic tags (Confirmed Client, Public Research, Team Assumption, Open Question). */
export function validateIntakeMeta(sections: IntakeSection[], input: unknown): IntakeMetaMap {
  if (input === undefined || input === null) return {};
  if (typeof input !== 'object' || Array.isArray(input)) {
    throw new BadRequestException('intakeMeta must be an object keyed by section.field');
  }

  const allowedKeys = new Set<string>();
  for (const s of sections) {
    for (const f of s.fields) allowedKeys.add(`${s.key}.${f.key}`);
  }

  const out: IntakeMetaMap = {};
  const errors: string[] = [];

  for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
    if (!allowedKeys.has(key)) continue;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      errors.push(`Metadata for "${key}" must be an object`);
      continue;
    }
    const obj = raw as Record<string, unknown>;
    if (typeof obj.classification !== 'string' || !VALID_CLASSIFICATIONS.has(obj.classification)) {
      errors.push(`Metadata classification for "${key}" is invalid`);
      continue;
    }
    const entry: IntakeFieldMeta = {
      classification: obj.classification as EvidenceClassification,
    };
    if (typeof obj.sourceLabel === 'string' && obj.sourceLabel.trim()) {
      entry.sourceLabel = obj.sourceLabel.trim().slice(0, 300);
    }
    if (typeof obj.sourceUrl === 'string' && obj.sourceUrl.trim()) {
      const uStr = obj.sourceUrl.trim();
      try {
        const u = new URL(uStr);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error();
        entry.sourceUrl = uStr.slice(0, 1000);
      } catch {
        errors.push(`Metadata sourceUrl for "${key}" must be a valid http(s) URL`);
        continue;
      }
    }
    if (typeof obj.checkedAt === 'string' && obj.checkedAt.trim()) {
      if (Number.isNaN(new Date(obj.checkedAt).getTime())) {
        errors.push(`Metadata checkedAt for "${key}" must be a valid date`);
        continue;
      }
      entry.checkedAt = obj.checkedAt.trim().slice(0, 10);
    }
    out[key] = entry;
  }

  if (errors.length) throw new BadRequestException({ message: 'Intake metadata validation failed', errors });
  return out;
}
