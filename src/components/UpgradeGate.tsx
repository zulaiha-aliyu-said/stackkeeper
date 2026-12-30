import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getPlan, type PlanId } from '@/lib/plans';

interface UpgradeGateProps {
  /** Feature being locked, e.g. "Analytics". */
  feature: string;
  /** Lowest plan that unlocks it. */
  requiredPlan: Exclude<PlanId, 'free'>;
  description?: string;
}

/**
 * Shown instead of a locked feature. Never a dead page: it names the plan
 * that unlocks the feature, its one-time price, and where to redeem a code.
 */
export function UpgradeGate({ feature, requiredPlan, description }: UpgradeGateProps) {
  const plan = getPlan(requiredPlan);
  return (
    <div className="p-6">
      <Card className="max-w-lg mx-auto">
        <CardHeader className="text-center">
          <Lock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <CardTitle>{feature} — {plan.name} plan</CardTitle>
          <CardDescription>
            {description ??
              `${feature} is included in the ${plan.name} plan (${plan.priceLabel} ${plan.billingLabel}). ` +
                'Redeem a code in Settings → Billing to unlock it.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button asChild>
            <Link to="/settings?tab=billing">Redeem a code</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/pricing">See plans</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
