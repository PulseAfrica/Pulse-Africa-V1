import React, { useEffect, useRef, useState } from 'react';
import { useClerk, useUser } from '@clerk/react';
import { Link, useLocation } from 'wouter';
import { LayoutDashboard, FileText, Video, Radio, MonitorPlay, Users, MessageSquare, ShieldAlert, BarChart3, CreditCard, Settings, LogOut, Menu, X, LockKeyhole, type LucideIcon } from 'lucide-react';
import { STUDIO_SECTIONS, type StudioRole, type StudioSectionKey } from './studioRoutes';

export default function StudioLayout({ children, role }: { children: React.ReactNode; role: StudioRole }) {
  const [location] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia('(min-width: 768px)').matches);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { signOut } = useClerk();
  const { user } = useUser();

  const icons: Record<StudioSectionKey, LucideIcon> = {
    dashboard: LayoutDashboard,
    articles: FileText,
    videos: Video,
    live: Radio,
    shows: MonitorPlay,
    users: Users,
    comments: MessageSquare,
    moderation: ShieldAlert,
    analytics: BarChart3,
    monetization: CreditCard,
    settings: Settings,
    security: LockKeyhole,
  };
  const menu = STUDIO_SECTIONS.map((section) => ({
    ...section,
    icon: icons[section.key],
  }));
  const visibleMenu = menu.filter((item) => item.roles.includes(role));
  const displayName = user?.fullName || user?.primaryEmailAddress?.emailAddress || 'Compte Studio';
  const avatarLabel = displayName.trim().slice(0, 1).toUpperCase() || 'P';
  const currentSection = STUDIO_SECTIONS.find((section) => section.path === location);

  const closeSidebar = () => {
    setSidebarOpen(false);
    if (!isDesktop) window.requestAnimationFrame(() => menuButtonRef.current?.focus());
  };

  useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)');
    const syncViewport = () => setIsDesktop(query.matches);
    syncViewport();
    query.addEventListener('change', syncViewport);
    return () => query.removeEventListener('change', syncViewport);
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeSidebar();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [sidebarOpen, isDesktop]);

  return (
      <div className="flex min-h-screen w-full min-w-0 bg-black text-foreground">
      {/* Sidebar */}
      <aside id="studio-navigation" aria-hidden={!isDesktop && !sidebarOpen} aria-label="Navigation Studio" className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 w-64 border-r border-border bg-card flex flex-col fixed h-full z-30 transition-transform duration-200`}>
        <div className="h-16 flex items-center px-6 border-b border-border">
          <Link href="~/" className="flex items-center gap-2">
            <span className="text-primary font-black text-xl tracking-tighter">PULSE</span>
            <span className="text-foreground font-bold text-lg tracking-tighter">STUDIO</span>
          </Link>
          <button type="button" className="ml-auto md:hidden text-muted-foreground" onClick={closeSidebar} aria-label="Fermer le menu Studio"><X size={19} /></button>
        </div>
        
        <nav aria-label="Sections Studio" className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {visibleMenu.map(item => (
            <Link 
              key={item.path} 
              href={item.path}
              aria-current={location === item.path ? 'page' : undefined}
              tabIndex={!isDesktop && !sidebarOpen ? -1 : undefined}
              className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                location === item.path ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
              onClick={closeSidebar}
            >
              <item.icon size={18} />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-border">
          <button
            type="button"
            onClick={() => void signOut({ redirectUrl: '/sign-in' })}
            tabIndex={!isDesktop && !sidebarOpen ? -1 : undefined}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <LogOut size={18} />
            Se déconnecter
          </button>
        </div>
      </aside>

      {/* Main Content */}
      {sidebarOpen && <button type="button" className="fixed inset-0 z-20 bg-black/60 md:hidden" onClick={closeSidebar} aria-label="Fermer le menu Studio" />}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col bg-background md:ml-64">
        {/* Studio Header */}
        <header className="sticky top-0 z-10 flex h-16 min-w-0 items-center justify-between gap-4 border-b border-border bg-card/50 px-4 backdrop-blur md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button ref={menuButtonRef} type="button" className="md:hidden text-muted-foreground" onClick={() => setSidebarOpen(true)} aria-label="Ouvrir le menu Studio" aria-expanded={sidebarOpen} aria-controls="studio-navigation"><Menu size={21} /></button>
            <p className="truncate text-sm text-muted-foreground" aria-live="polite">
              Pulse Africa <span className="px-1 text-border">/</span>
              <span className="font-semibold text-foreground">{currentSection?.label ?? 'Studio'}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full border border-primary/50 bg-primary/20 text-sm font-bold text-primary"
              title={`${displayName} — ${role}`}
              aria-label={`${displayName}, rôle ${role}`}
            >
              {avatarLabel}
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
