import { useState } from 'react';
import { User } from 'firebase/auth';
import { LogOut, Menu, X } from 'lucide-react';

export type AppView = 'store' | 'orders' | 'admin';

interface HeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView, sectionId?: string) => void;
  user: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
  authLoading: boolean;
}

export function Header({
  currentView,
  onNavigate,
  user,
  onSignIn,
  onSignOut,
  authLoading,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleMobileNav = (view: AppView, sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigate(view, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#09090B]/95 backdrop-blur-md border-b border-white/8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleMobileNav('store')}
          className="font-display text-xl font-bold tracking-tight text-[#F4F4F5] hover:text-[#00F0A8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          TorvixStore
        </button>

        {/* Zone 2: Public single-line text navigation links (Desktop) */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-zinc-400">
          <button
            type="button"
            onClick={() => onNavigate('store', 'catalogo')}
            className={`py-1 border-b transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'store'
                ? 'text-[#F4F4F5] border-[#00F0A8]'
                : 'border-transparent hover:text-[#F4F4F5] hover:border-white/30'
            }`}
          >
            Catálogo
          </button>
          <button
            type="button"
            onClick={() => onNavigate('store', 'como-funciona')}
            className="py-1 border-b border-transparent hover:text-[#F4F4F5] hover:border-white/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cómo Funciona
          </button>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className={`py-1 border-b transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'orders'
                ? 'text-[#F4F4F5] border-[#00F0A8]'
                : 'border-transparent hover:text-[#F4F4F5] hover:border-white/30'
            }`}
          >
            Mis Pedidos
          </button>
          <button
            type="button"
            onClick={() => onNavigate('store', 'operacion')}
            className="py-1 border-b border-transparent hover:text-[#F4F4F5] hover:border-white/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Pagos en Bs.
          </button>
        </nav>

        {/* Zone 3: 1 primary action + mobile hamburger toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              title={`Cerrar sesión (${user.email || 'Usuario'})`}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#14141C] border border-white/10 text-xs font-semibold text-zinc-200 hover:border-white/25 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="max-w-[96px] sm:max-w-[130px] truncate">
                {user.displayName?.split(' ')[0] || user.email?.split('@')[0] || 'Cuenta'}
              </span>
              <LogOut className="w-3.5 h-3.5 text-zinc-400" />
            </button>
          ) : (
            <button
              type="button"
              disabled={authLoading}
              onClick={onSignIn}
              className="px-4 py-2 rounded-lg bg-[#00F0A8] text-[#09090B] text-xs font-bold hover:bg-[#00d897] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {authLoading ? 'Conectando...' : 'Iniciar Sesión'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden p-2 rounded-lg bg-[#14141C] border border-white/10 text-zinc-200 hover:text-white hover:border-white/25 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Collapsible mobile hamburger drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Navegación móvil"
          className="md:hidden border-t border-white/8 bg-[#0E0E13] px-4 py-3 space-y-1"
        >
          <button
            type="button"
            onClick={() => handleMobileNav('store', 'catalogo')}
            className={`w-full text-left px-3 py-3 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              currentView === 'store'
                ? 'bg-[#00F0A8]/10 text-[#00F0A8]'
                : 'text-zinc-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            Catálogo
          </button>
          <button
            type="button"
            onClick={() => handleMobileNav('store', 'como-funciona')}
            className="w-full text-left px-3 py-3 rounded-lg text-sm font-medium text-zinc-300 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
          >
            Cómo Funciona
          </button>
          <button
            type="button"
            onClick={() => handleMobileNav('orders')}
            className={`w-full text-left px-3 py-3 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              currentView === 'orders'
                ? 'bg-[#00F0A8]/10 text-[#00F0A8]'
                : 'text-zinc-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            Mis Pedidos
          </button>
          <button
            type="button"
            onClick={() => handleMobileNav('store', 'operacion')}
            className="w-full text-left px-3 py-3 rounded-lg text-sm font-medium text-zinc-300 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
          >
            Pagos en Bs.
          </button>
        </nav>
      )}
    </header>
  );
}
