import { Link } from 'react-router-dom';
import { Check, Crown, Package, Star, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useAuth } from '@/contexts/AuthContext';
import { Layout } from '@/components/Layout';
import { useState } from 'react';
import { PLANS, type Plan } from '@/lib/plans';
import { useTier } from '@/hooks/useTier';



const faqs = [
  {
    question: "Is it really a one-time payment?",
    answer: "Paid plans are one-time: you pay once and get access to the features in your plan forever. No hidden fees or recurring subscriptions. The Free plan is $0 forever for up to 5 tools."
  },
  {
    question: "Can I upgrade later?",
    answer: "Yes! Each plan is activated by redeeming a unique code. You can redeem a higher-tier code at any time to unlock more features."
  },
  {
    question: "What happens if I exceed my tool limit?",
    answer: "Free includes 5 tools and Starter includes 25. At your limit, redeem a higher-tier code to add more. All your existing tools and data remain safe — nothing is deleted."
  },
  {
    question: "Is there a free trial?",
    answer: "Yes! Redeem a trial code (SV-TRL-…) for 7 days of Pro access — unlimited tools and advanced insights. When you're ready, redeem an LTD code to keep lifetime access. One trial per account."
  }
];

function PricingContent() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const { user } = useAuth();
  const { planId, isOnTrial, hasLifetimePlan } = useTier();

  const isCurrent = (plan: Plan) => !!user && planId === plan.id;
  const ctaFor = (plan: Plan): { label: string; link: string; disabled?: boolean } => {
    if (user) {
      if (isCurrent(plan)) {
        return {
          label: isOnTrial && plan.id === 'pro' ? 'Current plan (trial)' : 'Current plan',
          link: '/dashboard',
          disabled: true,
        };
      }
      if (plan.id === 'free') return { label: 'Go to dashboard', link: '/dashboard' };
      return { label: `Redeem a ${plan.name} code`, link: '/settings?tab=billing' };
    }
    if (plan.id === 'free') return { label: plan.buttonText, link: '/auth' };
    return { label: plan.buttonText, link: `/auth?plan=${plan.id}` };
  };

  return (
    <div className="space-y-20">
      <div className="text-center">
        <Badge variant="secondary" className="mb-4 py-1 px-4">
          Pricing Plans
        </Badge>
        <h1 className="text-4xl sm:text-5xl font-bold mb-6">
          Simple, <span className="text-gradient">Lifetime</span> Pricing
        </h1>
        <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
          Start free with 5 tools. Paid plans are one-time — pay once, use forever.
          {user && !hasLifetimePlan && !isOnTrial ? ' You are on the Free plan.' : ''}
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 max-w-7xl mx-auto">
        {PLANS.map((plan) => {
          const cta = ctaFor(plan);
          return (
          <Card key={plan.id} className={`relative flex flex-col ${plan.popular ? 'border-primary shadow-lg shadow-primary/10' : ''} ${isCurrent(plan) ? 'ring-2 ring-primary' : ''}`}>
            {plan.popular && !isCurrent(plan) && (
              <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                <Badge className="bg-primary text-primary-foreground px-4 py-1">Most Popular</Badge>
              </div>
            )}
            {isCurrent(plan) && (
              <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                <Badge className="px-4 py-1">{isOnTrial && plan.id === 'pro' ? 'Trial' : 'Current plan'}</Badge>
              </div>
            )}
            <CardHeader>
              <CardTitle className="text-2xl">{plan.name}</CardTitle>
              <CardDescription>{plan.description}</CardDescription>
            </CardHeader>
            <CardContent className="flex-grow">
              <div className="mb-6">
                <span className="text-4xl font-bold">{plan.priceLabel}</span>
                <span className="text-muted-foreground ml-2 text-sm font-normal">{plan.billingLabel}</span>
              </div>
              <ul className="space-y-4">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sm">
                    <div className="mt-1 bg-primary/10 rounded-full p-0.5">
                      <Check className="h-3 w-3 text-primary" />
                    </div>
                    {feature}
                  </li>
                ))}
              </ul>
            </CardContent>
            <div className="p-6 pt-0 mt-auto">
              {cta.disabled ? (
                <Button className="w-full gap-2" variant="secondary" disabled>
                  {cta.label}
                </Button>
              ) : (
                <Link to={cta.link}>
                  <Button className="w-full gap-2" variant={plan.popular ? 'default' : 'outline'}>
                    {plan.id === 'agency' && <Crown className="h-4 w-4" />}
                    {cta.label}
                  </Button>
                </Link>
              )}
            </div>
          </Card>
          );
        })}
      </div>

      <div className="max-w-3xl mx-auto text-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-secondary text-sm font-medium mb-6">
          <Star className="h-4 w-4 text-warning fill-warning" />
          Join 2,000+ LTD collectors
        </div>
        <h2 className="text-3xl font-bold mb-12">Frequently Asked Questions</h2>
        <div className="space-y-4 text-left">
          {faqs.map((faq, index) => (
            <div
              key={index}
              className="border border-border rounded-xl overflow-hidden transition-colors hover:border-primary/50"
            >
              <button
                onClick={() => setOpenFaq(openFaq === index ? null : index)}
                className="w-full flex items-center justify-between p-5 text-left"
              >
                <span className="font-medium pr-4">{faq.question}</span>
                <ChevronDown
                  className={`h-5 w-5 text-muted-foreground shrink-0 transition-transform ${
                    openFaq === index ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openFaq === index && (
                <div className="px-5 pb-5">
                  <p className="text-muted-foreground">{faq.answer}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Pricing() {
  const { user } = useAuth();

  if (user) {
    return (
      <Layout>
        <div className="py-8">
          <PricingContent />
        </div>
      </Layout>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-lg bg-primary flex items-center justify-center">
              <Package className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-bold text-xl">StackVault</span>
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link to="/auth">
              <Button variant="ghost" className="hidden sm:inline-flex">Login</Button>
            </Link>
            <Link to="/auth">
              <Button>Get Started</Button>
            </Link>
          </div>
        </div>
      </nav>

      <main className="pt-32 pb-20 px-4">
        <div className="container mx-auto">
          <PricingContent />
        </div>
      </main>

      <footer className="py-12 px-4 border-t border-border">
        <div className="container mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                <Package className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="font-bold">StackVault</span>
            </div>
            <div className="flex gap-8 text-sm text-muted-foreground">
              <Link to="/" className="hover:text-foreground">Home</Link>
              <Link to="/auth" className="hover:text-foreground">Login</Link>
              <Link to="/auth" className="hover:text-foreground">Get Started</Link>
            </div>
            <p className="text-sm text-muted-foreground">
              © {new Date().getFullYear()} StackVault. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
