export function formatEnum(val: string | null | undefined): string {
  if (!val) return '—';
  return val
    .toLowerCase()
    .split('_')
    .map((w) => (w === 'saas' ? 'SaaS' : w === 'oem' ? 'OEM' : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function toInputDate(iso: string | null | undefined): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

export function formatMoney(amount: string | number | null | undefined, currency?: string | null): string {
  if (amount === null || amount === undefined || amount === '') return '—';
  const n = Number(amount);
  if (!Number.isFinite(n)) return '—';
  const cur = currency || 'USD';
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, maximumFractionDigits: 2 }).format(n);
  } catch {
    return `${cur} ${n.toLocaleString()}`;
  }
}

export type BadgeTone = 'neutral' | 'blue' | 'green' | 'amber' | 'red' | 'purple';

export function statusTone(status: string): BadgeTone {
  switch (status) {
    case 'ACTIVE':
    case 'LIVE':
    case 'DONE':
    case 'COMPLETED':
    case 'CONFIRMED_CLIENT':
    case 'RECEIVED':
    case 'VERIFIED':
    case 'VALIDATED':
    case 'ANSWERED':
    case 'APPROVED':
    case 'IN_EXECUTION':
    case 'HIGH':
    case 'CONNECTED':
    case 'PASS':
      return 'green';
    case 'DISCOVERY':
    case 'IN_PROGRESS':
    case 'READY':
    case 'LAUNCHING':
    case 'IN_REVIEW':
    case 'PUBLIC_RESEARCH':
    case 'CONNECTED_ACCOUNT':
    case 'PROPOSED':
    case 'RECOMMENDED':
      return 'blue';
    case 'PROSPECT':
    case 'PLANNING':
    case 'WAITING_CLIENT':
    case 'ON_HOLD':
    case 'PAUSED':
    case 'IMPROVING':
    case 'TEAM_ASSUMPTION':
    case 'REQUESTED':
    case 'AT_RISK':
    case 'CHANGES_REQUESTED':
    case 'MINIMUM_VIABLE':
    case 'MEDIUM':
    case 'DEGRADED':
    case 'PARTIAL':
      return 'amber';
    case 'BLOCKED':
    case 'URGENT':
    case 'MISSING':
    case 'INACCESSIBLE':
    case 'CRITICAL':
    case 'REJECTED':
    case 'FAILED':
    case 'DISPROVEN':
    case 'UNVERIFIED':
    case 'AUTH_REQUIRED':
    case 'ERROR':
    case 'GAP':
      return 'red';
    case 'CRYPTO_BLOCKCHAIN':
    case 'OPEN_QUESTION':
    case 'OPEN':
    case 'UNVERIFIABLE':
    case 'GROWTH':
      return 'purple';
    default:
      return 'neutral';
  }
}

export const CLASSIFICATION_META: Record<
  'CONFIRMED_CLIENT' | 'PUBLIC_RESEARCH' | 'TEAM_ASSUMPTION' | 'OPEN_QUESTION',
  { label: string; short: string; tone: BadgeTone; hint: string }
> = {
  CONFIRMED_CLIENT: {
    label: 'Confirmed Client Data',
    short: 'Confirmed Client',
    tone: 'green',
    hint: 'Directly provided or signed off by the client or authorized account.',
  },
  PUBLIC_RESEARCH: {
    label: 'Public Research',
    short: 'Public Research',
    tone: 'blue',
    hint: 'Observed from publicly accessible websites, listings, reviews or docs.',
  },
  TEAM_ASSUMPTION: {
    label: 'Team Assumption',
    short: 'Team Assumption',
    tone: 'amber',
    hint: 'Internal hypothesis or working assumption that still requires validation.',
  },
  OPEN_QUESTION: {
    label: 'Open Question',
    short: 'Open Question',
    tone: 'purple',
    hint: 'Unresolved question awaiting client answer or research verification.',
  },
};
