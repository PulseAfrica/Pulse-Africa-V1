import React, { useState } from 'react';
import { useClerk, useUser } from '@clerk/react';
import { Link, useLocation } from 'wouter';
import { LayoutDashboard, FileText, Video, Radio, MonitorPlay, Users, MessageSquare, ShieldAlert, BarChart3, CreditCard, Settings, LogOut, Search, Bell, Menu, X, LockKeyhole } from 'lucide-react';

type StudioRole = 'Administrateur' | 'Éditeur' | 'Journaliste' | 'Modérateur';

export default function StudioLayout({ children, role }: { children: React.ReactNode; role: StudioRole }) {
  const [location] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { signOut } = useClerk();
  const { user } = useUser();

  const menu = [
    { label: 'Tableau de bord', path: '/studio', icon: LayoutDashboard, roles: ['Administrateur', 'Éditeur', 'Journaliste', 'Modérateur'] },
    { label: 'Articles', path: '/studio/articles', icon: FileText, roles: ['Administrateur', 'Éditeur', 'Journaliste'] },
    { label: 'Vidéos', path: '/studio/videos', icon: Video, roles: ['Administrateur', 'Éditeur', 'Journaliste'] },
    { label: 'Live', path: '/studio/live', icon: Radio, roles: ['Administrateur', 'Éditeur'] },
    { label: 'Émissions', path: '/studio/emissions', icon: MonitorPlay, roles: ['Administrateur', 'Éditeur'] },
    { label: 'Utilisateurs', path: '/studio/utilisateurs', icon: Users, roles: ['Administrateur'] },
    { label: 'Commentaires', path: '/studio/commentaires', icon: MessageSquare, roles: ['Administrateur', 'Modérateur'] },
    { label: 'Modération', path: '/studio/moderation', icon: ShieldAlert, roles: ['Administrateur', 'Modérateur'] },
    { label: 'Analytics', path: '/studio/analytics', icon: BarChart3, roles: ['Administrateur', 'Éditeur'] },
    { label: 'Monétisation', path: '/studio/monetisation', icon: CreditCard, roles: ['Administrateur'] },
    { label: 'Paramètres', path: '/studio/parametres', icon: Settings, roles: ['Administrateur'] },
    { label: 'Sécurité', path: '/studio/securite', icon: LockKeyhole, roles: ['Administrateur'] },
  ];
  const visibleMenu = menu.filter((item) => item.roles.includes(role));
  const displayName = user?.fullName || user?.primaryEmailAddress?.emailAddress || 'Compte Studio';
  const avatarLabel = displayName.trim().slice(0, 1).toUpperCase() || 'P';

  return (
      <div className="flex min-h-screen w-full min-w-0 bg-black text-foreground">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 w-64 border-r border-border bg-card flex flex-col fixed h-full z-30 transition-transform duration-200`}>
        <div className="h-16 flex items-center px-6 border-b border-border">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-primary font-black text-xl tracking-tighter">PULSE</span>
            <span className="text-foreground font-bold text-lg tracking-tighter">STUDIO</span>
          </Link>
          <button className="ml-auto md:hidden text-muted-foreground" onClick={() => setSidebarOpen(false)} aria-label="Fermer le menu Studio"><X size={19} /></button>
        </div>
        
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {visibleMenu.map(item => (
            <Link 
              key={item.path} 
              href={item.path}
              aria-current={location === item.path ? 'page' : undefined}
              className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                location === item.path ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
                onClick={() => setSidebarOpen(false)}
            >
              <item.icon size={18} />
              {item.label}
            </Link>
          ))}
        </div>

        <div className="p-4 border-t border-border">
          <button
            type="button"
            onClick={() => void signOut({ redirectUrl: '/sign-in' })}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <LogOut size={18} />
            Se déconnecter
          </button>
        </div>
      </aside>

      {/* Main Content */}
      {sidebarOpen && <button className="fixed inset-0 z-20 bg-black/60 md:hidden" onClick={() => setSidebarOpen(false)} aria-label="Fermer le menu Studio" />}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col bg-background md:ml-64">
        {/* Studio Header */}
        <header className="sticky top-0 z-10 flex h-16 min-w-0 items-center justify-between gap-4 border-b border-border bg-card/50 px-4 backdrop-blur md:px-8">
          <div className="relative flex min-w-0 w-full max-w-md items-center gap-3">
            <button className="md:hidden text-muted-foreground" onClick={() => setSidebarOpen(true)} aria-label="Ouvrir le menu Studio"><Menu size={21} /></button>
            <Search size={16} className="absolute left-3 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Rechercher dans le studio..." 
              className="w-full min-w-0 rounded-md border border-border bg-muted/50 py-1.5 pl-9 pr-4 text-sm focus:border-primary focus:outline-none"
            />
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <button className="relative text-muted-foreground hover:text-foreground">
              <Bell size={20} />
              <span className="absolute -top-1 -right-1 h-3 w-3 bg-primary rounded-full border-2 border-card"></span>
            </button>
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
