import { Link } from 'react-router-dom';
import { Package, ArrowLeft } from 'lucide-react';

const sections = [
  {
    title: 'The service',
    body: 'StackVault is a tracker for lifetime-deal software purchases. It helps you organise tools you own, watch refund deadlines, spot duplicates, and track usage. StackVault is not the seller of the tools you track, and we cannot guarantee any third-party tool, marketplace, or refund.',
  },
  {
    title: 'Plans and payment',
    body: 'StackVault offers a free plan and one-time lifetime plans (Starter, Pro, Agency) activated by redeeming a code. "Lifetime" means the lifetime of the StackVault service. Plan features and limits are listed on the Pricing page. A 7-day Pro trial may be available by trial code, one per account.',
  },
  {
    title: 'Your account',
    body: 'You are responsible for your account credentials and for the accuracy of the data you add or import. Keep your connection tokens private; anyone with a token can sync data to your account until you disconnect or regenerate it.',
  },
  {
    title: 'Acceptable use',
    body: 'Do not misuse the service: no attempting to access other accounts, no abuse of the import or sync endpoints, and no using StackVault to infringe the terms of marketplaces you import from. The extension only imports data from your own accounts, at your click.',
  },
  {
    title: 'Your data',
    body: 'Your vault data is yours. You can export it anytime and delete your account from Settings. See the Privacy Policy for how data is handled.',
  },
  {
    title: 'Availability and liability',
    body: 'StackVault is provided "as is". We work to keep it available and your data safe, but we cannot promise uninterrupted service. To the extent permitted by law, we are not liable for losses from missed refund deadlines, third-party tool shutdowns, or decisions made based on StackVault insights.',
  },
  {
    title: 'Changes',
    body: 'We may update these terms as the product evolves. Material changes will be reflected on this page with a new "last updated" date.',
  },
  {
    title: 'Contact',
    body: 'Questions about these terms: support@stackvault.app.',
  },
];

export default function Terms() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="border-b border-border/50">
        <div className="container mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-lg bg-primary flex items-center justify-center">
              <Package className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-bold text-xl">StackVault</span>
          </Link>
          <Link to="/privacy" className="text-sm text-muted-foreground hover:text-foreground">
            Privacy Policy
          </Link>
        </div>
      </nav>

      <main className="container mx-auto px-4 py-16 max-w-3xl">
        <h1 className="text-4xl font-bold mb-2">Terms of Service</h1>
        <p className="text-muted-foreground mb-12">Last updated: December 2026</p>

        <div className="space-y-10">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-xl font-semibold mb-3">{section.title}</h2>
              <p className="text-muted-foreground leading-relaxed">{section.body}</p>
            </section>
          ))}
        </div>

        <Link to="/" className="inline-flex items-center gap-2 mt-16 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>
      </main>
    </div>
  );
}
