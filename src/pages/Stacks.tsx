import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { StackCard } from '@/components/StackCard';
import { EmptyState } from '@/components/EmptyState';
import { useStacks } from '@/hooks/useStacks';
import { useTools } from '@/hooks/useTools';
import { useTier } from '@/hooks/useTier';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Layers, Plus, Loader2, Crown, Lock } from 'lucide-react';
import { toast } from 'sonner';

export default function Stacks() {
  const navigate = useNavigate();
  const {
    stacks,
    activeStackId,
    switchStack,
    createStack,
    canAddStack,
    remainingStacks,
    hasMultipleStacks,
    isLoading: stacksLoading,
  } = useStacks();
  const { allTools, isLoading: toolsLoading } = useTools();
  const { isAgency } = useTier();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');

  const isLoading = stacksLoading || toolsLoading;

  const handleOpenStack = (stackId: string, stackName: string) => {
    switchStack(stackId);
    toast.success(`Switched to "${stackName}"`);
    navigate('/library');
  };

  const handleCreate = () => {
    if (!newName.trim()) {
      toast.error('Stack name is required');
      return;
    }
    const result = createStack(newName.trim(), newDescription.trim());
    if (result.success) {
      setNewName('');
      setNewDescription('');
      setIsCreateOpen(false);
    } else {
      toast.error(result.error || 'Failed to create stack');
    }
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
              <Layers className="h-8 w-8 text-primary" />
              Stacks
            </h1>
            <p className="text-muted-foreground mt-1">
              Your workspaces — jump into any stack to manage its tools
            </p>
          </div>
          {canAddStack && hasMultipleStacks ? (
            <Button onClick={() => setIsCreateOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              New stack
              {remainingStacks < 5 && (
                <Badge variant="secondary" className="ml-1">
                  {remainingStacks} left
                </Badge>
              )}
            </Button>
          ) : !isAgency ? (
            <Button asChild variant="outline" className="gap-2">
              <Link to="/settings?tab=billing">
                <Crown className="h-4 w-4" />
                Upgrade for more stacks
              </Link>
            </Button>
          ) : null}
        </div>

        {!hasMultipleStacks && (
          <Card className="border-primary/30 bg-primary/5">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Lock className="h-4 w-4" />
                Multiple stacks are an Agency feature
              </CardTitle>
              <CardDescription>
                Create separate workspaces for clients, projects, or side ventures. Upgrade to Agency
                for up to 5 stacks.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild size="sm" variant="secondary">
                <Link to="/settings?tab=billing">View plans</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {stacks.length === 0 ? (
          <EmptyState
            title="No stacks yet"
            description="Create your first stack to organize tools by project or client."
            action={
              canAddStack
                ? { label: 'Create stack', onClick: () => setIsCreateOpen(true) }
                : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {stacks.map((stack, index) => (
              <div key={stack.id} style={{ animationDelay: `${index * 50}ms` }}>
                <StackCard
                  stack={stack}
                  allStacks={stacks}
                  tools={allTools}
                  isActive={stack.id === activeStackId}
                  onOpen={() => handleOpenStack(stack.id, stack.name)}
                />
              </div>
            ))}

            {canAddStack && hasMultipleStacks && (
              <button
                type="button"
                onClick={() => setIsCreateOpen(true)}
                className="flex min-h-[280px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 p-6 text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-foreground"
              >
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-secondary">
                  <Plus className="h-6 w-6" />
                </div>
                <span className="font-medium">Create new stack</span>
                <span className="text-sm mt-1">{remainingStacks} remaining</span>
              </button>
            )}
          </div>
        )}
      </div>

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-primary" />
              Create new stack
            </DialogTitle>
            <DialogDescription>
              A stack is a workspace — use one per client, project, or collection.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="stackName">Stack name *</Label>
              <Input
                id="stackName"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Client A, Side Project"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="stackDesc">Description</Label>
              <Textarea
                id="stackDesc"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="What is this stack for?"
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate}>Create stack</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
