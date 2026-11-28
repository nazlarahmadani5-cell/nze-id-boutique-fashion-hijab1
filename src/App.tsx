import { BrowserRouter, Route, Routes } from 'react-router-dom';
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
          <Route path="/" element={<StorefrontPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/admin" element={<AdminPage />} />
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

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </BrowserRouter>
  );
}
