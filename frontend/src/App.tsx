import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { StorefrontPage } from './pages/StorefrontPage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { CheckoutPage } from './pages/CheckoutPage.tsx';
import { OrdersPage } from './pages/OrdersPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

function SessionLoading() {
  return (
    <main className="min-h-[50vh] flex items-center justify-center px-4">
      <p className="text-sm text-[#78716C]">Memeriksa sesi NZE ID...</p>
    </main>
  );
}

function roleHome(role: 'CUSTOMER' | 'ADMIN' | 'COURIER'): string {
  if (role === 'ADMIN') return '/admin';
  if (role === 'CUSTOMER') return '/';
  return '/auth';
}

function RoleRoute({
  role,
  children,
}: {
  role: 'CUSTOMER' | 'ADMIN';
  children: ReactNode;
}) {
  const { user, authLoading } = useApp();

  if (authLoading) return <SessionLoading />;
  if (!user) return <Navigate to="/auth" replace />;
  if (user.role !== role) return <Navigate to={roleHome(user.role)} replace />;
  return children;
}

function AuthRoute() {
  const { user, authLoading } = useApp();

  if (authLoading) return <SessionLoading />;
  if (user?.role === 'ADMIN' || user?.role === 'CUSTOMER') {
    return <Navigate to={roleHome(user.role)} replace />;
  }
  return <AuthPage />;
}

function AppShell() {
  const { authModalOpen, authModalTab, authRedirectTo, closeAuthModal } = useApp();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1C1917]">
      <Navbar />
      <CartDrawer />
      <AuthModal
        open={authModalOpen}
        initialTab={authModalTab}
        redirectTo={authRedirectTo}
        onClose={closeAuthModal}
      />

      <div className="flex-1">
        <Routes>
          <Route
            path="/"
            element={
              <RoleRoute role="CUSTOMER">
                <StorefrontPage />
              </RoleRoute>
            }
          />
          <Route path="/auth" element={<AuthRoute />} />
          <Route
            path="/profile"
            element={
              <RoleRoute role="CUSTOMER">
                <ProfilePage />
              </RoleRoute>
            }
          />
          <Route
            path="/checkout"
            element={
              <RoleRoute role="CUSTOMER">
                <CheckoutPage />
              </RoleRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <RoleRoute role="CUSTOMER">
                <OrdersPage />
              </RoleRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <RoleRoute role="ADMIN">
                <AdminPage />
              </RoleRoute>
            }
          />
          <Route
            path="*"
            element={
              <UnknownRoute />
            }
          />
        </Routes>
      </div>

      <footer className="border-t border-[#E7E5E4] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-[#78716C]">
          <div>
            <span className="font-editorial text-base font-semibold text-[#1C1917]">
              NZE ID Boutique
            </span>
            <p className="mt-1.5 leading-relaxed">
              Butik hijab dan busana muslimah modern di Pangkalpinang – Sungailiat, Bangka Belitung.
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-semibold text-[#1C1917]">Alamat &amp; Jam Layanan</p>
            <p>Jln. Kampung Melayu, Pangkalpinang</p>
            <p>Setiap hari · 09.00 – 21.00 WIB</p>
          </div>
          <div className="space-y-1 md:text-right">
            <p className="font-semibold text-[#1C1917]">Pengiriman &amp; Pembayaran</p>
            <p>Kurir Zona Jarak · COD Gratis Ongkir · Transfer BCA/BRI &amp; QRIS</p>
            <p className="pt-1">© {new Date().getFullYear()} NZE ID. Seluruh hak cipta dilindungi.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function UnknownRoute() {
  const { user, authLoading } = useApp();

  if (authLoading) return <SessionLoading />;
  return <Navigate to={user ? roleHome(user.role) : '/auth'} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </BrowserRouter>
  );
}
