export interface UsageEntry {
  id: string;
  timestamp: string;
  duration?: number; // Session duration in seconds
  source: 'manual' | 'timer' | 'extension' | 'daily-prompt';
}

export type UsageGoalPeriod = 'weekly' | 'monthly';

export interface Tool {
  id: string;
  stackId?: string | null;
  name: string;
  category: Category;
  platform: Platform;
  price: number;
  purchaseDate: string;
  login?: string;
  password?: string;
  redemptionCode?: string;
  notes?: string;
  addedDate: string;
  lastUsed: string | null;
  timesUsed: number;
  tags?: string[];
  /** Product / tool URL (also used by extension tracking). */
  toolUrl?: string;
  license?: string;
  usageHistory?: UsageEntry[];
  currentStreak?: number;
  longestStreak?: number;
  usageGoal?: number;
  usageGoalPeriod?: UsageGoalPeriod;
  annualValue?: number; // What this tool would cost as annual subscription
}

export type SortOption = 'name' | 'price-asc' | 'price-desc' | 'date-newest' | 'date-oldest' | 'usage';

export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'name', label: 'Name (A-Z)' },
  { value: 'price-desc', label: 'Price (High to Low)' },
  { value: 'price-asc', label: 'Price (Low to High)' },
  { value: 'date-newest', label: 'Newest First' },
  { value: 'date-oldest', label: 'Oldest First' },
  { value: 'usage', label: 'Most Used' },
];

/** Free-form category name; defaults + per-user customs. */
export type Category = string;

export type Platform =
  | 'LTD'
  | 'AppSumo'
  | 'DealMirror'
  | 'DealFuel'
  | 'StackSocial'
  | 'Other';

export const DEFAULT_CATEGORIES: Category[] = [
  'Marketing',
  'Design',
  'Productivity',
  'AI',
  'Dev Tools',
  'Analytics',
  'E-commerce',
  'Web Hosting',
  'Course Builder',
  'LMS',
  'Web Meeting / Webinar',
  'File Sharing',
  'Email',
  'Video',
  'Other',
];

/** @deprecated Prefer DEFAULT_CATEGORIES; kept for existing imports. */
export const CATEGORIES = DEFAULT_CATEGORIES;

export const LICENSE_OPTIONS = [
  'Lifetime',
  'Annual',
  'Monthly',
  'Quarterly',
  'Free',
  'Open Source',
  'Custom',
] as const;

export type LicenseOption = (typeof LICENSE_OPTIONS)[number];

export const PLATFORMS: Platform[] = [
  'LTD',
  'AppSumo',
  'DealMirror',
  'DealFuel',
  'StackSocial',
  'Other',
];

export const getPlatformLabel = (platform: Platform): string => {
  return platform;
};

export function normalizeCategoryName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function categoriesEqual(a: string, b: string): boolean {
  return normalizeCategoryName(a).toLowerCase() === normalizeCategoryName(b).toLowerCase();
}

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProtocol);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeProductUrl(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (!isValidHttpUrl(withProtocol)) return undefined;
  return withProtocol;
}
