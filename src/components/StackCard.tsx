import { Stack } from '@/types/team';
import { Tool } from '@/types/tool';
import { toolBelongsToStack } from '@/lib/stacks';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Layers, Package, DollarSign, ArrowRight, Star } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface StackCardProps {
  stack: Stack;
  allStacks: Stack[];
  tools: Tool[];
  isActive: boolean;
  onOpen: () => void;
}

export function StackCard({ stack, allStacks, tools, isActive, onOpen }: StackCardProps) {
  const stackTools = tools.filter((t) => toolBelongsToStack(t.stackId, stack.id, allStacks));
  const toolCount = stackTools.length;
  const totalValue = stackTools.reduce((sum, t) => sum + (Number(t.price) || 0), 0);
  const lastUsed = stackTools
    .map((t) => t.lastUsed)
    .filter(Boolean)
    .sort()
    .reverse()[0];

  return (
    <div
      className={`group relative flex flex-col rounded-xl border bg-card p-6 transition-all hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 animate-fade-in ${
        isActive ? 'border-primary ring-1 ring-primary/20' : 'border-border'
      }`}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Layers className="h-5 w-5" />
        </div>
        <div className="flex flex-wrap gap-1.5 justify-end">
          {stack.isDefault && (
            <Badge variant="secondary" className="text-xs">
              Default
            </Badge>
          )}
          {isActive && (
            <Badge className="text-xs gap-1">
              <Star className="h-3 w-3" />
              Active
            </Badge>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-2 mb-5">
        <h3 className="text-lg font-semibold text-foreground line-clamp-1">{stack.name}</h3>
        <p className="text-sm text-muted-foreground line-clamp-2 min-h-[2.5rem]">
          {stack.description || 'Your tool collection for this workspace.'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-5 text-sm">
        <div className="rounded-lg bg-secondary/50 p-3">
          <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
            <Package className="h-3.5 w-3.5" />
            Tools
          </div>
          <p className="text-xl font-bold">{toolCount}</p>
        </div>
        <div className="rounded-lg bg-secondary/50 p-3">
          <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
            <DollarSign className="h-3.5 w-3.5" />
            Value
          </div>
          <p className="text-xl font-bold">${totalValue.toLocaleString()}</p>
        </div>
      </div>

      <p className="text-xs text-muted-foreground mb-4">
        {lastUsed
          ? `Last activity ${formatDistanceToNow(new Date(lastUsed), { addSuffix: true })}`
          : toolCount > 0
            ? 'No usage logged yet'
            : 'No tools yet'}
      </p>

      <Button onClick={onOpen} className="w-full gap-2 group-hover:gap-3 transition-all">
        Open stack
        <ArrowRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
