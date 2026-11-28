import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ArrowUpDown,
  Heart,
  Info,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Store,
  Truck,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { formatRupiah } from '../lib/format.ts';
import { useApp } from '../context/AppContext.tsx';
import { ProductImage } from '../components/ProductImage.tsx';
import { ProductDetailModal } from '../components/ProductDetailModal.tsx';
import { StorefrontCodMap } from '../components/StorefrontCodMap.tsx';
import type { CodSpot, Product, ProductCategory } from '../types.ts';

const CATEGORIES: Array<{ value: 'ALL' | ProductCategory; label: string }> = [
  { value: 'ALL', label: 'Semua' },
  { value: 'HIJAB', label: 'HIJAB' },
  { value: 'BAJU', label: 'BAJU' },
  { value: 'CELANA', label: 'CELANA' },
  { value: 'ROK', label: 'ROK' },
  { value: 'OUTER', label: 'OUTER' },
  { value: 'OTHER', label: 'OTHER' },
];

type SortOption = 'default' | 'price_asc' | 'price_desc' | 'stock_desc';

export function StorefrontPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [codSpots, setCodSpots] = useState<CodSpot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | ProductCategory>('ALL');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [searchQuery, setSearchQuery] = useState('');
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);

  const { addToCart, wishlist, toggleWishlist } = useApp();
  const location = useLocation();

  useEffect(() => {
    if (location.hash === '#titik-cod') {
      const el = document.getElementById('titik-cod');
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 60);
      }
    }
  }, [location.hash]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      apiRequest<{ products: Product[] }>('/api/products'),
      apiRequest<{ cod_spots: CodSpot[] }>('/api/spatial/cod-spots?activeOnly=true'),
    ])
      .then(([pRes, sRes]) => {
        if (!active) return;
        setProducts(pRes.products);
        setCodSpots(sRes.cod_spots);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError((err as Error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const base = products.filter((p) => {
      const matchCategory = selectedCategory === 'ALL' || p.category === selectedCategory;
      const matchSearch =
        !searchQuery.trim() ||
        p.product_name.toLowerCase().includes(searchQuery.trim().toLowerCase());
      const matchFav = !favoritesOnly || wishlist.includes(p.product_id);
      return matchCategory && matchSearch && matchFav;
    });

    if (sortBy === 'price_asc') return [...base].sort((a, b) => a.price - b.price);
    if (sortBy === 'price_desc') return [...base].sort((a, b) => b.price - a.price);
    if (sortBy === 'stock_desc') return [...base].sort((a, b) => b.stock - a.stock);
    return base;
  }, [products, selectedCategory, searchQuery, favoritesOnly, wishlist, sortBy]);

  const getQty = (productId: number) => quantities[productId] ?? 1;

  const setQty = (productId: number, next: number, maxStock: number) => {
    const clamped = Math.max(1, Math.min(Math.max(1, maxStock), next));
    setQuantities((prev) => ({ ...prev, [productId]: clamped }));
  };

  return (
    <main>
      {/* Hero Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12">
        <div className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 p-8 sm:p-10 lg:p-12 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium tracking-widest uppercase text-[#78716C] mb-3">
                Pangkalpinang – Sungailiat · Bangka Belitung
              </p>
              <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#1C1917] leading-[1.12] text-balance">
                NZE ID Fashion &amp; Hijab Boutique
              </h1>
              <p className="text-base text-[#57534E] mt-4 leading-relaxed max-w-md">
                Koleksi busana muslimah dan hijab pilihan dengan pengantaran kurir zona Pangkalpinang–Balunijuk–Sungailiat serta titik temu COD bebas ongkir.
              </p>

              <div className="mt-5 p-3.5 rounded-lg bg-[#FAF8F5] border border-[#E7E5E4] flex items-start gap-2.5 text-xs text-[#57534E]">
                <Info className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#1C1917]">Info Butik:</strong> Toko fisik di{' '}
                  <strong>Jln. Kampung Melayu</strong> sedang dalam renovasi ringan. Layanan pemesanan online &amp; titik COD beroperasi penuh setiap hari.
                </span>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <a
                href="#katalog"
                className="px-6 py-3 rounded-lg bg-[#C26D53] hover:bg-[#A85840] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Jelajahi {products.length || 15} Koleksi
              </a>
              <a
                href="#titik-cod"
                className="text-xs font-medium text-[#57534E] hover:text-[#1C1917] transition-colors"
              >
                Lihat Peta Titik COD Gratis Ongkir
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 relative min-h-[280px] sm:min-h-[360px] lg:min-h-[460px]">
            <img
              src="/src/assets/images/hero_nze_boutique_1794975945746.jpg"
              alt="NZE ID Boutique Koleksi Hijab dan Busana Wanita"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Catalog Section */}
      <section id="katalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              Katalog Produk NZE ID
            </h2>
            <p className="text-sm text-[#57534E] mt-1">
              Menampilkan {filteredProducts.length} dari {products.length} koleksi butik dengan pembaruan stok real-time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama produk..."
                aria-label="Cari nama produk"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#E7E5E4] bg-white text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:ring-2 focus:ring-[#C26D53]/35 focus:border-[#C26D53]"
              />
            </div>

            <div className="relative">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Urutkan produk"
                className="pl-8 pr-3 py-2.5 rounded-lg border border-[#E7E5E4] bg-white text-xs font-medium text-[#1C1917] focus:outline-none focus:border-[#C26D53]"
              >
                <option value="default">Urutan Koleksi</option>
                <option value="price_asc">Harga Terendah</option>
                <option value="price_desc">Harga Tertinggi</option>
                <option value="stock_desc">Stok Terbanyak</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs + Wishlist Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2 mb-8">
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E7E5E4] rounded-lg overflow-x-auto max-w-full">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.value;
              return (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setSelectedCategory(cat.value)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#1C1917] text-white'
                      : 'text-[#57534E] hover:text-[#1C1917] hover:bg-[#FAF8F5]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setFavoritesOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              favoritesOnly
                ? 'border-[#E11D48] bg-[#E11D48]/5 text-[#E11D48]'
                : 'border-[#E7E5E4] bg-white text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-[#E11D48]' : ''}`} />
            <span>Favorit ({wishlist.length})</span>
          </button>
        </div>

        {/* Loading / Error / Empty / Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/5] bg-[#E7E5E4]/60" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 bg-[#E7E5E4] rounded" />
                  <div className="h-5 w-48 bg-[#E7E5E4] rounded" />
                  <div className="h-9 w-full bg-[#E7E5E4] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-white border border-[#E11D48]/30 rounded-xl p-8 text-center">
            <p className="text-sm font-medium text-[#E11D48]">{error}</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#E7E5E4] rounded-xl p-12 text-center">
            <p className="text-base font-medium text-[#1C1917]">
              Tidak ada produk yang sesuai filter Anda.
            </p>
            <p className="text-sm text-[#78716C] mt-1">
              Coba pilih kategori &ldquo;Semua&rdquo; atau hapus kata kunci pencarian.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('ALL');
                setSearchQuery('');
                setFavoritesOnly(false);
              }}
              className="mt-4 px-4 py-2 rounded-lg border border-[#E7E5E4] text-sm font-medium text-[#1C1917] hover:bg-[#FAF8F5] cursor-pointer"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => {
              const outOfStock = product.stock <= 0;
              const qty = getQty(product.product_id);
              const isFav = wishlist.includes(product.product_id);

              return (
                <article
                  key={product.product_id}
                  className="group bg-white border border-[#E7E5E4] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="aspect-[4/5] overflow-hidden bg-[#FAF8F5] border-b border-[#E7E5E4] relative">
                    <button
                      type="button"
                      onClick={() => setDetailProduct(product)}
                      className="w-full h-full block text-left cursor-pointer"
                    >
                      <ProductImage
                        src={product.image_url}
                        alt={product.product_name}
                        category={product.category}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-3 right-3 px-2.5 py-1 rounded-md bg-white/95 border border-[#E7E5E4] text-xs font-medium text-[#1C1917] shadow-sm">
                        Lihat Detail
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.product_id, product.product_name)}
                      aria-label={isFav ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                      className={`absolute top-3 right-3 p-2 rounded-full border shadow-sm transition-colors cursor-pointer ${
                        isFav
                          ? 'bg-white border-[#E11D48]/30 text-[#E11D48]'
                          : 'bg-white/90 border-[#E7E5E4] text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-[#E11D48]' : ''}`} />
                    </button>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-medium">
                        <span className="text-[#78716C] uppercase tracking-wider">
                          {product.category}
                        </span>
                        <span aria-hidden="true" className="text-[#D6D3D1]">
                          ·
                        </span>
                        <span
                          className={`tabular-nums ${
                            outOfStock
                              ? 'text-[#E11D48] font-semibold'
                              : product.stock <= 15
                              ? 'text-[#D97706] font-semibold'
                              : 'text-[#059669]'
                          }`}
                        >
                          {outOfStock ? 'Stok Habis' : `Stok: ${product.stock}`}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setDetailProduct(product)}
                        className="text-left block w-full mt-1.5 cursor-pointer"
                      >
                        <h3 className="text-lg font-semibold text-[#1C1917] leading-snug group-hover:text-[#C26D53] transition-colors">
                          {product.product_name}
                        </h3>
                      </button>

                      <p className="text-base font-semibold font-mono tabular-nums text-[#1C1917] mt-2">
                        {formatRupiah(product.price)}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#E7E5E4] flex items-center gap-3">
                      <div className="inline-flex items-center border border-[#E7E5E4] rounded-lg bg-[#FAF8F5]">
                        <button
                          type="button"
                          disabled={outOfStock || qty <= 1}
                          onClick={() => setQty(product.product_id, qty - 1, product.stock)}
                          aria-label="Kurangi jumlah"
                          className="p-2 text-[#57534E] hover:text-[#1C1917] disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-mono tabular-nums font-semibold text-[#1C1917]">
                          {outOfStock ? 0 : qty}
                        </span>
                        <button
                          type="button"
                          disabled={outOfStock || qty >= product.stock}
                          onClick={() => setQty(product.product_id, qty + 1, product.stock)}
                          aria-label="Tambah jumlah"
                          className="p-2 text-[#57534E] hover:text-[#1C1917] disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addToCart(product, qty)}
                        className="flex-1 py-2.5 px-4 rounded-lg bg-[#C26D53] hover:bg-[#A85840] disabled:bg-[#E7E5E4] disabled:text-[#78716C] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        <span>{outOfStock ? 'Habis' : 'Tambah ke Keranjang'}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Storefront Delivery, COD List & Public Interactive Leaflet Map */}
      <section id="titik-cod" className="border-t border-[#E7E5E4] bg-white scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[#78716C]">
                  Jangkauan Pengiriman Bangka
                </p>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1C1917] mt-1">
                  Pengantaran Kurir &amp; Titik Temu COD
                </h2>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-2.5 rounded-lg bg-[#FAF8F5] border border-[#E7E5E4] text-[#C26D53]">
                  <Truck className="w-5 h-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#1C1917]">
                    Ongkir Dinamis Sesuai Jarak
                  </h3>
                  <p className="text-sm text-[#57534E] mt-1 leading-relaxed">
                    Mulai Rp 5.000 (&le; 3 km), Rp 10.000 (3–10 km), Rp 15.000 (10–25 km) hingga Rp 25.000 (&gt; 25 km) dihitung otomatis saat checkout.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-2.5 rounded-lg bg-[#FAF8F5] border border-[#E7E5E4] text-[#059669]">
                  <MapPin className="w-5 h-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#1C1917]">
                    {codSpots.length || 3} Titik COD Aktif (Rp 0)
                  </h3>
                  <ul className="text-xs text-[#57534E] mt-1.5 space-y-1">
                    {codSpots.map((spot) => (
                      <li key={spot.spot_id} className="leading-snug">
                        <span className="font-medium text-[#1C1917]">{spot.spot_name}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-2.5 rounded-lg bg-[#FAF8F5] border border-[#E7E5E4] text-[#C26D53]">
                  <Store className="w-5 h-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#1C1917]">Butik Jln. Kampung Melayu</h3>
                  <p className="text-sm text-[#57534E] mt-1 leading-relaxed">
                    Buka layanan online &amp; pengambilan terjadwal setiap hari pukul 09.00 – 21.00 WIB.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <StorefrontCodMap codSpots={codSpots} />
            </div>
          </div>
        </div>
      </section>

      <ProductDetailModal product={detailProduct} onClose={() => setDetailProduct(null)} />
    </main>
  );
}
