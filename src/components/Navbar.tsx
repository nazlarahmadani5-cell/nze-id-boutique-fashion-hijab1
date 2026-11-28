import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, ShoppingBag, User, X } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext.tsx';

export function Navbar() {
  const { user, totalCartItems, setCartOpen, openAuthModal, logout } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (path: string) => location.pathname === path && !location.hash;

  const handleGoCodSpots = () => {
    setMobileMenuOpen(false);
    if (location.pathname === '/') {
      const el = document.getElementById('titik-cod');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    navigate('/#titik-cod');
  };

  const firstName = user?.full_name.split(' ')[0] ?? '';

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-sm border-b border-[#E7E5E4]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Brand wordmark + primary storefront links */}
        <div className="flex items-center gap-8 min-w-0">
          <Link
            to="/"
            className="font-editorial text-2xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
          >
            NZE ID
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E]">
            <Link
              to="/"
              className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                isActive('/')
                  ? 'text-[#1C1917] border-[#C26D53]'
                  : 'border-transparent hover:text-[#1C1917]'
              }`}
            >
              Katalog
            </Link>

            <button
              type="button"
              onClick={handleGoCodSpots}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 cursor-pointer ${
                location.pathname === '/' && location.hash === '#titik-cod'
                  ? 'text-[#1C1917] border-[#C26D53]'
                  : 'border-transparent hover:text-[#1C1917]'
              }`}
            >
              Titik COD
            </button>

            {user?.role === 'ADMIN' && (
              <Link
                to="/admin"
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  location.pathname === '/admin'
                    ? 'text-[#1C1917] border-[#C26D53]'
                    : 'border-transparent hover:text-[#1C1917]'
                }`}
              >
                Dashboard Admin
              </Link>
            )}
          </nav>
        </div>

        {/* Account controls + Cart */}
        <div className="flex items-center gap-2.5 shrink-0">
          {!user ? (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => openAuthModal(undefined, 'login')}
                className="px-4 py-2 rounded-lg border border-[#E7E5E4] bg-white hover:border-[#1C1917] text-xs font-semibold text-[#1C1917] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => openAuthModal(undefined, 'register')}
                className="px-4 py-2 rounded-lg bg-[#C26D53] hover:bg-[#A85840] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Daftar Akun
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                to="/profile"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  location.pathname === '/profile'
                    ? 'border-[#C26D53] bg-[#C26D53]/10 text-[#1C1917]'
                    : 'bg-white border-[#E7E5E4] text-[#1C1917] hover:border-[#1C1917]'
                }`}
              >
                <User className="w-3.5 h-3.5 text-[#C26D53]" />
                <span>{user.role === 'ADMIN' ? `Admin: ${firstName}` : `Halo, ${firstName}`}</span>
              </Link>
              {user.role !== 'ADMIN' && (
                <Link
                  to="/orders"
                  className={`px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    location.pathname === '/orders'
                      ? 'border-[#1C1917] bg-[#1C1917] text-white'
                      : 'border-[#E7E5E4] bg-white hover:border-[#1C1917] text-[#1C1917]'
                  }`}
                >
                  Pesanan Saya
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  logout();
                  if (location.pathname === '/admin' || location.pathname === '/profile') {
                    navigate('/');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E7E5E4] bg-white hover:border-[#E11D48] text-xs font-medium text-[#57534E] hover:text-[#E11D48] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label="Buka keranjang belanja"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1C1917] hover:bg-[#292524] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">Keranjang</span>
            <span className="tabular-nums font-mono text-xs bg-[#C26D53] text-white px-1.5 py-0.5 rounded">
              {totalCartItems}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Menu navigasi"
            className="md:hidden p-2 rounded-lg border border-[#E7E5E4] bg-white text-[#1C1917] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E7E5E4] bg-white px-4 py-3 space-y-2.5 text-sm font-medium">
          <div className="flex flex-col gap-1">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 text-[#1C1917] border-b border-[#E7E5E4]/60"
            >
              Katalog
            </Link>
            <button
              type="button"
              onClick={handleGoCodSpots}
              className="py-2 text-left text-[#1C1917] border-b border-[#E7E5E4]/60"
            >
              Titik COD
            </button>
            {user?.role === 'ADMIN' && (
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-[#C26D53] border-b border-[#E7E5E4]/60"
              >
                Dashboard Admin
              </Link>
            )}
          </div>

          {!user ? (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuthModal(undefined, 'login');
                }}
                className="py-2.5 rounded-lg border border-[#E7E5E4] bg-white text-xs font-semibold text-[#1C1917]"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuthModal(undefined, 'register');
                }}
                className="py-2.5 rounded-lg bg-[#C26D53] text-white text-xs font-semibold"
              >
                Daftar Akun
              </button>
            </div>
          ) : (
            <div className="space-y-2 pt-1">
              <Link
                to="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-xs font-medium text-[#1C1917] py-1"
              >
                {user.role === 'ADMIN' ? `Admin: ${user.full_name}` : `Profil Saya (${user.full_name})`}
              </Link>
              <div className="grid grid-cols-2 gap-2">
                {user.role !== 'ADMIN' ? (
                  <Link
                    to="/orders"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-center text-xs font-semibold text-[#1C1917]"
                  >
                    Pesanan Saya
                  </Link>
                ) : (
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-center text-xs font-semibold text-[#1C1917]"
                  >
                    Panel Admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                    if (location.pathname === '/admin' || location.pathname === '/profile') {
                      navigate('/');
                    }
                  }}
                  className="py-2.5 rounded-lg border border-[#E11D48]/30 text-xs font-semibold text-[#E11D48]"
                >
                  Keluar
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
