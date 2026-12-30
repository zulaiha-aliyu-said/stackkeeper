import { Link } from 'react-router-dom';
import { Package, ArrowLeft } from 'lucide-react';

const sections = [
  {
    title: 'What we collect',
    body: 'Your account email address, and the tools you add to your vault yourself — manually, by CSV import, by pasting a purchase email, or by clicking "Import to StackVault" in the Guardian extension on your AppSumo account page. Tool entries can include the name, price, purchase date, platform, notes, tags, and any login details or redemption codes you choose to store.',
  },
  {
    title: 'The Guardian extension',
    body: 'The extension reads your AppSumo purchased products only when you click the import button, and sends them only to your own StackVault account. On deal sites it checks the page category against tools already in your vault to warn about duplicates. Usage tracking is optional: only if you grant host permission in the popup does it match tab domains against tool URLs in your vault and sync usage time to your account. It does not collect your general browsing history.',
  },
  {
    title: 'Connection token',
    body: 'The token that connects the extension to your account is stored in chrome.storage on your own device. Disconnecting in the popup clears it.',
  },
  {
    title: 'What we do not do',
    body: 'We do not sell your data. We do not use your vault contents for advertising. Your tools are visible to you and to team members you invite on an Agency plan.',
  },
  {
    title: 'Export and deletion',
    body: 'You can export your data anytime (CSV from the Library, JSON from Settings → Privacy) and delete your account from Settings → Privacy. Deleting your account removes your vault data from our database.',
  },
  {
    title: 'Where data is stored',
    body: 'Account and vault data are stored in our Supabase database, protected by row-level security so each account can only access its own data.',
  },
  {
    title: 'Contact',
    body: 'Questions about privacy: support@stackvault.app.',
  },
];

export default function Privacy() {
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
          <Link to="/terms" className="text-sm text-muted-foreground hover:text-foreground">
            Terms of Service
          </Link>
        </div>
      </nav>

      <main className="container mx-auto px-4 py-16 max-w-3xl">
        <h1 className="text-4xl font-bold mb-2">Privacy Policy</h1>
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
