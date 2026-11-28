import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import {
  Check,
  Heart,
  Minus,
  Plus,
  Ruler,
  Send,
  ShoppingBag,
  Star,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { formatOrderDate, formatRupiah } from '../lib/format.ts';
import { getRichProductDetail } from '../data/productDetails.ts';
import { useApp } from '../context/AppContext.tsx';
import { ProductImage } from './ProductImage.tsx';
import type { Product, ProductReviewItem } from '../types.ts';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductDetailModal({ product, onClose }: ProductDetailModalProps) {
  const { user, wishlist, toggleWishlist, openAuthModal, addToCart, notify } = useApp();
  const [selectedColor, setSelectedColor] = useState('Cream');
  const [qty, setQty] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState('50% 50%');
  const [activeTab, setActiveTab] = useState<'desc' | 'size' | 'reviews'>('desc');

  const [reviews, setReviews] = useState<ProductReviewItem[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!product) return;
    const detail = getRichProductDetail(product);
    setSelectedColor(detail.colors[1]?.name || detail.colors[0]?.name || 'Cream');
    setQty(1);
    setZoomed(false);
    setZoomOrigin('50% 50%');
    setActiveTab('desc');
    setCommentInput('');
    setRatingInput(5);

    setLoadingReviews(true);
    apiRequest<{ reviews: ProductReviewItem[] }>(`/api/products/${product.product_id}/reviews`)
      .then((res) => setReviews(res.reviews))
      .catch(() => setReviews([]))
      .finally(() => setLoadingReviews(false));
  }, [product]);

  if (!product) return null;

  const detail = getRichProductDetail(product);
  const outOfStock = product.stock <= 0;
  const isWishlisted = wishlist.includes(product.product_id);

  const displayedReviews: ProductReviewItem[] =
    reviews.length > 0
      ? reviews
      : detail.reviews.map((r, idx) => ({
          review_id: -(idx + 1),
          product_id: product.product_id,
          user_id: null,
          reviewer_name: r.reviewer,
          location: r.location,
          rating: r.rating,
          comment: r.comment,
          created_at: r.date,
        }));

  const averageRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : detail.rating;

  const handleImageMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!zoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin(`${xPct.toFixed(1)}% ${yPct.toFixed(1)}%`);
  };

  const handleAdd = () => {
    addToCart(product, qty, selectedColor);
    onClose();
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    setSubmittingReview(true);
    try {
      const res = await apiRequest<{ review: ProductReviewItem }>(
        `/api/products/${product.product_id}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify({
            rating: ratingInput,
            comment: commentInput.trim(),
          }),
        }
      );
      setReviews((prev) => [res.review, ...prev]);
      setCommentInput('');
      setRatingInput(5);
      notify('Ulasan Anda berhasil ditambahkan.');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E7E5E4] rounded-xl max-w-4xl w-full shadow-xl relative max-h-[92vh] overflow-y-auto grid grid-cols-1 lg:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup detail produk"
          className="absolute top-3.5 right-3.5 z-20 p-2 rounded-lg bg-white/90 border border-[#E7E5E4] text-[#57534E] hover:text-[#1C1917] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Left: High-res gallery with zoom preview */}
        <div className="lg:col-span-5 bg-[#FAF8F5] border-b lg:border-b-0 lg:border-r border-[#E7E5E4] p-5 flex flex-col gap-3">
          <div
            onClick={() => setZoomed((z) => !z)}
            onMouseMove={handleImageMouseMove}
            onMouseLeave={() => setZoomOrigin('50% 50%')}
            className={`relative aspect-[4/5] rounded-lg overflow-hidden border border-[#E7E5E4] bg-white ${
              zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
            }`}
          >
            <div
              className="w-full h-full transition-transform duration-200 ease-out"
              style={{
                transform: zoomed ? 'scale(1.85)' : 'scale(1)',
                transformOrigin: zoomOrigin,
              }}
            >
              <ProductImage
                src={product.image_url}
                alt={product.product_name}
                category={product.category}
                className="w-full h-full object-cover"
              />
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomed((z) => !z);
              }}
              className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-md bg-white/90 border border-[#E7E5E4] text-xs font-medium text-[#1C1917] inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              {zoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
              <span>{zoomed ? 'Perkecil' : 'Zoom Detail'}</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setZoomed(false);
                setZoomOrigin('50% 50%');
              }}
              className={`aspect-square rounded-md overflow-hidden border cursor-pointer ${
                !zoomed ? 'border-[#C26D53] ring-1 ring-[#C26D53]' : 'border-[#E7E5E4]'
              }`}
            >
              <ProductImage
                src={product.image_url}
                alt={`${product.product_name} tampilan penuh`}
                category={product.category}
                className="w-full h-full object-cover"
              />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoomed(true);
                setZoomOrigin('50% 35%');
              }}
              className={`aspect-square rounded-md overflow-hidden border relative cursor-pointer ${
                zoomed && zoomOrigin === '50% 35%'
                  ? 'border-[#C26D53] ring-1 ring-[#C26D53]'
                  : 'border-[#E7E5E4]'
              }`}
            >
              <div className="w-full h-full scale-150 origin-center">
                <ProductImage
                  src={product.image_url}
                  alt={`${product.product_name} detail serat kain`}
                  category={product.category}
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="absolute bottom-1 inset-x-1 text-[10px] font-medium bg-white/85 text-[#1C1917] rounded px-1 text-center">
                Tekstur
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setZoomed(true);
                setZoomOrigin('50% 75%');
              }}
              className={`aspect-square rounded-md overflow-hidden border relative cursor-pointer ${
                zoomed && zoomOrigin === '50% 75%'
                  ? 'border-[#C26D53] ring-1 ring-[#C26D53]'
                  : 'border-[#E7E5E4]'
              }`}
            >
              <div className="w-full h-full scale-150 origin-bottom">
                <ProductImage
                  src={product.image_url}
                  alt={`${product.product_name} detail jahitan`}
                  category={product.category}
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="absolute bottom-1 inset-x-1 text-[10px] font-medium bg-white/85 text-[#1C1917] rounded px-1 text-center">
                Jahitan
              </span>
            </button>
          </div>
        </div>

        {/* Right: Product Info, Variants, Size Chart, Real Reviews, CTA */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium pr-10">
              <span className="text-[#78716C] uppercase tracking-wider">{product.category}</span>
              <span aria-hidden="true" className="text-[#D6D3D1]">
                ·
              </span>
              <span
                className={`tabular-nums ${
                  outOfStock
                    ? 'text-[#E11D48] font-semibold'
                    : product.stock <= 15
                    ? 'text-[#D97706] font-semibold'
                    : 'text-[#059669] font-semibold'
                }`}
              >
                {outOfStock ? 'Stok Habis' : `Tersedia ${product.stock} pcs`}
              </span>
              <span aria-hidden="true" className="text-[#D6D3D1]">
                ·
              </span>
              <span className="inline-flex items-center gap-1 text-[#1C1917] tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706]" />
                {averageRating.toFixed(1)} ({displayedReviews.length} ulasan)
              </span>
            </div>

            <div className="flex items-start justify-between gap-4 mt-2">
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1C1917] leading-tight">
                {product.product_name}
              </h2>
              <button
                type="button"
                onClick={() => toggleWishlist(product.product_id, product.product_name)}
                aria-label={isWishlisted ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                className={`p-2 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                  isWishlisted
                    ? 'border-[#E11D48]/30 bg-[#E11D48]/5 text-[#E11D48]'
                    : 'border-[#E7E5E4] bg-white text-[#78716C] hover:text-[#1C1917]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#E11D48]' : ''}`} />
              </button>
            </div>

            <p className="text-2xl font-mono tabular-nums font-semibold text-[#C26D53] mt-2">
              {formatRupiah(product.price)}
            </p>

            {/* Color Variants */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium text-[#57534E]">Pilihan Warna</span>
                <span className="font-semibold text-[#1C1917]">{selectedColor}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {detail.colors.map((c) => {
                  const active = selectedColor === c.name;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSelectedColor(c.name)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'border-[#C26D53] bg-[#C26D53]/5 text-[#1C1917]'
                          : 'border-[#E7E5E4] bg-white text-[#57534E] hover:border-[#1C1917]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0 inline-flex items-center justify-center"
                        style={{ backgroundColor: c.hex }}
                      >
                        {active && (
                          <Check
                            className={`w-2.5 h-2.5 ${
                              c.name === 'Cream' ? 'text-[#1C1917]' : 'text-white'
                            }`}
                          />
                        )}
                      </span>
                      <span>{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Detail Tabs */}
            <div className="mt-6 border-b border-[#E7E5E4] flex items-center gap-6 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('desc')}
                className={`pb-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'desc'
                    ? 'border-[#C26D53] text-[#1C1917]'
                    : 'border-transparent text-[#78716C] hover:text-[#1C1917]'
                }`}
              >
                Deskripsi Lengkap
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('size')}
                className={`pb-2.5 border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activeTab === 'size'
                    ? 'border-[#C26D53] text-[#1C1917]'
                    : 'border-transparent text-[#78716C] hover:text-[#1C1917]'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>Panduan Ukuran</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('reviews')}
                className={`pb-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'reviews'
                    ? 'border-[#C26D53] text-[#1C1917]'
                    : 'border-transparent text-[#78716C] hover:text-[#1C1917]'
                }`}
              >
                Ulasan ({displayedReviews.length})
              </button>
            </div>

            <div className="mt-4 min-h-[165px]">
              {activeTab === 'desc' && (
                <div className="space-y-3 text-sm text-[#57534E] leading-relaxed">
                  <p>{detail.description}</p>
                  <div className="p-3.5 rounded-lg bg-[#FAF8F5] border border-[#E7E5E4] text-xs space-y-1.5">
                    <div className="flex justify-between gap-4">
                      <span className="text-[#78716C]">Material</span>
                      <span className="font-medium text-[#1C1917] text-right">
                        {detail.material}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[#78716C]">Perawatan</span>
                      <span className="text-[#57534E] text-right">{detail.careNote}</span>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'size' && (
                <div className="border border-[#E7E5E4] rounded-lg overflow-hidden">
                  <table className="w-full text-xs text-left border-collapse">
                    <tbody className="divide-y divide-[#E7E5E4]">
                      {detail.sizeChart.map((row) => (
                        <tr key={row.label} className="bg-white">
                          <th className="py-2.5 px-3.5 font-medium text-[#57534E] bg-[#FAF8F5] w-1/2">
                            {row.label}
                          </th>
                          <td className="py-2.5 px-3.5 font-mono tabular-nums font-medium text-[#1C1917]">
                            {row.value}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'reviews' && (
                <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                  {user ? (
                    <form
                      onSubmit={handleSubmitReview}
                      className="p-3.5 rounded-lg bg-white border border-[#E7E5E4] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1C1917]">
                          Tulis Ulasan Pembeli
                        </span>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setRatingInput(star)}
                              aria-label={`Beri ${star} bintang`}
                              className="cursor-pointer"
                            >
                              <Star
                                className={`w-4 h-4 ${
                                  star <= ratingInput
                                    ? 'fill-[#D97706] text-[#D97706]'
                                    : 'text-[#D6D3D1]'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          required
                          value={commentInput}
                          onChange={(e) => setCommentInput(e.target.value)}
                          placeholder="Bagikan pengalaman Anda tentang bahan & ukuran..."
                          className="flex-1 px-3 py-1.5 rounded-md border border-[#E7E5E4] bg-[#FAF8F5] text-xs focus:bg-white focus:outline-none focus:border-[#C26D53]"
                        />
                        <button
                          type="submit"
                          disabled={submittingReview}
                          className="px-3 py-1.5 rounded-md bg-[#1C1917] hover:bg-[#292524] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Send className="w-3 h-3" />
                          <span>{submittingReview ? 'Mengirim...' : 'Kirim'}</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E7E5E4] flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#57534E]">Ingin menulis ulasan produk ini?</span>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          openAuthModal(undefined, 'login');
                        }}
                        className="font-semibold text-[#C26D53] hover:underline cursor-pointer shrink-0"
                      >
                        Masuk Akun
                      </button>
                    </div>
                  )}

                  {loadingReviews ? (
                    <p className="text-xs text-[#78716C] py-2">Memuat ulasan...</p>
                  ) : (
                    displayedReviews.map((rev) => (
                      <div
                        key={rev.review_id}
                        className="p-3.5 rounded-lg bg-[#FAF8F5] border border-[#E7E5E4] text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#1C1917]">
                            {rev.reviewer_name} ·{' '}
                            <span className="font-normal text-[#78716C]">{rev.location}</span>
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[#D97706] font-mono tabular-nums font-semibold">
                            <Star className="w-3 h-3 fill-[#D97706]" />
                            {rev.rating}.0
                          </span>
                        </div>
                        <p className="text-[#57534E] mt-1.5 leading-relaxed">{rev.comment}</p>
                        <p className="text-[11px] text-[#78716C] mt-1">
                          {rev.review_id > 0 ? formatOrderDate(rev.created_at) : rev.created_at}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Purchase Action */}
          <div className="mt-6 pt-5 border-t border-[#E7E5E4] flex items-center gap-3">
            <div className="inline-flex items-center border border-[#E7E5E4] rounded-lg bg-[#FAF8F5]">
              <button
                type="button"
                disabled={outOfStock || qty <= 1}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Kurangi jumlah"
                className="p-2.5 text-[#57534E] hover:text-[#1C1917] disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-10 text-center text-sm font-mono tabular-nums font-semibold text-[#1C1917]">
                {outOfStock ? 0 : qty}
              </span>
              <button
                type="button"
                disabled={outOfStock || qty >= product.stock}
                onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                aria-label="Tambah jumlah"
                className="p-2.5 text-[#57534E] hover:text-[#1C1917] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={handleAdd}
              className="flex-1 py-3 px-5 rounded-lg bg-[#C26D53] hover:bg-[#A85840] disabled:bg-[#E7E5E4] disabled:text-[#78716C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>
                {outOfStock
                  ? 'Stok Habis'
                  : `Tambah ke Keranjang · ${formatRupiah(product.price * qty)}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
