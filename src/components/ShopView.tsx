import React, { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  ChevronDown,
  LocateFixed,
  Search,
  Minus,
  Plus,
  ShoppingBag,
  ChevronRight,
  Milk,
  CalendarClock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { type Product } from '../types';
import { FARM_PRODUCTS } from '../utils/productCatalog';
import { BrandLogo } from './BrandLogo';

interface ShopViewProps {
  onOpenLocationPicker: () => void;
  onViewCart: () => void;
  onOpenPlans?: () => void;
}

const CATEGORY_TABS = ['All', 'Milk', 'Curd', 'Paneer', 'Ghee'];

export const ShopView: React.FC<ShopViewProps> = ({
  onOpenLocationPicker,
  onViewCart,
  onOpenPlans,
}) => {
  const {
    cart,
    addToCart,
    updateQuantity,
    itemTotal,
    totalCartItems,
    locationAddress,
    locationLoading,
    refreshCurrentLocation,
    showToast,
  } = useApp();

  const [isLoading, setIsLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsLoading(false);
    }, 400);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      setSearchQuery(value.trim().toLowerCase());
    }, 220);
  };

  const filteredProducts = FARM_PRODUCTS.filter((p) => {
    const matchesSearch = searchQuery
      ? p.title.toLowerCase().includes(searchQuery) ||
        p.desc.toLowerCase().includes(searchQuery)
      : true;
    const matchesCategory =
      activeCategory === 'All'
        ? true
        : p.category.toLowerCase() === activeCategory.toLowerCase();
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="min-h-full bg-[#FAF6EC] pb-36 md:pb-28">
      {/* Location & Search Header */}
      <div className="bg-white/95 backdrop-blur border-b border-[#E3D7BC] sticky top-0 md:top-16 z-20">
        <div className="max-w-5xl mx-auto px-4 pt-3 pb-3 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Show brand logo directly in header on mobile */}
              <div className="md:hidden shrink-0">
                <BrandLogo size="sm" />
              </div>

              <button
                type="button"
                onClick={onOpenLocationPicker}
                className="flex items-center gap-2 text-left min-w-0 group focus:outline-none"
              >
                <div className="hidden md:flex w-9 h-9 rounded-xl bg-[#F4EDE0] text-[#13361C] items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-sm sm:text-base text-[#13361C] whitespace-nowrap">
                      Delivery in 10 mins
                    </span>
                    <ChevronDown className="w-4 h-4 text-[#4F3017] shrink-0 group-hover:translate-y-0.5 transition-transform" />
                  </div>
                  <p className="text-xs text-[#665B4B] truncate max-w-[54vw] sm:max-w-md flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#5E8439] md:hidden shrink-0" />
                    <span className="truncate">{locationAddress}</span>
                  </p>
                </div>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void refreshCurrentLocation()}
              aria-label="Refresh current location"
              className="w-9 h-9 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC] hover:bg-[#EDE2C6] flex items-center justify-center text-[#13361C] shrink-0 transition-colors"
            >
              {locationLoading ? (
                <span className="w-4 h-4 border-2 border-[#13361C]/25 border-t-[#13361C] rounded-full animate-spin" />
              ) : (
                <LocateFixed className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#665B4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search for milk, paneer, ghee..."
              aria-label="Search products"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF6EC] border border-[#E3D7BC] text-sm text-[#1B241C] placeholder:text-[#665B4B] focus:outline-none focus:bg-white focus:border-[#13361C] focus:ring-2 focus:ring-[#5E8439]/20 transition-all"
            />
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 pt-4 sm:pt-6 space-y-6">
        {!searchQuery && (
          <>
            {/* Signature Jaanu's Farm Brand Hero Card */}
            <section className="rounded-3xl bg-gradient-to-br from-[#13361C] via-[#173F22] to-[#0E2915] text-[#FBF6E9] overflow-hidden border border-[#5E8439]/35 shadow-lg shadow-[#13361C]/15">
              <div className="flex items-center justify-between gap-4 p-5 sm:p-8">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold tracking-wide text-[#E6D4A3]">
                    Jaanu&apos;s Farm &middot; Morning Harvest
                  </p>
                  <h2 className="mt-1.5 font-display text-2xl sm:text-4xl font-semibold tracking-tight leading-[1.15] text-balance text-white">
                    Pure as Mother&apos;s Milk.
                  </h2>
                  <p className="mt-2 text-xs sm:text-sm text-[#DCE5D8] max-w-md leading-relaxed">
                    Farm-chilled cow, buffalo, and organic milk plus fresh
                    paneer delivered to your door in 10 minutes.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-[#E6D4A3]">
                    <span>Chilled at 4&deg;C</span>
                    <span aria-hidden="true">&middot;</span>
                    <span>Zero preservatives</span>
                    <span aria-hidden="true">&middot;</span>
                    <span>Daily batch</span>
                  </div>
                </div>

                <div className="shrink-0 p-1 sm:p-1.5 rounded-full bg-[#EDE2C6]/25 ring-2 ring-[#E6D4A3]/60 shadow-xl">
                  <BrandLogo
                    size="md"
                    ring={false}
                    className="sm:w-32 sm:h-32 md:w-36 md:h-36"
                  />
                </div>
              </div>
            </section>

            {/* Daily / Monthly / Annual Milk Subscription Banner */}
            {onOpenPlans && (
              <button
                type="button"
                onClick={onOpenPlans}
                className="w-full text-left rounded-2xl bg-white border border-[#D9C79B] hover:border-[#13361C] hover:bg-[#FDFBF4] transition-colors p-4 flex items-center gap-3.5 shadow-sm"
              >
                <div className="w-11 h-11 rounded-xl bg-[#13361C] text-[#E6D4A3] flex items-center justify-center shrink-0">
                  <CalendarClock className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#13361C] leading-tight">
                    Milk Subscription Plans · Save up to 15%
                  </p>
                  <p className="text-xs text-[#665B4B] mt-0.5 truncate">
                    Daily, alternate-day &amp; day-by-day pricing for Monthly &amp; Annual plans
                  </p>
                </div>
                <span className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#ECF4EE] text-[#13361C] text-xs font-bold shrink-0">
                  View Plans
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
                <ChevronRight className="w-4 h-4 text-[#4F3017] sm:hidden shrink-0" />
              </button>
            )}

            {/* Category Segmented Bar */}
            <section>
              <div className="flex items-center justify-between mb-2.5">
                <h2 className="text-sm font-bold text-[#4F3017]">
                  Shop by Category
                </h2>
                <span className="text-xs text-[#665B4B] tabular-nums">
                  {filteredProducts.length}{' '}
                  {filteredProducts.length === 1 ? 'item' : 'items'}
                </span>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {CATEGORY_TABS.map((cat) => {
                  const isActive = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                        isActive
                          ? 'bg-[#13361C] text-[#FBF6E9] border-[#13361C]'
                          : 'bg-white text-[#4F3017] border-[#E3D7BC] hover:border-[#5E8439] hover:text-[#13361C]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* Product Grid */}
        <section>
          {!searchQuery && (
            <div className="flex items-baseline justify-between mb-3.5">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#13361C]">
                {activeCategory === 'All' ? 'Daily Bestsellers' : activeCategory}
              </h2>
              <span className="text-xs text-[#665B4B] italic">
                From our pasture
              </span>
            </div>
          )}

          {isLoading ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl border border-[#E3D7BC] overflow-hidden"
                >
                  <div className="aspect-[4/3] animate-shimmer" />
                  <div className="p-3.5 space-y-2.5">
                    <div className="h-3 w-20 rounded animate-shimmer" />
                    <div className="h-4 w-3/4 rounded animate-shimmer" />
                    <div className="h-3 w-1/2 rounded animate-shimmer" />
                    <div className="flex justify-between items-center pt-2">
                      <div className="h-5 w-10 rounded animate-shimmer" />
                      <div className="h-8 w-16 rounded-lg animate-shimmer" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-16 px-6 text-center bg-white rounded-2xl border border-[#E3D7BC]">
              <BrandLogo size="md" className="mx-auto mb-3 opacity-85" />
              <p className="text-sm font-semibold text-[#13361C]">
                No items available in {activeCategory} yet
              </p>
              <p className="mt-1 text-xs text-[#665B4B]">
                Try switching back to All or searching for milk and paneer.
              </p>
              {activeCategory !== 'All' && (
                <button
                  type="button"
                  onClick={() => setActiveCategory('All')}
                  className="mt-4 px-5 py-2 rounded-xl bg-[#13361C] text-[#FBF6E9] text-xs font-semibold hover:bg-[#0E2915] transition-colors"
                >
                  View All Products
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
              {filteredProducts.map((product) => {
                const cartIndex = cart.findIndex(
                  (c) => c.title === product.title
                );
                const qty = cartIndex !== -1 ? cart[cartIndex].quantity : 0;
                return (
                  <ProductCard
                    key={product.id}
                    product={product}
                    qty={qty}
                    onAdd={() => {
                      addToCart(product.title, product.price, product.image);
                      showToast(`Added ${product.title} to cart`, 'success');
                    }}
                    onIncrement={() => updateQuantity(cartIndex, 1)}
                    onDecrement={() => updateQuantity(cartIndex, -1)}
                  />
                );
              })}
            </div>
          )}
        </section>

        {/* Quiet Brand Footer */}
        <footer className="pt-4 pb-2 flex flex-col items-center text-center border-t border-[#E3D7BC]/70">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="xs" />
            <span className="font-display text-base font-semibold text-[#13361C]">
              Jaanu&apos;s Farm
            </span>
          </div>
          <p className="mt-1 text-xs font-medium text-[#4F3017] italic">
            Pure as Mother&apos;s Milk
          </p>
        </footer>
      </div>

      {/* Persistent Floating Cart Bar */}
      {totalCartItems > 0 && (
        <div className="fixed bottom-20 md:bottom-6 left-4 right-4 z-30 max-w-xl mx-auto">
          <button
            type="button"
            onClick={onViewCart}
            className="w-full px-4 py-3 rounded-2xl bg-[#13361C] text-[#FBF6E9] border border-[#5E8439]/40 shadow-xl shadow-[#13361C]/25 hover:bg-[#0E2915] transition-all flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <ShoppingBag className="w-4 h-4 text-[#E6D4A3]" />
              </div>
              <div className="text-left">
                <p className="text-[11px] font-medium text-[#E6D4A3] tabular-nums">
                  {totalCartItems} {totalCartItems === 1 ? 'item' : 'items'} in
                  cart
                </p>
                <p className="text-base font-bold tabular-nums leading-tight">
                  ₹{itemTotal}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 text-sm font-semibold whitespace-nowrap pr-1">
              <span>View Cart</span>
              <ChevronRight className="w-4 h-4 text-[#E6D4A3]" />
            </div>
          </button>
        </div>
      )}
    </div>
  );
};

interface ProductCardProps {
  product: Product;
  qty: number;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
}

const ProductCard: React.FC<ProductCardProps> = ({
  product,
  qty,
  onAdd,
  onIncrement,
  onDecrement,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="group bg-white rounded-2xl border border-[#E3D7BC] overflow-hidden flex flex-col hover:border-[#5E8439] hover:shadow-lg hover:shadow-[#4F3017]/10 transition-all duration-200">
      <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFE7D6] relative">
        {!imgFailed ? (
          <img
            src={product.image}
            alt={product.title}
            onError={() => setImgFailed(true)}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[#13361C]/50">
            <Milk className="w-10 h-10 stroke-[1.5]" />
          </div>
        )}
      </div>

      <div className="p-3.5 flex flex-col flex-1 border-t border-[#EFE7D6]">
        <p className="text-[11px] font-medium text-[#5E8439] truncate">
          {product.tag} &middot; 10 min drop
        </p>

        <h3 className="mt-1 font-display text-[17px] font-semibold text-[#13361C] truncate leading-snug">
          {product.title}
        </h3>
        <p className="text-xs text-[#665B4B] truncate mt-0.5">{product.desc}</p>

        <div className="mt-auto pt-3.5 flex items-center justify-between gap-2">
          <span className="text-base font-bold text-[#4F3017] tabular-nums">
            {product.price}
          </span>

          {qty === 0 ? (
            <button
              type="button"
              onClick={onAdd}
              className="h-8 px-4 rounded-lg border border-[#13361C] bg-white text-[#13361C] text-xs font-bold hover:bg-[#13361C] hover:text-[#FBF6E9] transition-colors whitespace-nowrap"
            >
              Add
            </button>
          ) : (
            <div className="h-8 flex items-center rounded-lg bg-[#13361C] text-[#FBF6E9] overflow-hidden">
              <button
                type="button"
                aria-label={`Remove one ${product.title}`}
                onClick={onDecrement}
                className="w-7 h-full flex items-center justify-center hover:bg-[#0E2915] transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="min-w-[1.4rem] text-center text-xs font-bold tabular-nums">
                {qty}
              </span>
              <button
                type="button"
                aria-label={`Add one more ${product.title}`}
                onClick={onIncrement}
                className="w-7 h-full flex items-center justify-center hover:bg-[#0E2915] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
