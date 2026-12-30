/**
 * Single source of truth for StackVault plans.
 *
 * Pricing, Settings > Billing, Admin code generation, the landing page and
 * every plan gate read from here so prices and limits cannot drift apart.
 * Tier ids ('starter' | 'pro' | 'agency') are unchanged: existing buyers and
 * redemption codes keep working. The 7-day trial uses Pro limits.
 */

export type PlanId = 'free' | 'starter' | 'pro' | 'agency';
export type PaidPlanId = Exclude<PlanId, 'free'>;

export interface PlanLimits {
  maxTools: number;
  maxStacks: number;
  maxTeamMembers: number;
  hasAdvancedAnalytics: boolean;
  hasTeamFeatures: boolean;
  hasBranding: boolean;
  hasPublicProfile: boolean;
  hasBattles: boolean;
  hasEmailImport: boolean;
  /** Extension account token + alerts. Downloading the extension is free. */
  hasExtensionAlerts: boolean;
}

export interface Plan {
  id: PlanId;
  name: string;
  /** One-time price in USD. Free is 0. */
  price: number;
  priceLabel: string;
  billingLabel: string;
  description: string;
  features: string[];
  buttonText: string;
  popular?: boolean;
  limits: PlanLimits;
}

export const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    priceLabel: '$0',
    billingLabel: 'forever',
    description: 'Start tracking your deals',
    features: [
      'Up to 5 tools',
      '1 stack',
      'Dashboard & tool library',
      'CSV import & export',
      'Duplicate & refund alerts',
    ],
    buttonText: 'Start Free',
    limits: {
      maxTools: 5,
      maxStacks: 1,
      maxTeamMembers: 0,
      hasAdvancedAnalytics: false,
      hasTeamFeatures: false,
      hasBranding: false,
      hasPublicProfile: false,
      hasBattles: false,
      hasEmailImport: false,
      hasExtensionAlerts: false,
    },
  },
  {
    id: 'starter',
    name: 'Starter',
    price: 49,
    priceLabel: '$49',
    billingLabel: 'one-time',
    description: 'For casual LTD collectors',
    features: [
      'Up to 25 tools',
      'Everything in Free',
      'Spending charts',
      'Duplicate detection',
      'Refund alerts',
    ],
    buttonText: 'Get Starter',
    limits: {
      maxTools: 25,
      maxStacks: 1,
      maxTeamMembers: 0,
      hasAdvancedAnalytics: false,
      hasTeamFeatures: false,
      hasBranding: false,
      hasPublicProfile: false,
      hasBattles: false,
      hasEmailImport: false,
      hasExtensionAlerts: false,
    },
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 99,
    priceLabel: '$99',
    billingLabel: 'one-time',
    description: 'For serious collectors',
    features: [
      'Unlimited tools',
      'Advanced Analytics, Insights & Network',
      'ROI Calculator & Stack Health Doctor',
      'Streaks & Achievements',
      'Extension token & alerts',
    ],
    buttonText: 'Go Pro',
    popular: true,
    limits: {
      maxTools: Infinity,
      maxStacks: 1,
      maxTeamMembers: 0,
      hasAdvancedAnalytics: true,
      hasTeamFeatures: false,
      hasBranding: false,
      hasPublicProfile: false,
      hasBattles: false,
      hasEmailImport: false,
      hasExtensionAlerts: true,
    },
  },
  {
    id: 'agency',
    name: 'Agency',
    price: 149,
    priceLabel: '$149',
    billingLabel: 'one-time',
    description: 'For agencies & power users',
    features: [
      'Everything in Pro',
      'Up to 5 stacks',
      '3 team members',
      'Custom branding',
      'Stack Battles & public profile',
      'Email Import',
    ],
    buttonText: 'Buy Agency',
    limits: {
      maxTools: Infinity,
      maxStacks: 5,
      maxTeamMembers: 3,
      hasAdvancedAnalytics: true,
      hasTeamFeatures: true,
      hasBranding: true,
      hasPublicProfile: true,
      hasBattles: true,
      hasEmailImport: true,
      hasExtensionAlerts: true,
    },
  },
];

export const PAID_PLANS: Plan[] = PLANS.filter((plan) => plan.id !== 'free');

export const PLAN_BY_ID: Record<PlanId, Plan> = Object.fromEntries(
  PLANS.map((plan) => [plan.id, plan]),
) as Record<PlanId, Plan>;

export const PLAN_LIMITS: Record<PlanId, PlanLimits> = Object.fromEntries(
  PLANS.map((plan) => [plan.id, plan.limits]),
) as Record<PlanId, PlanLimits>;

/** The 7-day trial explores Pro. */
export const TRIAL_PLAN_ID: PlanId = 'pro';

export function getPlan(id: PlanId): Plan {
  return PLAN_BY_ID[id];
}

/** True when adding `adding` tools to `currentCount` stays within the plan. */
export function canAddTools(
  currentCount: number,
  adding: number,
  limits: PlanLimits,
): boolean {
  return currentCount + adding <= limits.maxTools;
}

export function toolLimitMessage(planName: string, limits: PlanLimits): string {
  if (limits.maxTools === Infinity) return '';
  return `Your ${planName} plan includes up to ${limits.maxTools} tools. ` +
    'Redeem a higher-tier code in Settings → Billing to add more. ' +
    'Your existing tools stay safe.';
}
