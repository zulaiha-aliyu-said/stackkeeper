export type TeamRole = 'owner' | 'admin' | 'editor' | 'viewer';
export type MemberStatus = 'pending' | 'active';
import { PLAN_LIMITS, type PaidPlanId, type PlanLimits } from '@/lib/plans';

export type UserTier = PaidPlanId;

export interface TeamMember {
  id: string;
  email: string;
  name: string;
  role: TeamRole;
  status: MemberStatus;
  invitedAt: string;
  joinedAt: string | null;
  avatarUrl?: string;
}

export interface BrandingSettings {
  logo: string | null;
  appName: string;
  primaryColor: string;
  accentColor: string;
  showPoweredBy: boolean;
}

export interface Stack {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  isDefault: boolean;
}

export interface Workspace {
  id: string;
  name: string;
  ownerId: string;
  tier: UserTier;
  members: TeamMember[];
  stacks: Stack[];
  branding: BrandingSettings;
  createdAt: string;
}

export const ROLE_PERMISSIONS: Record<TeamRole, {
  canViewAllStacks: boolean;
  canAddEditTools: boolean;
  canDeleteTools: boolean;
  canManageTeam: boolean;
  canChangeBranding: boolean;
  canDeleteWorkspace: boolean;
}> = {
  owner: {
    canViewAllStacks: true,
    canAddEditTools: true,
    canDeleteTools: true,
    canManageTeam: true,
    canChangeBranding: true,
    canDeleteWorkspace: true,
  },
  admin: {
    canViewAllStacks: true,
    canAddEditTools: true,
    canDeleteTools: true,
    canManageTeam: true,
    canChangeBranding: false,
    canDeleteWorkspace: false,
  },
  editor: {
    canViewAllStacks: true,
    canAddEditTools: true,
    canDeleteTools: false,
    canManageTeam: false,
    canChangeBranding: false,
    canDeleteWorkspace: false,
  },
  viewer: {
    canViewAllStacks: true,
    canAddEditTools: false,
    canDeleteTools: false,
    canManageTeam: false,
    canChangeBranding: false,
    canDeleteWorkspace: false,
  },
};

/**
 * Backwards-compatible view of the paid-plan limits.
 * The single source of truth is src/lib/plans.ts.
 */
export const TIER_LIMITS: Record<UserTier, PlanLimits> = {
  starter: PLAN_LIMITS.starter,
  pro: PLAN_LIMITS.pro,
  agency: PLAN_LIMITS.agency,
};
