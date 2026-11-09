import { useMemo, useState, useRef } from 'react';
import { X, Upload, FileText, AlertCircle, CheckCircle2, ClipboardPaste } from 'lucide-react';
import {
  Category,
  Platform,
  PLATFORMS,
  LICENSE_OPTIONS,
  normalizeCategoryName,
  normalizeProductUrl,
} from '@/types/tool';
import { useCategories } from '@/hooks/useCategories';
import { toast } from 'sonner';

interface ParsedTool {
  name: string;
  category: Category;
  platform: Platform;
  price: number;
  purchaseDate: string;
  notes?: string;
  license?: string;
  toolUrl?: string;
  rawCategory: string;
  valid: boolean;
  errors: string[];
  needsCategoryAction: boolean;
}

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (tool: any) => void;
}

function matchPlatform(raw: string): Platform | null {
  const lower = raw.trim().toLowerCase();
  const idx = PLATFORMS.map((p) => p.toLowerCase()).indexOf(lower);
  if (idx >= 0) return PLATFORMS[idx];
  if (lower.includes('appsumo') || lower.includes('ltd')) return 'LTD';
  if (lower.includes('dealmirror') || lower.includes('mirror')) return 'DealMirror';
  if (lower.includes('deal')) return 'DealFuel';
  if (lower.includes('stack')) return 'StackSocial';
  return null;
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

type ColumnKey =
  | 'name'
  | 'category'
  | 'platform'
  | 'price'
  | 'purchaseDate'
  | 'notes'
  | 'license'
  | 'productUrl';

function detectColumns(headerFields: string[]): Partial<Record<ColumnKey, number>> | null {
  const map: Partial<Record<ColumnKey, number>> = {};
  headerFields.forEach((raw, idx) => {
    const h = raw.trim().toLowerCase();
    if (/^(name|tool)$/.test(h)) map.name = idx;
    else if (/^category$/.test(h)) map.category = idx;
    else if (/^platform$/.test(h)) map.platform = idx;
    else if (/^price/.test(h)) map.price = idx;
    else if (/purchase|date/.test(h)) map.purchaseDate = idx;
    else if (/^notes?$/.test(h)) map.notes = idx;
    else if (/^license$/.test(h)) map.license = idx;
    else if (/product.?url|tool.?url|url|website/.test(h)) map.productUrl = idx;
  });
  return map.name !== undefined ? map : null;
}

function matchLicense(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const found = LICENSE_OPTIONS.find((l) => l.toLowerCase() === trimmed.toLowerCase());
  return found || trimmed;
}

const SAMPLE_CSV = `Name,Category,Platform,Price,Purchase Date,License,Product URL,Notes
Writesonic,AI,LTD,59,2024-01-15,Lifetime,https://writesonic.com,Content writing tool
Canva Pro,Design,Other,99,2024-03-01,Annual,https://canva.com,
SEMrush,Marketing,DealMirror,149,2024-02-20,Monthly,https://semrush.com,SEO tool`;

export function BulkImportModal({ isOpen, onClose, onImport }: BulkImportModalProps) {
  const { allCategories, ensureCategory, findExisting } = useCategories();
  const [mode, setMode] = useState<'paste' | 'file'>('paste');
  const [pasteText, setPasteText] = useState('');
  const [parsed, setParsed] = useState<ParsedTool[]>([]);
  const [step, setStep] = useState<'input' | 'categories' | 'preview'>('input');
  const [importing, setImporting] = useState(false);
  const [categoryMap, setCategoryMap] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);

  const unknownCategories = useMemo(() => {
    const set = new Set<string>();
    parsed.forEach((row) => {
      if (row.needsCategoryAction && row.rawCategory) set.add(row.rawCategory);
    });
    return Array.from(set);
  }, [parsed]);

  if (!isOpen) return null;

  const resolveKnownCategory = (raw: string): Category | null => {
    const normalized = normalizeCategoryName(raw);
    if (!normalized) return null;
    const existing = findExisting(normalized);
    if (existing) return existing.name;
    const fuzzy = allCategories.find(
      (c) =>
        c.toLowerCase().includes(normalized.toLowerCase()) ||
        normalized.toLowerCase().includes(c.toLowerCase())
    );
    return fuzzy || null;
  };

  const parseRow = (
    fields: string[],
    columns: Partial<Record<ColumnKey, number>> | null
  ): ParsedTool => {
    const errors: string[] = [];
    const get = (key: ColumnKey, fallbackIdx: number) => {
      const idx = columns?.[key] ?? fallbackIdx;
      return fields[idx]?.trim() || '';
    };

    // Positional fallback for older CSVs: Name,Category,Platform,Price,Purchase Date,Notes
    const name = get('name', 0);
    if (!name) errors.push('Name is required');

    const rawCategory = get('category', 1);
    let category = resolveKnownCategory(rawCategory) || '';
    const needsCategoryAction = !!rawCategory && !category;
    if (!rawCategory) {
      category = 'Other';
    } else if (!category) {
      // Will be resolved in mapping step; temporarily Other
      category = 'Other';
    }

    const platform = matchPlatform(get('platform', 2)) || 'Other';

    const priceRaw = get('price', 3).replace(/[$,]/g, '');
    const price = parseFloat(priceRaw);
    if (isNaN(price) || price < 0) errors.push(`Invalid price "${get('price', 3)}"`);

    const dateRaw = get('purchaseDate', 4);
    let purchaseDate = '';
    if (dateRaw) {
      const d = new Date(dateRaw);
      if (isNaN(d.getTime())) errors.push(`Invalid date "${dateRaw}"`);
      else purchaseDate = d.toISOString();
    } else {
      purchaseDate = new Date().toISOString();
    }

    // Older CSV: notes at index 5. Newer may have license/url before notes.
    let notes = '';
    let license = '';
    let productUrl = '';

    if (columns) {
      notes = get('notes', -1);
      license = matchLicense(get('license', -1)) || '';
      productUrl = get('productUrl', -1);
    } else if (fields.length >= 8) {
      // Name,Category,Platform,Price,Date,License,Product URL,Notes
      license = matchLicense(fields[5] || '') || '';
      productUrl = fields[6]?.trim() || '';
      notes = fields[7]?.trim() || '';
    } else if (fields.length >= 7) {
      license = matchLicense(fields[5] || '') || '';
      productUrl = fields[6]?.trim() || '';
    } else {
      notes = fields[5]?.trim() || '';
    }

    if (productUrl && !normalizeProductUrl(productUrl)) {
      errors.push(`Invalid Product URL "${productUrl}"`);
      productUrl = '';
    } else if (productUrl) {
      productUrl = normalizeProductUrl(productUrl) || '';
    }

    return {
      name,
      category: category || 'Other',
      platform,
      price: isNaN(price) ? 0 : price,
      purchaseDate,
      notes: notes || undefined,
      license: license || undefined,
      toolUrl: productUrl || undefined,
      rawCategory,
      valid: errors.length === 0,
      errors,
      needsCategoryAction,
    };
  };

  const parseCSV = (text: string): ParsedTool[] => {
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length === 0) return [];

    const firstFields = parseCSVLine(lines[0]);
    const columns = detectColumns(firstFields);
    const dataLines = columns ? lines.slice(1) : lines;

    return dataLines.map((line) => parseRow(parseCSVLine(line), columns));
  };

  const handleParse = () => {
    if (!pasteText.trim()) {
      toast.error('Please paste or enter CSV data');
      return;
    }
    const results = parseCSV(pasteText);
    if (results.length === 0) {
      toast.error('No valid rows found');
      return;
    }
    setParsed(results);
    const unknowns = Array.from(
      new Set(results.filter((r) => r.needsCategoryAction).map((r) => r.rawCategory))
    );
    const initialMap: Record<string, string> = {};
    unknowns.forEach((u) => {
      initialMap[u] = `__create__:${normalizeCategoryName(u)}`;
    });
    setCategoryMap(initialMap);
    setStep(unknowns.length > 0 ? 'categories' : 'preview');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      setPasteText(text);
      const results = parseCSV(text);
      if (results.length === 0) {
        toast.error('No valid rows found in file');
        return;
      }
      setParsed(results);
      const unknowns = Array.from(
        new Set(results.filter((r) => r.needsCategoryAction).map((r) => r.rawCategory))
      );
      const initialMap: Record<string, string> = {};
      unknowns.forEach((u) => {
        initialMap[u] = `__create__:${normalizeCategoryName(u)}`;
      });
      setCategoryMap(initialMap);
      setStep(unknowns.length > 0 ? 'categories' : 'preview');
    };
    reader.readAsText(file);
  };

  const applyCategoryMappings = async () => {
    const next = [...parsed];
    for (let i = 0; i < next.length; i++) {
      const row = next[i];
      if (!row.needsCategoryAction) continue;
      const choice = categoryMap[row.rawCategory];
      if (!choice) {
        toast.error(`Choose a mapping for "${row.rawCategory}"`);
        return false;
      }
      if (choice.startsWith('__create__:')) {
        const name = choice.replace('__create__:', '');
        const created = await ensureCategory(name);
        next[i] = { ...row, category: created, needsCategoryAction: false };
      } else {
        next[i] = { ...row, category: choice, needsCategoryAction: false };
      }
    }
    setParsed(next);
    setStep('preview');
    return true;
  };

  const handleImport = async () => {
    const validTools = parsed.filter((t) => t.valid);
    if (validTools.length === 0) {
      toast.error('No valid tools to import');
      return;
    }
    setImporting(true);
    let count = 0;
    for (const tool of validTools) {
      try {
        onImport({
          name: tool.name,
          category: tool.category,
          platform: tool.platform,
          price: tool.price,
          purchaseDate: tool.purchaseDate,
          notes: tool.notes,
          license: tool.license,
          toolUrl: tool.toolUrl,
        });
        count++;
      } catch {
        // skip failed
      }
    }
    setImporting(false);
    toast.success(`Imported ${count} tool${count !== 1 ? 's' : ''} successfully!`);
    handleReset();
    onClose();
  };

  const handleReset = () => {
    setPasteText('');
    setParsed([]);
    setStep('input');
    setMode('paste');
    setCategoryMap({});
  };

  const validCount = parsed.filter((t) => t.valid).length;
  const invalidCount = parsed.filter((t) => !t.valid).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => { handleReset(); onClose(); }} />
      <div className="relative z-10 w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-border bg-card shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-6 py-4">
          <div>
            <h2 className="text-xl font-bold text-foreground">Bulk Import Tools</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              {step === 'input' && 'Paste CSV data or upload a file'}
              {step === 'categories' && 'Map unknown categories'}
              {step === 'preview' && `${validCount} valid, ${invalidCount} invalid`}
            </p>
          </div>
          <button onClick={() => { handleReset(); onClose(); }} className="rounded-lg p-2 hover:bg-secondary transition-colors text-muted-foreground" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {step === 'input' && (
            <>
              <div className="flex gap-2">
                <button
                  onClick={() => setMode('paste')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${mode === 'paste' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground'}`}
                >
                  <ClipboardPaste className="h-4 w-4" />
                  Paste CSV
                </button>
                <button
                  onClick={() => setMode('file')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${mode === 'file' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground'}`}
                >
                  <FileText className="h-4 w-4" />
                  Upload File
                </button>
              </div>

              {mode === 'paste' ? (
                <div className="space-y-3">
                  <textarea
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder={`Paste CSV data here...\n\nFormat: Name, Category, Platform, Price, Purchase Date, License, Product URL, Notes`}
                    className="input-field w-full h-48 resize-none font-mono text-sm"
                  />
                  <button
                    onClick={() => setPasteText(SAMPLE_CSV)}
                    className="text-xs text-primary hover:underline"
                  >
                    Load sample data
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-3 p-10 border-2 border-dashed border-border rounded-xl cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-colors"
                >
                  <Upload className="h-10 w-10 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Click to upload a <strong>.csv</strong> file</p>
                  <input ref={fileRef} type="file" accept=".csv,.txt" onChange={handleFileUpload} className="hidden" />
                </div>
              )}

              <div className="rounded-xl bg-secondary/50 p-4 space-y-2">
                <p className="text-sm font-medium text-foreground">Expected CSV Format</p>
                <p className="text-xs text-muted-foreground font-mono">
                  Name, Category, Platform, Price, Purchase Date, License, Product URL, Notes
                </p>
                <p className="text-xs text-muted-foreground">
                  Older files without License / Product URL still work. Unknown categories can be created or mapped.
                </p>
                <a
                  href={`data:text/csv;charset=utf-8,${encodeURIComponent(SAMPLE_CSV)}`}
                  download="stackvault_import_template.csv"
                  className="text-xs text-primary hover:underline inline-block"
                >
                  Download CSV template
                </a>
              </div>

              {mode === 'paste' && (
                <button onClick={handleParse} className="btn-primary w-full">
                  Parse & Preview
                </button>
              )}
            </>
          )}

          {step === 'categories' && (
            <>
              <p className="text-sm text-muted-foreground">
                These categories are not in your library yet. Create them or map to an existing category.
              </p>
              <div className="space-y-3">
                {unknownCategories.map((raw) => (
                  <div key={raw} className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 rounded-xl border border-border bg-secondary/30">
                    <span className="text-sm font-medium text-foreground sm:w-40 truncate" title={raw}>
                      {raw}
                    </span>
                    <select
                      value={categoryMap[raw] || ''}
                      onChange={(e) =>
                        setCategoryMap((prev) => ({ ...prev, [raw]: e.target.value }))
                      }
                      className="input-field flex-1"
                    >
                      <option value={`__create__:${normalizeCategoryName(raw)}`}>
                        Create &quot;{normalizeCategoryName(raw)}&quot;
                      </option>
                      {allCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          Map to {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <div className="flex gap-3">
                <button onClick={() => setStep('input')} className="btn-secondary flex-1">
                  Back
                </button>
                <button onClick={() => void applyCategoryMappings()} className="btn-primary flex-1">
                  Continue
                </button>
              </div>
            </>
          )}

          {step === 'preview' && (
            <>
              <div className="rounded-xl border border-border overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-secondary/50">
                        <th className="px-3 py-2 text-left font-medium text-muted-foreground">Status</th>
                        <th className="px-3 py-2 text-left font-medium text-muted-foreground">Name</th>
                        <th className="px-3 py-2 text-left font-medium text-muted-foreground">Category</th>
                        <th className="px-3 py-2 text-left font-medium text-muted-foreground">License</th>
                        <th className="px-3 py-2 text-right font-medium text-muted-foreground">Price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsed.map((tool, i) => (
                        <tr key={i} className={`border-t border-border ${!tool.valid ? 'bg-destructive/5' : ''}`}>
                          <td className="px-3 py-2">
                            {tool.valid ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            ) : (
                              <span title={tool.errors.join(', ')}>
                                <AlertCircle className="h-4 w-4 text-destructive" />
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-foreground font-medium">{tool.name || '—'}</td>
                          <td className="px-3 py-2 text-muted-foreground">{tool.category}</td>
                          <td className="px-3 py-2 text-muted-foreground">{tool.license || '—'}</td>
                          <td className="px-3 py-2 text-right text-foreground">${tool.price}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {invalidCount > 0 && (
                <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 rounded-lg p-3">
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>{invalidCount} row{invalidCount !== 1 ? 's' : ''} have errors and will be skipped.</span>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => setStep(unknownCategories.length > 0 ? 'categories' : 'input')}
                  className="btn-secondary flex-1"
                >
                  Back
                </button>
                <button
                  onClick={handleImport}
                  disabled={validCount === 0 || importing}
                  className="btn-primary flex-1 disabled:opacity-50"
                >
                  {importing ? 'Importing...' : `Import ${validCount} Tool${validCount !== 1 ? 's' : ''}`}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
