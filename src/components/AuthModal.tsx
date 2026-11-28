import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { useApp } from '../context/AppContext.tsx';
import type { AuthUser } from '../types.ts';

interface AuthModalProps {
  open: boolean;
  initialTab?: 'login' | 'register';
  redirectTo?: string | null;
  onClose: () => void;
}

export function AuthModal({
  open,
  initialTab = 'login',
  redirectTo,
  onClose,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialTab);
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [addressDetail, setAddressDetail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { setSession, notify } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setMode(initialTab);
      setError(null);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const handleSuccess = (user: AuthUser) => {
    onClose();
    if (user.role === 'ADMIN') {
      navigate('/admin');
      return;
    }
    if (redirectTo) {
      navigate(redirectTo);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ phone_number: phoneNumber, password }),
        });
        setSession(res.token, res.user);
        notify(`Selamat datang kembali, ${res.user.full_name}.`);
        handleSuccess(res.user);
      } else {
        const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            full_name: fullName,
            phone_number: phoneNumber,
            password,
            address_detail: addressDetail,
          }),
        });
        setSession(res.token, res.user);
        notify(`Akun ${res.user.full_name} berhasil dibuat!`);
        handleSuccess(res.user);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/55 backdrop-blur-[2px]">
      <div className="bg-white border border-[#E7E5E4] rounded-xl max-w-3xl w-full shadow-xl relative max-h-[92vh] overflow-y-auto grid grid-cols-1 md:grid-cols-12">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup modal akun"
          className="absolute top-3.5 right-3.5 z-10 p-2 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-[#FAF8F5] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Left Visual Panel */}
        <div className="md:col-span-5 relative min-h-[200px] md:min-h-[480px] bg-[#1C1917] overflow-hidden">
          <img
            src="/src/assets/images/auth_boutique_editorial_1794975948187.jpg"
            alt="NZE ID Boutique Pangkalpinang dan Sungailiat"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1C1917]/90 via-[#1C1917]/40 to-[#1C1917]/20" />
          <div className="relative h-full flex flex-col justify-between p-6 text-white">
            <span className="font-editorial text-lg font-semibold tracking-tight">NZE ID</span>
            <div>
              <p className="text-xs font-medium tracking-wider uppercase text-white/80 mb-2">
                Pangkalpinang – Sungailiat
              </p>
              <h3 className="font-editorial text-2xl font-semibold leading-snug text-balance">
                Butik Hijab &amp; Busana Modern Bangka Belitung
              </h3>
              <p className="text-xs text-white/85 mt-2.5 leading-relaxed">
                Nikmati layanan antar kurir zona kota mulai Rp 5.000 serta titik temu COD bebas ongkir.
              </p>
            </div>
          </div>
        </div>

        {/* Right Interactive Form Panel */}
        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          {redirectTo === '/checkout' && (
            <div className="mb-4 mr-8 px-3.5 py-2.5 rounded-lg bg-[#C26D53]/10 border border-[#C26D53]/25 text-xs text-[#1C1917]">
              Masuk atau daftar akun baru untuk melanjutkan checkout. Item di keranjang Anda tetap tersimpan.
            </div>
          )}

          <div className="flex items-center gap-1 p-1 bg-[#FAF8F5] border border-[#E7E5E4] rounded-lg mb-5 mr-8">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'login' ? 'bg-white text-[#1C1917] shadow-sm' : 'text-[#57534E]'
              }`}
            >
              Masuk Akun
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'register' ? 'bg-white text-[#1C1917] shadow-sm' : 'text-[#57534E]'
              }`}
            >
              Daftar Akun Baru
            </button>
          </div>

          <h2 className="font-editorial text-2xl font-semibold text-[#1C1917]">
            {mode === 'login' ? 'Masuk ke NZE ID' : 'Daftar Akun Pelanggan'}
          </h2>
          <p className="text-xs text-[#57534E] mt-1 mb-5">
            {mode === 'login'
              ? 'Masukkan nomor WhatsApp/HP dan kata sandi akun Anda untuk melanjutkan.'
              : 'Lengkapi data diri Anda untuk membuat akun pelanggan NZE ID.'}
          </p>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-lg border border-[#E11D48]/30 bg-[#E11D48]/5 text-xs text-[#E11D48]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#1C1917] mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Siti Aisyah"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm focus:bg-white focus:outline-none focus:border-[#C26D53]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#1C1917] mb-1">
                Nomor WhatsApp / HP
              </label>
              <input
                type="tel"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3.5 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm font-mono tabular-nums focus:bg-white focus:outline-none focus:border-[#C26D53]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1C1917] mb-1">
                Kata Sandi
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'login' ? 'Masukkan kata sandi' : 'Minimal 4 karakter'}
                className="w-full px-3.5 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm focus:bg-white focus:outline-none focus:border-[#C26D53]"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#1C1917] mb-1">
                  Detail Alamat Lengkap
                </label>
                <textarea
                  rows={2}
                  required
                  value={addressDetail}
                  onChange={(e) => setAddressDetail(e.target.value)}
                  placeholder="Jalan, Kecamatan, Pangkalpinang / Sungailiat"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm focus:bg-white focus:outline-none focus:border-[#C26D53]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#C26D53] hover:bg-[#A85840] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>
                {loading
                  ? 'Memproses...'
                  : mode === 'login'
                  ? 'Masuk Sekarang'
                  : 'Daftar & Masuk Sekarang'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
