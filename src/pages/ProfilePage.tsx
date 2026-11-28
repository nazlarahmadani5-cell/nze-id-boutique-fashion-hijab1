import { useEffect, useRef, useState, type FormEvent } from 'react';
import L from 'leaflet';
import { Link } from 'react-router-dom';
import { Crosshair, KeyRound, MapPin, Save, User } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { NZE_STORE_LOCATION, calculateDistanceShipping, formatWktPoint } from '../lib/geo.ts';
import { useApp } from '../context/AppContext.tsx';
import type { AuthUser } from '../types.ts';

function makePinIcon() {
  return L.divIcon({
    className: 'nze-profile-pin',
    html: `<div style="transform:translate(-50%,-100%);">
      <span style="width:18px;height:18px;border-radius:9999px;background:#C26D53;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(0,0,0,0.35);display:block;"></span>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function ProfilePage() {
  const { user, updateUser, openAuthModal, notify } = useApp();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [addressDetail, setAddressDetail] = useState(user?.address_detail || '');
  const [coordX, setCoordX] = useState<number>(user?.coord_x ?? NZE_STORE_LOCATION.lat);
  const [coordY, setCoordY] = useState<number>(user?.coord_y ?? NZE_STORE_LOCATION.lng);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setAddressDetail(user.address_detail || '');
      setCoordX(user.coord_x ?? NZE_STORE_LOCATION.lat);
      setCoordY(user.coord_y ?? NZE_STORE_LOCATION.lng);
    }
  }, [user]);

  useEffect(() => {
    if (!user || user.role === 'ADMIN' || !mapContainerRef.current || mapRef.current) return;

    const initialLat = user.coord_x ?? NZE_STORE_LOCATION.lat;
    const initialLng = user.coord_y ?? NZE_STORE_LOCATION.lng;
    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLng],
      zoom: 12,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const marker = L.marker([initialLat, initialLng], {
      draggable: true,
      icon: makePinIcon(),
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      setCoordX(pos.lat);
      setCoordY(pos.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      setCoordX(e.latlng.lat);
      setCoordY(e.latlng.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [user]);

  if (!user) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-[#E7E5E4] rounded-xl p-10">
          <h1 className="font-editorial text-2xl font-semibold text-[#1C1917]">Profil Saya</h1>
          <p className="text-sm text-[#57534E] mt-2">
            Masuk atau buat akun baru untuk mengelola profil, alamat pengantaran, dan keamanan akun Anda.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('/profile', 'login')}
            className="mt-6 px-6 py-3 rounded-lg bg-[#C26D53] hover:bg-[#A85840] text-white text-sm font-semibold cursor-pointer"
          >
            Masuk / Daftar Akun
          </button>
        </div>
      </main>
    );
  }

  const shippingPreview = calculateDistanceShipping(coordX, coordY);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      notify('Browser Anda tidak mendukung GPS.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCoordX(lat);
        setCoordY(lng);
        markerRef.current?.setLatLng([lat, lng]);
        mapRef.current?.setView([lat, lng], 14, { animate: true });
        notify('Koordinat GPS berhasil diperbarui.');
      },
      () => notify('Izin lokasi tidak tersedia. Geser pin secara manual pada peta.', 'error'),
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ user: AuthUser }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: fullName.trim(),
          address_detail: addressDetail.trim(),
          coord_x: coordX,
          coord_y: coordY,
        }),
      });
      updateUser(res.user);
      notify('Profil dan alamat pengiriman berhasil disimpan.');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      notify('Konfirmasi kata sandi baru tidak cocok.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await apiRequest<{ ok: boolean }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('Kata sandi akun berhasil diperbarui.');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#78716C]">
            Akun Terdaftar · {user.role === 'ADMIN' ? 'Pemilik / Admin' : 'Pelanggan'}
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#1C1917] mt-1">
            Pengaturan Profil &amp; Alamat
          </h1>
        </div>
        {user.role === 'ADMIN' ? (
          <Link
            to="/admin"
            className="px-4 py-2 rounded-lg bg-[#1C1917] text-white text-xs font-semibold whitespace-nowrap shrink-0 self-start"
          >
            Kembali ke Dashboard Admin
          </Link>
        ) : (
          <Link
            to="/orders"
            className="px-4 py-2 rounded-lg border border-[#E7E5E4] bg-white hover:border-[#1C1917] text-xs font-semibold text-[#1C1917] whitespace-nowrap shrink-0 self-start"
          >
            Lihat Pesanan Saya
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 bg-white border border-[#E7E5E4] rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center gap-2.5 border-b border-[#E7E5E4] pb-4">
            <User className="w-4 h-4 text-[#C26D53]" />
            <h2 className="text-base font-semibold text-[#1C1917]">Informasi Akun &amp; Pengiriman</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">Nama Lengkap</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm focus:bg-white focus:outline-none focus:border-[#C26D53]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                Nomor WhatsApp / HP
              </label>
              <input
                type="text"
                disabled
                value={user.phone_number}
                className="w-full px-3.5 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm font-mono tabular-nums text-[#78716C] cursor-not-allowed"
              />
            </div>
          </div>

          {user.role !== 'ADMIN' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">
                  Alamat Pengiriman Utama
                </label>
                <textarea
                  rows={2}
                  required
                  value={addressDetail}
                  onChange={(e) => setAddressDetail(e.target.value)}
                  placeholder="Jalan, Nomor Rumah, Kelurahan, Kecamatan"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm focus:bg-white focus:outline-none focus:border-[#C26D53]"
                />
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#57534E] inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C26D53]" />
                    Pin Lokasi Default (untuk estimasi ongkir checkout)
                  </span>
                  <button
                    type="button"
                    onClick={handleUseGps}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-[#E7E5E4] bg-[#FAF8F5] hover:bg-white text-xs font-medium text-[#1C1917] cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5 text-[#C26D53]" />
                    <span>Gunakan GPS</span>
                  </button>
                </div>

                <div className="rounded-xl overflow-hidden border border-[#E7E5E4]">
                  <div ref={mapContainerRef} className="w-full h-56" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
                  <span className="font-mono tabular-nums">{formatWktPoint(coordX, coordY)}</span>
                  <span className="tabular-nums">
                    Estimasi jarak dari toko:{' '}
                    <strong className="font-mono text-[#1C1917]">
                      {shippingPreview.distanceKm.toFixed(1)} km
                    </strong>{' '}
                    ({shippingPreview.tierLabel})
                  </span>
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 rounded-lg bg-[#C26D53] hover:bg-[#A85840] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{savingProfile ? 'Menyimpan...' : 'Simpan Perubahan Profil'}</span>
          </button>
        </form>

        {/* Password Security Form */}
        <form
          onSubmit={handleChangePassword}
          className="lg:col-span-5 bg-white border border-[#E7E5E4] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5 border-b border-[#E7E5E4] pb-4">
            <KeyRound className="w-4 h-4 text-[#C26D53]" />
            <h2 className="text-base font-semibold text-[#1C1917]">Keamanan Kata Sandi</h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1">
              Kata Sandi Saat Ini
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm focus:bg-white focus:outline-none focus:border-[#C26D53]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1">
              Kata Sandi Baru (min. 4 karakter)
            </label>
            <input
              type="password"
              required
              minLength={4}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm focus:bg-white focus:outline-none focus:border-[#C26D53]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1">
              Konfirmasi Kata Sandi Baru
            </label>
            <input
              type="password"
              required
              minLength={4}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm focus:bg-white focus:outline-none focus:border-[#C26D53]"
            />
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="w-full py-2.5 px-4 rounded-lg bg-[#1C1917] hover:bg-[#292524] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {savingPassword ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
          </button>
        </form>
      </div>
    </main>
  );
}
