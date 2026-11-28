import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { useApp } from '../context/AppContext.tsx';
import type { AuthUser } from '../types.ts';

export function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [addressDetail, setAddressDetail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { setSession, notify } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const redirectAfterAuth = (user: AuthUser) => {
    const requested = searchParams.get('redirect');
    if (user.role === 'ADMIN') {
      navigate('/admin');
      return;
    }
    if (requested) {
      navigate(requested);
      return;
    }
    navigate('/');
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
        redirectAfterAuth(res.user);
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
        notify(`Akun ${res.user.full_name} berhasil dibuat.`);
        redirectAfterAuth(res.user);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-[calc(100vh-4rem)] max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <div className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Editorial image panel */}
        <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-[560px] bg-[#1C1917]">
          <img
            src="/src/assets/images/auth_boutique_editorial_1794975948187.jpg"
            alt="Koleksi butik NZE ID"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1C1917]/85 via-[#1C1917]/30 to-transparent" />
          <div className="relative h-full flex flex-col justify-end p-8 text-white">
            <p className="text-xs tracking-widest uppercase text-white/80 mb-2">
              Butik Modest Fashion Bangka Belitung
            </p>
            <h1 className="font-editorial text-3xl font-semibold leading-tight text-balance">
              Keanggunan Busana Muslimah Modern
            </h1>
            <p className="text-sm text-white/85 mt-3 leading-relaxed max-w-sm">
              Belanja koleksi hijab ceruty, blouse katun, dan celana linen pilihan dengan pengiriman zona kota serta layanan COD Sungailiat.
            </p>
          </div>
        </div>

        {/* Form panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 lg:p-14 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto">
            <div className="flex items-center gap-1 p-1 bg-[#FAF8F5] border border-[#E7E5E4] rounded-lg mb-8">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-[#1C1917] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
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
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-[#1C1917] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Daftar Baru
              </button>
            </div>

            <h2 className="font-editorial text-2xl font-semibold text-[#1C1917]">
              {mode === 'login' ? 'Selamat Datang di NZE ID' : 'Buat Akun Pelanggan'}
            </h2>
            <p className="text-sm text-[#57534E] mt-1 mb-6">
              {mode === 'login'
                ? 'Gunakan nomor HP dan kata sandi Anda untuk melanjutkan belanja.'
                : 'Profil pelanggan akan otomatis tersimpan untuk pengiriman dan COD.'}
            </p>

            {error && (
              <div className="mb-5 px-4 py-3 rounded-lg border border-[#E11D48]/30 bg-[#E11D48]/5 text-sm text-[#E11D48]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-sm font-medium text-[#1C1917] mb-1.5">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Siti Aisyah"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C26D53]/40 focus:border-[#C26D53] text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-[#1C1917] mb-1.5">
                  Nomor HP / WhatsApp
                </label>
                <input
                  type="tel"
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C26D53]/40 focus:border-[#C26D53] text-sm font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#1C1917] mb-1.5">
                  Kata Sandi
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C26D53]/40 focus:border-[#C26D53] text-sm"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label className="block text-sm font-medium text-[#1C1917] mb-1.5">
                    Detail Alamat Pengiriman
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={addressDetail}
                    onChange={(e) => setAddressDetail(e.target.value)}
                    placeholder="Jalan, Kecamatan, Kabupaten/Kota"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C26D53]/40 focus:border-[#C26D53] text-sm"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-5 rounded-lg bg-[#C26D53] hover:bg-[#A85840] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>{loading ? 'Memproses...' : mode === 'login' ? 'Masuk ke NZE ID' : 'Daftar & Masuk'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
