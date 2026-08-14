import { useState, useEffect, useCallback } from 'react';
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
  createdAt: new Date().toISOString(),
};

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

      const result = (data || []).map((s: any) => ({
        id: s.id,
        name: s.name,
        description: s.description || '',
        isDefault: s.is_default || false,
        createdAt: s.created_at,
      }));

      if (result.length === 0) {
        return [FALLBACK_STACK];
      }

      return result as Stack[];
    },
    enabled: isReady && !!user,
  });

  useEffect(() => {
    if (!user || stacks.length === 0) return;
    setActiveStackId((current) => {
      const resolved = resolveActiveStackId(stacks, user.id, current);
      if (resolved !== current) {
        persistActiveStackId(user.id, resolved);
      }
      return resolved;
    });
  }, [stacks, user]);

  const createStackMutation = useMutation({
    mutationFn: async (vars: { name: string; description?: string }) => {
      if (!user) throw new Error('Not authenticated');
      const { data, error } = await supabase
        .from('stacks' as any)
        .insert({
          user_id: user.id,
          name: vars.name,
          description: vars.description || null,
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
    mutationFn: async (vars: { id: string; name?: string; description?: string }) => {
      const updates: Record<string, string | null> = {};
      if (vars.name !== undefined) updates.name = vars.name;
      if (vars.description !== undefined) updates.description = vars.description || null;

      const { error } = await supabase
        .from('stacks' as any)
        .update(updates)
        .eq('id', vars.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stacks'] });
      toast.success('Stack updated');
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
        const remaining = stacks.filter((s) => s.id !== deletedId);
        const nextId = resolveActiveStackId(remaining, user.id);
        setActiveStackId(nextId);
        persistActiveStackId(user.id, nextId);
      }

      toast.success('Stack deleted');
    },
    onError: () => {
      toast.error('Failed to delete stack');
    },
  });

  const createStack = useCallback(
    (name: string, description?: string) => {
      if (stacks.length >= limits.maxStacks) {
        return { success: false as const, error: 'Stack limit reached' };
      }
      createStackMutation.mutate({ name, description });
      return { success: true as const };
    },
    [stacks.length, limits.maxStacks, createStackMutation]
  );

  const updateStack = useCallback(
    (id: string, updates: Partial<Omit<Stack, 'id' | 'createdAt' | 'isDefault'>>) => {
      updateStackMutation.mutate({
        id,
        name: updates.name,
        description: updates.description,
      });
    },
    [updateStackMutation]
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
      if (!stacks.some((s: Stack) => s.id === id)) return;
      setActiveStackId(id);
      if (user) persistActiveStackId(user.id, id);
    },
    [stacks, user]
  );

  const activeStack = stacks.find((s: Stack) => s.id === activeStackId) || stacks[0];
  const canAddStack = stacks.length < limits.maxStacks;
  const remainingStacks = Math.max(0, limits.maxStacks - stacks.length);
  const hasMultipleStacks = tier === 'agency';

  return {
    stacks,
    activeStack,
    activeStackId,
    isLoading,
    createStack,
    updateStack,
    deleteStack,
    switchStack,
    canAddStack,
    remainingStacks,
    maxStacks: limits.maxStacks,
    hasMultipleStacks,
  };
}
