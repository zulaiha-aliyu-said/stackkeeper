import { ReactNode, useState, useCallback, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Library, BarChart3, Vault, Command, Chrome, Clock, Network, Swords, Settings, CreditCard, LogOut, Menu, X, Mail, Map, VenetianMask, Layers, Plus, MoreHorizontal, Search } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { CommandPalette } from '@/components/CommandPalette';
import { KeyboardShortcutsModal } from '@/components/KeyboardShortcutsModal';
import { AddToolModal } from '@/components/AddToolModal';
import { ToolDetailModal } from '@/components/ToolDetailModal';
import { ShareStackModal } from '@/components/ShareStackModal';
import { ModeSwitcher } from '@/components/ModeSwitcher';
import { VaultAssistant } from '@/components/VaultAssistant';
import { useTools } from '@/hooks/useTools';
import { useTheme } from '@/hooks/useTheme';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useBranding } from '@/hooks/useBranding';
import { useTier } from '@/hooks/useTier';
import { useInterfaceMode } from '@/hooks/useInterfaceMode';
import { useSocialSettings } from '@/hooks/useSocialSettings';
import { useAuth } from '@/contexts/AuthContext';
import { Tool } from '@/types/tool';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { TrialBanner, TrialUpgradeNudges } from '@/components/TrialBanner';

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const { tools, addTool, updateTool, deleteTool, markAsUsed, exportToCSV, totalInvestment, stackScore, getAllTags } = useTools();
  const { theme, toggleTheme } = useTheme();
  const { branding, canCustomizeBranding } = useBranding();
  const { isAgency } = useTier();
  const { isSimpleMode } = useInterfaceMode();
  const { enableBattles } = useSocialSettings();
  const { user, logout, isImpersonating, impersonation, stopImpersonating } = useAuth();
  const [exitingImpersonation, setExitingImpersonation] = useState(false);

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [selectedTool, setSelectedTool] = useState<Tool | null>(null);
  const [editTool, setEditTool] = useState<Tool | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const handleExport = useCallback(() => {
    if (tools.length === 0) {
      toast.error('No tools to export');
      return;
    }
    exportToCSV();
    toast.success('Tools exported to CSV');
  }, [tools.length, exportToCSV]);

  useKeyboardShortcuts({
    onOpenCommandPalette: () => setIsCommandPaletteOpen(true),
    onAddTool: () => setIsAddModalOpen(true),
    onExport: handleExport,
    onShare: () => setIsShareModalOpen(true),
    onToggleTheme: toggleTheme,
    onShowShortcuts: () => setIsShortcutsOpen(true),
  });

  // All available nav links
  const allNavLinks = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, mode: 'all' as const },
    { path: '/library', label: 'Tool Library', icon: Library, mode: 'all' as const },
    { path: '/stacks', label: 'Stacks', icon: Layers, mode: 'all' as const },
    { path: '/analytics', label: 'Analytics', icon: BarChart3, mode: 'power' as const },
    { path: '/insights', label: 'Insights', icon: Clock, mode: 'power' as const },
    { path: '/network', label: 'Network', icon: Network, mode: 'power' as const },
    { path: '/battles', label: 'Battles', icon: Swords, mode: 'power' as const, requiresSocial: true },
    { path: '/extension', label: 'Extension', icon: Chrome, mode: 'power' as const },
    { path: '/pricing', label: 'Pricing', icon: CreditCard, mode: 'all' as const },
    { path: '/roadmap', label: 'Roadmap', icon: Map, mode: 'all' as const },
    { path: '/settings', label: 'Settings', icon: Settings, mode: 'all' as const },
    { path: '/contact', label: 'Contact', icon: Mail, mode: 'all' as const },
  ];

  // Filter nav links based on mode and social settings
  const navLinks = useMemo(() => {
    return allNavLinks.filter(link => {
      // Check mode
      if (isSimpleMode && link.mode === 'power') return false;
      // Check social settings for Battles
      if (link.requiresSocial && !enableBattles) return false;
      return true;
    });
  }, [isSimpleMode, enableBattles]);

  // Determine logo and name based on branding
  const showCustomBranding = isAgency && canCustomizeBranding;
  const displayName = showCustomBranding && branding.appName ? branding.appName : 'StackVault';
  const displayLogo = showCustomBranding && branding.logo ? branding.logo : null;

  // Signed-in app pages get native-style mobile chrome (app bar + bottom tabs).
  // Public pages (pricing etc.) keep the website nav.
  const appPaths = ['/dashboard', '/library', '/stacks', '/analytics', '/insights', '/network', '/extension', '/battles', '/battle', '/settings', '/admin'];
  const isAppPage = appPaths.includes(location.pathname) || location.pathname.startsWith('/profile/');
  const pageTitle = allNavLinks.find(l => l.path === location.pathname)?.label
    ?? (location.pathname.startsWith('/profile/') ? 'Profile' : displayName);
  const moreLinks = navLinks.filter(l => !['/dashboard', '/library', '/stacks'].includes(l.path));
  const tabs = [
    { path: '/dashboard', label: 'Home', icon: LayoutDashboard },
    { path: '/library', label: 'Library', icon: Library },
    { path: '/stacks', label: 'Stacks', icon: Layers },
  ];

  return (
    <div className="min-h-screen bg-background">
      <div className="sticky top-0 z-[60]">
        {isImpersonating && (
          <div className="border-b border-amber-500/40 bg-amber-500/15 text-foreground">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-sm">
                <VenetianMask className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  Impersonating{' '}
                  <strong>
                    {impersonation.targetName || impersonation.targetEmail || 'user'}
                  </strong>
                  {impersonation.adminEmail ? (
                    <span className="text-muted-foreground">
                      {' '}
                      · signed in as admin {impersonation.adminEmail}
                    </span>
                  ) : null}
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="h-8 border-amber-500/50"
                disabled={exitingImpersonation}
                onClick={async () => {
                  setExitingImpersonation(true);
                  try {
                    await stopImpersonating();
                  } finally {
                    setExitingImpersonation(false);
                  }
                }}
              >
                {exitingImpersonation ? 'Exiting…' : 'Exit impersonation'}
              </Button>
            </div>
          </div>
        )}
        <TrialBanner />
        {isAppPage && (
          <div className="md:hidden border-b border-border bg-background/90 backdrop-blur-xl" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
            <div className="flex h-14 items-center gap-3 px-4">
              <Link to="/dashboard" className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary text-primary-foreground" aria-label="StackVault home">
                {displayLogo ? <img src={displayLogo} alt="" className="h-5 w-5 object-contain" /> : <Vault className="h-5 w-5" />}
              </Link>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-bold leading-tight text-foreground">{pageTitle}</p>
                <p className="truncate text-xs leading-tight text-muted-foreground">{displayName}</p>
              </div>
              <button onClick={() => setIsCommandPaletteOpen(true)} aria-label="Search" className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-muted-foreground active:scale-95 transition-transform">
                <Search className="h-5 w-5" />
              </button>
              <Link to="/settings" aria-label="Settings" className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-sm font-bold uppercase text-primary active:scale-95 transition-transform">
                {(user?.email?.[0] ?? 'S')}
              </Link>
            </div>
          </div>
        )}
        <nav className={`border-b border-border bg-background/80 backdrop-blur-xl ${isAppPage ? 'hidden md:block' : ''}`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-3 group">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors overflow-hidden">
                {displayLogo ? (
                  <img src={displayLogo} alt="Logo" className="h-5 w-5 object-contain" />
                ) : (
                  <Vault className="h-5 w-5 text-primary" />
                )}
              </div>
              <span className="text-xl font-bold text-foreground">{displayName}</span>
            </Link>

            {/* Desktop nav links */}
            <div className="hidden lg:flex items-center gap-1">
              {navLinks.map(({ path, label, icon: Icon }) => (
                <Link
                  key={path}
                  to={path}
                  className={location.pathname === path ? 'nav-link-active' : 'nav-link'}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </span>
                </Link>
              ))}
            </div>

            {/* Desktop right actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsCommandPaletteOpen(true)}
                className="hidden sm:flex items-center gap-2 h-9 px-3 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-sm text-muted-foreground"
              >
                <Command className="h-4 w-4" />
                <span className="hidden md:inline">Search...</span>
                <kbd className="hidden lg:inline-flex h-5 items-center gap-1 rounded border border-border bg-muted px-1.5 font-mono text-[10px]">
                  ⌘K
                </kbd>
              </button>
              <div className="hidden sm:flex items-center gap-2">
                <ModeSwitcher />
                <ThemeToggle />
                {user && (
                  <button
                    onClick={logout}
                    className="flex items-center gap-2 h-9 px-3 rounded-lg bg-secondary hover:bg-destructive/10 hover:text-destructive transition-colors text-sm text-muted-foreground"
                    title="Logout"
                  >
                    <LogOut className="h-4 w-4" />
                    <span className="hidden md:inline">Logout</span>
                  </button>
                )}
              </div>

              {/* Mobile hamburger */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden flex items-center justify-center h-9 w-9 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-muted-foreground"
                aria-label="Toggle menu"
              >
                {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile drawer */}
        {isMobileMenuOpen && (
          <div className="lg:hidden border-t border-border bg-background/95 backdrop-blur-xl animate-in slide-in-from-top-2 duration-200">
            <div className="mx-auto max-w-7xl px-4 py-4 space-y-1">
              {navLinks.map(({ path, label, icon: Icon }) => (
                <Link
                  key={path}
                  to={path}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                    location.pathname === path
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              ))}

              {/* Mobile-only actions */}
              <div className="border-t border-border pt-3 mt-3 flex items-center gap-2 px-4">
                <ModeSwitcher />
                <ThemeToggle />
                {user && (
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      logout();
                    }}
                    className="flex items-center gap-2 h-9 px-3 rounded-lg bg-secondary hover:bg-destructive/10 hover:text-destructive transition-colors text-sm text-muted-foreground"
                  >
                    <LogOut className="h-4 w-4" />
                    Logout
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </nav>
      </div>

      <TrialUpgradeNudges />

      <main key={location.pathname} className="page-enter mx-auto max-w-7xl px-4 py-5 pb-28 sm:px-6 md:py-8 md:pb-8 lg:px-8">
        {children}
      </main>

      {/* Mobile bottom tab bar — app pages only, native-app style */}
      {isAppPage && (
        <>
          {isMoreOpen && (
            <div className="fixed inset-0 z-[70] md:hidden" role="dialog" aria-label="More">
              <button aria-label="Close menu" className="absolute inset-0 bg-black/50" onClick={() => setIsMoreOpen(false)} />
              <div className="absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto rounded-t-3xl bg-background p-4 pb-8 shadow-2xl animate-in slide-in-from-bottom duration-200" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 2rem)' }}>
                <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-muted" />
                <div className="grid grid-cols-4 gap-2">
                  {moreLinks.map(({ path, label, icon: Icon }) => (
                    <Link key={path} to={path} onClick={() => setIsMoreOpen(false)}
                      className={`flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-2xl px-1 py-3 text-center text-xs font-medium active:scale-95 transition-transform ${location.pathname === path ? 'bg-primary/10 text-primary' : 'bg-secondary/60 text-muted-foreground'}`}>
                      <Icon className="h-6 w-6" />
                      <span className="leading-tight">{label}</span>
                    </Link>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-2 border-t border-border pt-4">
                  <ModeSwitcher />
                  <ThemeToggle />
                  {user && (
                    <button onClick={() => { setIsMoreOpen(false); logout(); }} className="ml-auto flex min-h-[44px] items-center gap-2 rounded-xl bg-secondary px-4 text-sm text-muted-foreground active:scale-95 transition-transform">
                      <LogOut className="h-4 w-4" /> Logout
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
          <nav aria-label="App" className="fixed inset-x-0 bottom-0 z-[65] border-t border-border bg-background/95 backdrop-blur-xl md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
            <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2">
              {tabs.slice(0, 2).map(({ path, label, icon: Icon }) => (
                <Link key={path} to={path} aria-current={location.pathname === path ? 'page' : undefined}
                  className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-medium active:scale-95 transition-transform ${location.pathname === path ? 'text-primary' : 'text-muted-foreground'}`}>
                  <span className={`flex h-8 w-14 items-center justify-center rounded-full ${location.pathname === path ? 'bg-primary/15' : ''}`}><Icon className="h-6 w-6" /></span>
                  {label}
                </Link>
              ))}
              <div className="flex justify-center pb-1">
                <button onClick={() => setIsAddModalOpen(true)} aria-label="Add tool" className="flex h-14 w-14 -translate-y-3 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 active:scale-95 transition-transform">
                  <Plus className="h-7 w-7" />
                </button>
              </div>
              <Link to="/stacks" aria-current={location.pathname === '/stacks' ? 'page' : undefined}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-medium active:scale-95 transition-transform ${location.pathname === '/stacks' ? 'text-primary' : 'text-muted-foreground'}`}>
                <span className={`flex h-8 w-14 items-center justify-center rounded-full ${location.pathname === '/stacks' ? 'bg-primary/15' : ''}`}><Layers className="h-6 w-6" /></span>
                Stacks
              </Link>
              <button onClick={() => setIsMoreOpen(true)} aria-label="More pages"
                className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-medium active:scale-95 transition-transform ${moreLinks.some(l => l.path === location.pathname) ? 'text-primary' : 'text-muted-foreground'}`}>
                <span className={`flex h-8 w-14 items-center justify-center rounded-full ${moreLinks.some(l => l.path === location.pathname) ? 'bg-primary/15' : ''}`}><MoreHorizontal className="h-6 w-6" /></span>
                More
              </button>
            </div>
          </nav>
        </>
      )}

      {/* Global Command Palette */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        tools={tools}
        onAddTool={() => setIsAddModalOpen(true)}
        onExport={handleExport}
        onShare={() => setIsShareModalOpen(true)}
        onViewTool={(tool) => setSelectedTool(tool)}
        onToggleTheme={toggleTheme}
        theme={theme}
        onShowShortcuts={() => setIsShortcutsOpen(true)}
      />

      {/* Keyboard Shortcuts Modal */}
      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

      {/* Global Add Tool Modal */}
      <AddToolModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditTool(null);
        }}
        onAdd={addTool}
        editTool={editTool}
        onUpdate={updateTool}
        existingTags={getAllTags}
      />

      {/* Global Tool Detail Modal */}
      {selectedTool && (
        <ToolDetailModal
          tool={selectedTool}
          isOpen={!!selectedTool}
          onClose={() => setSelectedTool(null)}
          onMarkAsUsed={markAsUsed}
          onEdit={(tool) => {
            setEditTool(tool);
            setIsAddModalOpen(true);
            setSelectedTool(null);
          }}
          onDelete={(id) => {
            deleteTool(id);
            setSelectedTool(null);
          }}
        />
      )}

      {/* Global Share Modal */}
      <ShareStackModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        tools={tools}
        totalInvestment={totalInvestment}
        stackScore={stackScore}
      />

      <VaultAssistant />
    </div>
  );
}
