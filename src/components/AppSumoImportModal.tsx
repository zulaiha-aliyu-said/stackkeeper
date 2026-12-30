import { X, Download, Puzzle, KeyRound, MousePointerClick, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

interface AppSumoImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const steps = [
  {
    icon: Puzzle,
    title: 'Install the Guardian extension',
    body: 'Download the extension ZIP from the Extension page and load it in Chrome (Developer Mode → Load unpacked). A Chrome Web Store listing is on the way.',
  },
  {
    icon: KeyRound,
    title: 'Connect your account',
    body: 'On the Extension page, generate a connection token (Pro plan) and paste it into the Guardian popup.',
  },
  {
    icon: MousePointerClick,
    title: 'Import from AppSumo',
    body: 'Open your AppSumo account → Products page and click "Import to StackVault". Nothing is read until you click. Duplicates are skipped and your plan tool limit is respected.',
  },
];

export function AppSumoImportModal({ isOpen, onClose }: AppSumoImportModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg bg-card border border-border rounded-2xl shadow-2xl p-8 m-4">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3 mb-2">
          <Download className="h-6 w-6 text-primary" />
          <h2 className="text-xl font-bold">Import from AppSumo</h2>
        </div>
        <p className="text-sm text-muted-foreground mb-6">
          Bring your AppSumo purchases into your vault in one click, using the
          StackVault Guardian browser extension.
        </p>

        <ol className="space-y-5 mb-8">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                <step.icon className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium text-sm">
                  {i + 1}. {step.title}
                </p>
                <p className="text-sm text-muted-foreground mt-1">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="flex flex-col sm:flex-row gap-3">
          <Button asChild className="flex-1">
            <Link to="/extension">Go to Extension page</Link>
          </Button>
          <Button variant="outline" asChild className="flex-1">
            <a href="https://appsumo.com/account/products/" target="_blank" rel="noreferrer">
              Open AppSumo Products
              <ExternalLink className="h-4 w-4 ml-2" />
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}
