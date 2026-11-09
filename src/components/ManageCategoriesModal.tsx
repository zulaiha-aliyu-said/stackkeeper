import { useState } from 'react';
import { X, Plus, Pencil, Trash2, FolderOpen } from 'lucide-react';
import { useCategories } from '@/hooks/useCategories';
import { normalizeCategoryName } from '@/types/tool';
import { toast } from 'sonner';

interface ManageCategoriesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ManageCategoriesModal({ isOpen, onClose }: ManageCategoriesModalProps) {
  const {
    customCategories,
    defaultCategories,
    addCategory,
    updateCategory,
    deleteCategory,
    getToolCountForCategory,
    isAdding,
    isUpdating,
    isDeleting,
  } = useCategories();

  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [pendingDelete, setPendingDelete] = useState<{
    id: string;
    name: string;
    toolCount: number;
  } | null>(null);

  if (!isOpen) return null;

  const handleAdd = async () => {
    const name = normalizeCategoryName(newName);
    if (!name) {
      toast.error('Enter a category name');
      return;
    }
    try {
      await addCategory(name);
      setNewName('');
    } catch {
      // toast handled in hook
    }
  };

  const startEdit = (id: string, name: string) => {
    setEditingId(id);
    setEditName(name);
  };

  const saveEdit = async () => {
    if (!editingId) return;
    const name = normalizeCategoryName(editName);
    if (!name) {
      toast.error('Enter a category name');
      return;
    }
    try {
      await updateCategory(editingId, name);
      setEditingId(null);
      setEditName('');
    } catch {
      // toast handled
    }
  };

  const requestDelete = async (id: string, name: string) => {
    const toolCount = await getToolCountForCategory(name);
    setPendingDelete({ id, name, toolCount });
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteCategory(pendingDelete.id, 'Other');
      setPendingDelete(null);
    } catch {
      // toast handled
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-card border border-border rounded-2xl shadow-2xl animate-scale-in m-4">
        <div className="sticky top-0 bg-card border-b border-border px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-foreground">Manage Categories</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-secondary transition-colors" aria-label="Close">
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="space-y-2">
            <label htmlFor="new-category" className="text-sm font-medium text-foreground">
              Add Category
            </label>
            <div className="flex gap-2">
              <input
                id="new-category"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAdd();
                  }
                }}
                placeholder="e.g., CRM, Writing"
                className="input-field flex-1"
              />
              <button
                type="button"
                onClick={handleAdd}
                disabled={isAdding}
                className="btn-primary px-3 flex items-center gap-1"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Your Custom Categories</h3>
            {customCategories.length === 0 ? (
              <p className="text-sm text-muted-foreground">No custom categories yet.</p>
            ) : (
              <ul className="space-y-2">
                {customCategories.map((cat) => (
                  <li
                    key={cat.id}
                    className="flex items-center gap-2 p-3 rounded-xl bg-secondary/50 border border-border"
                  >
                    {editingId === cat.id ? (
                      <>
                        <input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              saveEdit();
                            }
                          }}
                          className="input-field flex-1"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={saveEdit}
                          disabled={isUpdating}
                          className="btn-primary text-sm px-3 py-2"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="btn-ghost text-sm"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="flex-1 font-medium text-foreground">{cat.name}</span>
                        <button
                          type="button"
                          onClick={() => startEdit(cat.id, cat.name)}
                          className="p-2 rounded-lg hover:bg-background transition-colors"
                          aria-label={`Edit ${cat.name}`}
                        >
                          <Pencil className="h-4 w-4 text-muted-foreground" />
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDelete(cat.id, cat.name)}
                          className="p-2 rounded-lg hover:bg-background transition-colors"
                          aria-label={`Delete ${cat.name}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-border">
            <h3 className="text-sm font-semibold text-foreground">Default Categories</h3>
            <p className="text-xs text-muted-foreground">
              Built-in categories cannot be renamed or deleted.
            </p>
            <div className="flex flex-wrap gap-2">
              {defaultCategories.map((cat) => (
                <span
                  key={cat}
                  className="text-xs px-2.5 py-1 rounded-full bg-secondary text-muted-foreground"
                >
                  {cat}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {pendingDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="w-full max-w-md m-4 bg-card border border-border rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-foreground">Delete category?</h3>
            {pendingDelete.toolCount > 0 ? (
              <p className="text-sm text-muted-foreground">
                <strong className="text-foreground">{pendingDelete.name}</strong> is used by{' '}
                <strong className="text-foreground">{pendingDelete.toolCount}</strong> tool
                {pendingDelete.toolCount === 1 ? '' : 's'}. Those tools will be reassigned to{' '}
                <strong className="text-foreground">Other</strong>.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Delete <strong className="text-foreground">{pendingDelete.name}</strong>? This cannot be undone.
              </p>
            )}
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="btn-secondary flex-1"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="flex-1 px-4 py-2 rounded-lg bg-destructive text-destructive-foreground font-medium"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
