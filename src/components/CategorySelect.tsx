import { useState } from 'react';
import { Plus, Settings2 } from 'lucide-react';
import { useCategories } from '@/hooks/useCategories';
import { Category, normalizeCategoryName } from '@/types/tool';
import { toast } from 'sonner';
import { ManageCategoriesModal } from '@/components/ManageCategoriesModal';

interface CategorySelectProps {
  value: Category | '';
  onChange: (value: Category) => void;
  required?: boolean;
  id?: string;
  className?: string;
  showManageLink?: boolean;
}

export function CategorySelect({
  value,
  onChange,
  required,
  id = 'category',
  className = 'input-field w-full',
  showManageLink = true,
}: CategorySelectProps) {
  const { allCategories, addCategory, findExisting, isAdding } = useCategories();
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [manageOpen, setManageOpen] = useState(false);

  const handleSelectChange = (raw: string) => {
    if (raw === '__add__') {
      setShowAdd(true);
      return;
    }
    onChange(raw);
  };

  const handleCreate = async () => {
    const name = normalizeCategoryName(newName);
    if (!name) {
      toast.error('Enter a category name');
      return;
    }
    const existing = findExisting(name);
    if (existing) {
      onChange(existing.name);
      setShowAdd(false);
      setNewName('');
      toast.message(`Using existing category "${existing.name}"`);
      return;
    }
    try {
      const created = await addCategory(name);
      onChange(created.name);
      setShowAdd(false);
      setNewName('');
    } catch {
      // toast in hook
    }
  };

  return (
    <div className="space-y-2">
      <select
        id={id}
        value={showAdd ? '__add__' : value}
        onChange={(e) => handleSelectChange(e.target.value)}
        className={className}
        required={required && !showAdd}
      >
        <option value="">Select category</option>
        {allCategories.map((cat) => (
          <option key={cat} value={cat}>
            {cat}
          </option>
        ))}
        <option value="__add__">+ Add Category</option>
      </select>

      {showAdd && (
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleCreate();
              }
            }}
            placeholder="New category name"
            className="input-field flex-1"
            autoFocus
            aria-label="New category name"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCreate}
              disabled={isAdding}
              className="btn-primary px-3 flex items-center gap-1"
            >
              <Plus className="h-4 w-4" />
              Create
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAdd(false);
                setNewName('');
              }}
              className="btn-secondary px-3"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {showManageLink && (
        <button
          type="button"
          onClick={() => setManageOpen(true)}
          className="text-xs text-primary hover:underline inline-flex items-center gap-1"
        >
          <Settings2 className="h-3 w-3" />
          Manage categories
        </button>
      )}

      <ManageCategoriesModal isOpen={manageOpen} onClose={() => setManageOpen(false)} />
    </div>
  );
}
