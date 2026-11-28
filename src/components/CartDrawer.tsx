import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext.tsx';
import { formatRupiah } from '../lib/format.ts';
import { ProductImage } from './ProductImage.tsx';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartSubtotal,
    updateCartQty,
    removeFromCart,
    user,
    openAuthModal,
  } = useApp();
  const navigate = useNavigate();

  if (!cartOpen) return null;

  const handleCheckout = () => {
    setCartOpen(false);
    if (!user) {
      openAuthModal('/checkout', 'login');
      return;
    }
    navigate('/checkout');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#1C1917]/40 backdrop-blur-[2px] transition-opacity"
        onClick={() => setCartOpen(false)}
      />

      <aside className="relative w-full max-w-md bg-white h-full border-l border-[#E7E5E4] flex flex-col z-10 shadow-xl">
        <div className="px-6 py-5 border-b border-[#E7E5E4] flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
              Keranjang Belanja
            </h2>
            <p className="text-xs text-[#78716C] mt-0.5">
              Periksa koleksi pilihan Anda sebelum pembayaran
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Tutup keranjang"
            className="p-2 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-[#FAF8F5] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 rounded-full bg-[#FAF8F5] border border-[#E7E5E4] flex items-center justify-center mb-4">
                <ShoppingBag className="w-6 h-6 text-[#78716C]" strokeWidth={1.5} />
              </div>
              <p className="text-base font-medium text-[#1C1917]">Keranjang Anda masih kosong</p>
              <p className="text-sm text-[#78716C] mt-1 max-w-xs">
                Jelajahi koleksi pashmina, blouse, rok, dan outer kami di katalog publik.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/');
                }}
                className="mt-5 px-5 py-2.5 rounded-lg bg-[#1C1917] text-white text-sm font-medium hover:bg-[#292524] transition-colors cursor-pointer"
              >
                Lihat Katalog
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E7E5E4]">
              {cart.map(({ product, quantity, variant }) => (
                <li key={`${product.product_id}-${variant || 'default'}`} className="py-4 flex gap-4">
                  <div className="w-20 h-24 rounded-lg overflow-hidden bg-[#FAF8F5] border border-[#E7E5E4] shrink-0">
                    <ProductImage
                      src={product.image_url}
                      alt={product.product_name}
                      category={product.category}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#1C1917] truncate">
                          {product.product_name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => removeFromCart(product.product_id, variant)}
                          aria-label={`Hapus ${product.product_name}`}
                          className="text-[#78716C] hover:text-[#E11D48] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-[#78716C] mt-0.5">
                        {product.category}
                        {variant ? ` · Warna: ${variant}` : ''} · Stok: {product.stock}
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center border border-[#E7E5E4] rounded-lg bg-[#FAF8F5]">
                        <button
                          type="button"
                          onClick={() => updateCartQty(product.product_id, quantity - 1, variant)}
                          aria-label="Kurangi jumlah"
                          className="p-1.5 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-mono tabular-nums font-medium text-[#1C1917]">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(product.product_id, quantity + 1, variant)}
                          disabled={quantity >= product.stock}
                          aria-label="Tambah jumlah"
                          className="p-1.5 text-[#57534E] hover:text-[#1C1917] disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <span className="text-sm font-semibold font-mono tabular-nums text-[#1C1917]">
                        {formatRupiah(product.price * quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cart.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E7E5E4] bg-[#FAF8F5]">
            <div className="flex items-center justify-between text-sm mb-4">
              <span className="text-[#57534E]">Subtotal Produk</span>
              <span className="text-lg font-semibold font-mono tabular-nums text-[#1C1917]">
                {formatRupiah(cartSubtotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCheckout}
              className="w-full py-3 px-5 rounded-lg bg-[#C26D53] hover:bg-[#A85840] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Checkout Sekarang</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
