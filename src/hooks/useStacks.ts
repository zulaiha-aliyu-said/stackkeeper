import { useState, useEffect, useCallback, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Stack } from '@/types/team';
import { useTier } from './useTier';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { persistActiveStackId, resolveActiveStackId } from '@/lib/stacks';
import { toast } from 'sonner';

const FALLBACK_STACK: Stack = {
  id: 'default',
  name: 'Default Stack',
  description: 'Your main tool collection',
  isDefault: true,
  archived: false,
  createdAt: new Date().toISOString(),
};

function mapStack(s: any): Stack {
  return {
    id: s.id,
    name: s.name,
    description: s.description || '',
    isDefault: s.is_default || false,
    archived: !!s.archived,
    createdAt: s.created_at,
  };
}

export function useStacks() {
  const { user, isReady } = useAuth();
  const queryClient = useQueryClient();
  const { limits, tier } = useTier();

  const [activeStackId, setActiveStackId] = useState<string>('default');

  const { data: stacks = [], isLoading } = useQuery({
    queryKey: ['stacks', user?.id],
    queryFn: async () => {
      if (!user) return [];

      const { data, error } = await supabase
        .from('stacks' as any)
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true });

      if (error) {
        console.warn('Stacks fetch error (table may not exist):', error.message);
        return [FALLBACK_STACK];
      }

      const result = (data || []).map(mapStack);

      if (result.length === 0) {
        return [FALLBACK_STACK];
      }

      return result as Stack[];
    },
    enabled: isReady && !!user,
  });

  const activeStacks = useMemo(
    () => stacks.filter((s) => !s.archived),
    [stacks]
  );
  const archivedStacks = useMemo(
    () => stacks.filter((s) => s.archived),
    [stacks]
  );

  useEffect(() => {
    if (!user || stacks.length === 0) return;
    setActiveStackId((current) => {
      // Prefer non-archived stacks when resolving active
      const pool = activeStacks.length > 0 ? activeStacks : stacks;
      const resolved = resolveActiveStackId(pool, user.id, current);
      if (resolved !== current) {
        persistActiveStackId(user.id, resolved);
      }
      return resolved;
    });
  }, [stacks, activeStacks, user]);

  const createStackMutation = useMutation({
    mutationFn: async (vars: { name: string; description?: string }) => {
      if (!user) throw new Error('Not authenticated');
      const { data, error } = await supabase
        .from('stacks' as any)
        .insert({
          user_id: user.id,
          name: vars.name,
          description: vars.description || null,
          archived: false,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['stacks'] });
      if (user && data?.id) {
        setActiveStackId(data.id);
        persistActiveStackId(user.id, data.id);
      }
      toast.success('Stack created');
    },
    onError: () => {
      toast.error('Failed to create stack');
    },
  });

  const updateStackMutation = useMutation({
    mutationFn: async (vars: {
      id: string;
      name?: string;
      description?: string;
      archived?: boolean;
    }) => {
      const updates: Record<string, string | boolean | null> = {};
      if (vars.name !== undefined) updates.name = vars.name;
      if (vars.description !== undefined) updates.description = vars.description || null;
      if (vars.archived !== undefined) updates.archived = vars.archived;

      const { error } = await supabase
        .from('stacks' as any)
        .update(updates)
        .eq('id', vars.id);

      if (error) throw error;
      return vars;
    },
    onSuccess: (vars) => {
      queryClient.invalidateQueries({ queryKey: ['stacks'] });
      if (vars.archived === true) {
        toast.success('Stack archived');
      } else if (vars.archived === false) {
        toast.success('Stack restored');
      } else {
        toast.success('Stack updated');
      }
    },
    onError: () => {
      toast.error('Failed to update stack');
    },
  });

  const deleteStackMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('stacks' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_data, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['stacks'] });
      queryClient.invalidateQueries({ queryKey: ['tools'] });

      if (user) {
        const remaining = stacks.filter((s) => s.id !== deletedId && !s.archived);
        const nextId = resolveActiveStackId(
          remaining.length > 0 ? remaining : stacks.filter((s) => s.id !== deletedId),
          user.id
        );
        setActiveStackId(nextId);
        persistActiveStackId(user.id, nextId);
      }

      toast.success('Stack deleted');
    },
    onError: () => {
      toast.error('Failed to delete stack');
    },
  });

  const cloneStackMutation = useMutation({
    mutationFn: async (sourceId: string) => {
      if (!user) throw new Error('Not authenticated');
      const source = stacks.find((s) => s.id === sourceId);
      if (!source) throw new Error('Stack not found');

      if (activeStacks.length >= limits.maxStacks) {
        throw new Error('Stack limit reached');
      }

      const { data: created, error: createError } = await supabase
        .from('stacks' as any)
        .insert({
          user_id: user.id,
          name: `${source.name} (Copy)`,
          description: source.description || null,
          archived: false,
        })
        .select()
        .single();

      if (createError) throw createError;

      // Copy tools that belong to the source stack (default may use null stack_id)
      const { data: allUserTools, error: toolsError } = await supabase
        .from('tools')
        .select('*')
        .eq('user_id', user.id);

      if (toolsError) throw toolsError;

      const defaultStackId =
        stacks.find((s) => s.isDefault)?.id || stacks[0]?.id || null;
      const tools = (allUserTools || []).filter((t: any) => {
        if (t.stack_id) return t.stack_id === sourceId;
        // Unassigned tools belong to the default stack
        return source.isDefault || sourceId === defaultStackId;
      });

      if (tools.length > 0) {
        const copies = tools.map((t: any) => {
          const {
            id: _id,
            created_at: _ca,
            updated_at: _ua,
            added_date: _ad,
            ...rest
          } = t;
          return {
            ...rest,
            stack_id: created.id,
            last_used: null,
            times_used: 0,
            usage_history: null,
            current_streak: 0,
            longest_streak: 0,
          };
        });

        const { error: insertError } = await supabase.from('tools').insert(copies);
        if (insertError) throw insertError;
      }

      return { stack: created, toolCount: tools.length };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['stacks'] });
      queryClient.invalidateQueries({ queryKey: ['tools'] });
      if (user && result.stack?.id) {
        setActiveStackId(result.stack.id);
        persistActiveStackId(user.id, result.stack.id);
      }
      toast.success(
        result.toolCount > 0
          ? `Stack cloned with ${result.toolCount} tool${result.toolCount === 1 ? '' : 's'}`
          : 'Stack cloned'
      );
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to clone stack');
    },
  });

  const createStack = useCallback(
    (name: string, description?: string) => {
      if (activeStacks.length >= limits.maxStacks) {
        return { success: false as const, error: 'Stack limit reached' };
      }
      createStackMutation.mutate({ name, description });
      return { success: true as const };
    },
    [activeStacks.length, limits.maxStacks, createStackMutation]
  );

  const updateStack = useCallback(
    (id: string, updates: Partial<Omit<Stack, 'id' | 'createdAt' | 'isDefault'>>) => {
      updateStackMutation.mutate({
        id,
        name: updates.name,
        description: updates.description,
        archived: updates.archived,
      });
    },
    [updateStackMutation]
  );

  const archiveStack = useCallback(
    (id: string) => {
      const stack = stacks.find((s) => s.id === id);
      if (!stack) return { success: false as const, error: 'Stack not found' };
      if (stack.isDefault || id === 'default') {
        return { success: false as const, error: 'Cannot archive the default stack' };
      }
      updateStackMutation.mutate({ id, archived: true });
      if (user && activeStackId === id) {
        const remaining = activeStacks.filter((s) => s.id !== id);
        const nextId = resolveActiveStackId(remaining, user.id);
        setActiveStackId(nextId);
        persistActiveStackId(user.id, nextId);
      }
      return { success: true as const };
    },
    [stacks, activeStacks, activeStackId, user, updateStackMutation]
  );

  const restoreStack = useCallback(
    (id: string) => {
      if (activeStacks.length >= limits.maxStacks) {
        return { success: false as const, error: 'Stack limit reached — archive or delete another stack first' };
      }
      updateStackMutation.mutate({ id, archived: false });
      return { success: true as const };
    },
    [activeStacks.length, limits.maxStacks, updateStackMutation]
  );

  const cloneStack = useCallback(
    (id: string) => {
      if (activeStacks.length >= limits.maxStacks) {
        return { success: false as const, error: 'Stack limit reached' };
      }
      if (id === 'default') {
        return { success: false as const, error: 'Cannot clone the fallback stack' };
      }
      cloneStackMutation.mutate(id);
      return { success: true as const };
    },
    [activeStacks.length, limits.maxStacks, cloneStackMutation]
  );

  const deleteStack = useCallback(
    (id: string) => {
      const stack = stacks.find((s: Stack) => s.id === id);
      if (stack?.isDefault) {
        return { success: false as const, error: 'Cannot delete default stack' };
      }
      if (id === 'default') {
        return { success: false as const, error: 'Cannot delete default stack' };
      }
      deleteStackMutation.mutate(id);
      return { success: true as const };
    },
    [stacks, deleteStackMutation]
  );

  const switchStack = useCallback(
    (id: string) => {
      const target = stacks.find((s: Stack) => s.id === id);
      if (!target || target.archived) return;
      setActiveStackId(id);
      if (user) persistActiveStackId(user.id, id);
    },
    [stacks, user]
  );

  const activeStack =
    activeStacks.find((s: Stack) => s.id === activeStackId) ||
    activeStacks[0] ||
    stacks[0];
  const canAddStack = activeStacks.length < limits.maxStacks;
  const remainingStacks = Math.max(0, limits.maxStacks - activeStacks.length);
  const hasMultipleStacks = tier === 'agency';

  return {
    stacks,
    activeStacks,
    archivedStacks,
    activeStack,
    activeStackId,
    isLoading,
    createStack,
    updateStack,
    archiveStack,
    restoreStack,
    cloneStack,
    deleteStack,
    switchStack,
    canAddStack,
    remainingStacks,
    maxStacks: limits.maxStacks,
    hasMultipleStacks,
    isCloning: cloneStackMutation.isPending,
  };
}
