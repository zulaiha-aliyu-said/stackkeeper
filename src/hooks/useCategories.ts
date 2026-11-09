import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  Category,
  DEFAULT_CATEGORIES,
  normalizeCategoryName,
  categoriesEqual,
} from '@/types/tool';

export interface UserCategory {
  id: string;
  name: string;
  createdAt: string;
}

function storageKey(userId: string) {
  return `stackvault_custom_categories_${userId}`;
}

function loadLocal(userId: string): UserCategory[] {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((c) => c && typeof c.name === 'string')
      .map((c) => ({
        id: c.id || crypto.randomUUID(),
        name: normalizeCategoryName(c.name),
        createdAt: c.createdAt || new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

function saveLocal(userId: string, categories: UserCategory[]) {
  localStorage.setItem(storageKey(userId), JSON.stringify(categories));
}

export function useCategories() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [customCategories, setCustomCategories] = useState<UserCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!user?.id) {
      setCustomCategories([]);
      setIsLoading(false);
      return;
    }
    setCustomCategories(loadLocal(user.id));
    setIsLoading(false);

    // Best-effort sync from Supabase if user_categories table exists
    void (async () => {
      try {
        const { data, error } = await supabase
          .from('user_categories')
          .select('id, name, created_at')
          .eq('user_id', user.id)
          .order('name', { ascending: true });
        if (error || !data) return;
        const remote: UserCategory[] = data.map((row: any) => ({
          id: row.id,
          name: row.name,
          createdAt: row.created_at,
        }));
        if (remote.length > 0) {
          setCustomCategories(remote);
          saveLocal(user.id, remote);
        }
      } catch {
        // table may not exist yet — local storage is enough
      }
    })();
  }, [user?.id]);

  const persist = useCallback(
    (next: UserCategory[]) => {
      if (!user?.id) return;
      setCustomCategories(next);
      saveLocal(user.id, next);
    },
    [user?.id]
  );

  const allCategories = useMemo(() => {
    const merged: Category[] = [...DEFAULT_CATEGORIES];
    for (const custom of customCategories) {
      if (!merged.some((c) => categoriesEqual(c, custom.name))) {
        merged.push(custom.name);
      }
    }
    return merged
      .filter((c) => c !== 'Other')
      .sort((a, b) => a.localeCompare(b))
      .concat('Other');
  }, [customCategories]);

  const findExisting = useCallback(
    (name: string) => {
      const normalized = normalizeCategoryName(name);
      const defaultMatch = DEFAULT_CATEGORIES.find((c) => categoriesEqual(c, normalized));
      if (defaultMatch) return { kind: 'default' as const, name: defaultMatch };
      const customMatch = customCategories.find((c) => categoriesEqual(c.name, normalized));
      if (customMatch) return { kind: 'custom' as const, ...customMatch };
      return null;
    },
    [customCategories]
  );

  const addCategory = useCallback(
    async (rawName: string) => {
      if (!user?.id) throw new Error('Not authenticated');
      const name = normalizeCategoryName(rawName);
      if (!name) throw new Error('Category name is required');
      const existing = findExisting(name);
      if (existing) throw new Error(`Category "${existing.name}" already exists`);

      setIsAdding(true);
      try {
        const created: UserCategory = {
          id: crypto.randomUUID(),
          name,
          createdAt: new Date().toISOString(),
        };

        // Best-effort remote insert
        try {
          const { data, error } = await supabase
            .from('user_categories')
            .insert({ user_id: user.id, name })
            .select('id, name, created_at')
            .single();
          if (!error && data) {
            created.id = data.id;
            created.name = data.name;
            created.createdAt = data.created_at;
          }
        } catch {
          // ignore — local persist still works
        }

        persist([...customCategories, created]);
        toast.success(`Category "${created.name}" added`);
        return created;
      } finally {
        setIsAdding(false);
      }
    },
    [user?.id, findExisting, customCategories, persist]
  );

  const updateCategory = useCallback(
    async (id: string, rawName: string) => {
      if (!user?.id) throw new Error('Not authenticated');
      const name = normalizeCategoryName(rawName);
      if (!name) throw new Error('Category name is required');
      const current = customCategories.find((c) => c.id === id);
      if (!current) throw new Error('Category not found');

      const existing = findExisting(name);
      if (existing && !(existing.kind === 'custom' && existing.id === id)) {
        throw new Error(`Category "${existing.name}" already exists`);
      }

      setIsUpdating(true);
      try {
        try {
          await supabase
            .from('user_categories')
            .update({ name, updated_at: new Date().toISOString() })
            .eq('id', id)
            .eq('user_id', user.id);
        } catch {
          // ignore
        }

        if (!categoriesEqual(current.name, name)) {
          await supabase
            .from('tools')
            .update({ category: name, updated_at: new Date().toISOString() })
            .eq('user_id', user.id)
            .eq('category', current.name);
          queryClient.invalidateQueries({ queryKey: ['tools'] });
        }

        persist(
          customCategories.map((c) => (c.id === id ? { ...c, name } : c))
        );
        toast.success(`Category renamed to "${name}"`);
        return { id, name, previousName: current.name };
      } finally {
        setIsUpdating(false);
      }
    },
    [user?.id, customCategories, findExisting, persist, queryClient]
  );

  const deleteCategory = useCallback(
    async (id: string, reassignTo = 'Other') => {
      if (!user?.id) throw new Error('Not authenticated');
      const current = customCategories.find((c) => c.id === id);
      if (!current) throw new Error('Category not found');

      setIsDeleting(true);
      try {
        const { count } = await supabase
          .from('tools')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .eq('category', current.name);
        const toolCount = count || 0;

        if (toolCount > 0) {
          await supabase
            .from('tools')
            .update({ category: reassignTo, updated_at: new Date().toISOString() })
            .eq('user_id', user.id)
            .eq('category', current.name);
          queryClient.invalidateQueries({ queryKey: ['tools'] });
        }

        try {
          await supabase
            .from('user_categories')
            .delete()
            .eq('id', id)
            .eq('user_id', user.id);
        } catch {
          // ignore
        }

        persist(customCategories.filter((c) => c.id !== id));
        if (toolCount > 0) {
          toast.success(
            `Deleted "${current.name}" and moved ${toolCount} tool${toolCount === 1 ? '' : 's'} to ${reassignTo}`
          );
        } else {
          toast.success(`Category "${current.name}" deleted`);
        }
        return { name: current.name, toolCount, reassignTo };
      } finally {
        setIsDeleting(false);
      }
    },
    [user?.id, customCategories, persist, queryClient]
  );

  const ensureCategory = useCallback(
    async (rawName: string): Promise<Category> => {
      const name = normalizeCategoryName(rawName);
      if (!name) return 'Other';
      const existing = findExisting(name);
      if (existing) return existing.name;
      const created = await addCategory(name);
      return created.name;
    },
    [findExisting, addCategory]
  );

  const getToolCountForCategory = useCallback(
    async (categoryName: string): Promise<number> => {
      if (!user?.id) return 0;
      const { count, error } = await supabase
        .from('tools')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('category', categoryName);
      if (error) return 0;
      return count || 0;
    },
    [user?.id]
  );

  return {
    allCategories,
    customCategories,
    defaultCategories: DEFAULT_CATEGORIES,
    isLoading,
    addCategory,
    updateCategory,
    deleteCategory,
    ensureCategory,
    findExisting,
    getToolCountForCategory,
    isCustomCategory: (name: string) =>
      customCategories.some((c) => categoriesEqual(c.name, name)),
    isDefaultCategory: (name: string) =>
      DEFAULT_CATEGORIES.some((c) => categoriesEqual(c, name)),
    isAdding,
    isUpdating,
    isDeleting,
  };
}
