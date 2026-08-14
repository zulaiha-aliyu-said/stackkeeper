import type { Stack } from '@/types/team';

const ACTIVE_STACK_KEY = 'stackvault_active_stack';

export function getPersistedActiveStackId(userId: string | undefined): string | null {
  if (!userId || typeof window === 'undefined') return null;
  return localStorage.getItem(`${ACTIVE_STACK_KEY}_${userId}`);
}

export function persistActiveStackId(userId: string, stackId: string) {
  localStorage.setItem(`${ACTIVE_STACK_KEY}_${userId}`, stackId);
}

export function resolveActiveStackId(
  stacks: Stack[],
  userId: string | undefined,
  preferredId?: string | null
): string {
  if (stacks.length === 0) return 'default';

  if (preferredId && stacks.some((s) => s.id === preferredId)) {
    return preferredId;
  }

  const persisted = getPersistedActiveStackId(userId);
  if (persisted && stacks.some((s) => s.id === persisted)) {
    return persisted;
  }

  const defaultStack = stacks.find((s) => s.isDefault) || stacks[0];
  return defaultStack.id;
}

export function getDefaultStackId(stacks: Stack[]): string | null {
  const defaultStack = stacks.find((s) => s.isDefault) || stacks[0];
  return defaultStack?.id ?? null;
}

export function toolBelongsToStack(
  stackId: string | null | undefined,
  activeStackId: string,
  stacks: Stack[]
): boolean {
  const defaultStackId = getDefaultStackId(stacks);

  if (activeStackId === 'default') {
    return !stackId;
  }

  if (stackId) {
    return stackId === activeStackId;
  }

  // Unassigned tools live in the default stack
  return defaultStackId === activeStackId;
}
