'use client';

import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { IntakeField } from '@/lib/types';
import { Input, Select, Textarea } from './ui';

export function StringListInput({
  value,
  onChange,
  placeholder = 'Add item…',
  disabled = false,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState('');

  const add = () => {
    const clean = draft.trim();
    if (!clean) return;
    if (!value.includes(clean)) onChange([...value, clean]);
    setDraft('');
  };

  return (
    <div className="space-y-2">
      {!disabled && (
        <div className="flex gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
            placeholder={placeholder}
          />
          <button
            type="button"
            onClick={add}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      )}
      {value.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {value.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs text-slate-800"
            >
              <span>{item}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => onChange(value.filter((v) => v !== item))}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      ) : (
        disabled && <p className="text-xs text-slate-400">None specified</p>
      )}
    </div>
  );
}

export function IntakeFieldInput({
  field,
  value,
  onChange,
  disabled = false,
}: {
  field: IntakeField;
  value: unknown;
  onChange: (next: unknown) => void;
  disabled?: boolean;
}) {
  const labelEl = (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-medium text-slate-700">
        {field.label}
        {field.required && <span className="ml-0.5 text-rose-500">*</span>}
      </span>
      {field.required && (
        <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Required</span>
      )}
    </div>
  );

  let control: React.ReactNode;

  switch (field.type) {
    case 'textarea':
      control = (
        <Textarea
          rows={3}
          disabled={disabled}
          value={typeof value === 'string' ? value : ''}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      );
      break;

    case 'number':
      control = (
        <Input
          type="number"
          step="any"
          disabled={disabled}
          value={value === undefined || value === null ? '' : String(value)}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
        />
      );
      break;

    case 'date':
      control = (
        <Input
          type="date"
          disabled={disabled}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value || undefined)}
        />
      );
      break;

    case 'url':
      control = (
        <Input
          type="url"
          disabled={disabled}
          value={typeof value === 'string' ? value : ''}
          placeholder={field.placeholder ?? 'https://...'}
          onChange={(e) => onChange(e.target.value)}
        />
      );
      break;

    case 'boolean':
      control = (
        <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
          <input
            type="checkbox"
            disabled={disabled}
            checked={value === true}
            onChange={(e) => onChange(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
          />
          <span>{value === true ? 'Yes' : 'No'}</span>
        </label>
      );
      break;

    case 'select':
      control = (
        <Select
          disabled={disabled}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value || undefined)}
        >
          <option value="">Select…</option>
          {(field.options ?? []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </Select>
      );
      break;

    case 'multiselect': {
      const selected = Array.isArray(value) ? (value as string[]) : [];
      control = (
        <div className="flex flex-wrap gap-2">
          {(field.options ?? []).map((opt) => {
            const active = selected.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                disabled={disabled}
                onClick={() => {
                  const next = active ? selected.filter((s) => s !== opt) : [...selected, opt];
                  onChange(next.length ? next : undefined);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer disabled:cursor-default ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      );
      break;
    }

    case 'list':
      control = (
        <StringListInput
          disabled={disabled}
          value={Array.isArray(value) ? (value as string[]) : []}
          onChange={(next) => onChange(next.length ? next : undefined)}
          placeholder={field.placeholder ?? 'Type item and press Add…'}
        />
      );
      break;

    default:
      control = (
        <Input
          type="text"
          disabled={disabled}
          value={typeof value === 'string' ? value : ''}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }

  return (
    <div className="space-y-1.5">
      {labelEl}
      {control}
      {field.help && <p className="text-xs text-slate-500">{field.help}</p>}
    </div>
  );
}
