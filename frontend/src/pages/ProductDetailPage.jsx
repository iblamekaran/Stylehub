import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiClient, getApiError } from "../api/client.js";
import { ArrowRightIcon, BagIcon, HeartIcon } from "../components/Icons.jsx";
import { ProductCard } from "../components/ProductCard.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useStore } from "../context/StoreContext.jsx";
import { formatDate, formatINR } from "../utils/format.js";
import { validatePincode } from "../utils/validation.js";

const SIZE_GUIDE_ROWS = [
  { size: "XS", chest: "36 in", shoulder: "16.5 in", length: "25.5 in" },
  { size: "S", chest: "38 in", shoulder: "17.0 in", length: "26.5 in" },
  { size: "M", chest: "40 in", shoulder: "18.0 in", length: "27.5 in" },
  { size: "L", chest: "42 in", shoulder: "19.0 in", length: "28.5 in" },
  { size: "XL", chest: "44 in", shoulder: "20.0 in", length: "29.5 in" },
];

export function ProductDetailPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { addToCart, isInWishlist, toggleWishlist, showToast } = useStore();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [qty, setQty] = useState(1);
  const [showSizeGuide, setShowSizeGuide] = useState(false);

  const [pincode, setPincode] = useState("");
  const [deliveryInfo, setDeliveryInfo] = useState(null);

  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const loadProduct = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await apiClient.get(`/products/${encodeURIComponent(idOrSlug)}`);
      const prod = data.product;
      setProduct(prod);
      setRelated(data.relatedProducts || []);
      setActiveImageIdx(0);
      setQty(1);

      const firstInStock = prod.variants.find((v) => v.stock_qty > 0) || prod.variants[0];
      if (firstInStock) {
        setSelectedColor(firstInStock.color);
        setSelectedSize(firstInStock.size);
      }
    } catch (err) {
      setError(getApiError(err, "Product not found."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProduct();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [idOrSlug, isAuthenticated]);

  const colors = useMemo(() => {
    if (!product) return [];
    const map = new Map();
    for (const v of product.variants) {
      if (!map.has(v.color)) {
        map.set(v.color, {
          color: v.color,
          hex: v.color_hex,
          swatch: v.swatch_image_url,
          inStock: product.variants.some((x) => x.color === v.color && x.stock_qty > 0),
        });
      }
    }
    return Array.from(map.values());
  }, [product]);

  const sizesForColor = useMemo(() => {
    if (!product) return [];
    return product.variants.filter((v) => v.color === selectedColor);
  }, [product, selectedColor]);

  const activeVariant = useMemo(() => {
    if (!product) return null;
    return (
      product.variants.find((v) => v.color === selectedColor && v.size === selectedSize) ||
      sizesForColor[0] ||
      product.variants[0] ||
      null
    );
  }, [product, selectedColor, selectedSize, sizesForColor]);

  useEffect(() => {
    if (activeVariant && qty > activeVariant.stock_qty && activeVariant.stock_qty > 0) {
      setQty(activeVariant.stock_qty);
    }
  }, [activeVariant, qty]);

  if (loading) {
    return (
      <div className="wrap page-state-box">
        <p className="loading-state">Loading piece details...</p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="wrap page-state-box">
        <div className="error-card">
          <h2>Piece unavailable</h2>
          <p>{error || "Could not find this product."}</p>
          <Link to="/shop" className="btn btn-primary">
            Back to Shop
          </Link>
        </div>
      </div>
    );
  }

  const gallery = product.images?.length ? product.images : [{ image_url: product.primaryImage, alt_text: product.name }];
  const mainImageUrl = gallery[activeImageIdx]?.image_url || product.primaryImage;
  const saved = isInWishlist(product.productId);
  const stockQty = activeVariant?.stock_qty ?? 0;

  const handleAddToBag = async () => {
    if (!activeVariant || stockQty <= 0) return;
    const res = await addToCart(activeVariant.variant_id, qty, { openDrawer: true });
    if (res.requiresAuth) navigate("/login");
  };

  const handleBuyNow = async () => {
    if (!activeVariant || stockQty <= 0) return;
    const res = await addToCart(activeVariant.variant_id, qty, { openDrawer: false });
    if (res.requiresAuth) {
      navigate("/login");
      return;
    }
    if (res.ok) navigate("/checkout");
  };

  const handleDeliveryCheck = async (e) => {
    e.preventDefault();
    const err = validatePincode(pincode);
    if (err) {
      setDeliveryInfo({ ok: false, text: err });
      return;
    }
    try {
      const { data } = await apiClient.get(`/locations/${pincode.trim()}`);
      const loc = data.location;
      if (!loc.is_serviceable) {
        setDeliveryInfo({ ok: false, text: `Delivery unavailable to ${loc.pincode}.` });
      } else {
        const place = loc.city ? `${loc.city}, ${loc.state}` : loc.pincode;
        setDeliveryInfo({
          ok: true,
          text: `Estimated ${loc.estimated_days} days to ${place} · ${
            loc.cod_available ? "COD & UPI available" : "Prepaid UPI/Card only"
          }.`,
        });
      }
    } catch (err2) {
      setDeliveryInfo({ ok: false, text: getApiError(err2, "Could not verify pincode.") });
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    setReviewSubmitting(true);
    try {
      await apiClient.post(`/products/${product.productId}/reviews`, {
        rating: Number(rating),
        title: reviewTitle.trim(),
        comment: reviewComment.trim(),
      });
      showToast("Thank you! Your verified review has been published.", "success");
      setReviewTitle("");
      setReviewComment("");
      await loadProduct();
    } catch (err2) {
      showToast(getApiError(err2, "Could not submit review."), "error");
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <section className="wrap section-pad product-detail-page">
      <nav className="breadcrumb-row" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span>/</span>
        <Link to="/shop">Shop</Link>
        <span>/</span>
        <Link to={`/shop?category=${product.categorySlug}`}>{product.categoryName}</Link>
        <span>/</span>
        <span>{product.name}</span>
      </nav>

      <div className="detail-grid">
        {/* Gallery */}
        <div className="detail-gallery">
          <div className="detail-main-frame">
            <img src={mainImageUrl} alt={product.name} />
          </div>
          <div className="modal-thumbs">
            {gallery.map((img, idx) => (
              <button
                key={img.image_url}
                type="button"
                className={`modal-thumb-btn${idx === activeImageIdx ? " active" : ""}`}
                onClick={() => setActiveImageIdx(idx)}
              >
                <img className="modal-thumb" src={img.image_url} alt={img.alt_text || product.name} />
              </button>
            ))}
          </div>
        </div>

        {/* Info & Controls */}
        <div className="detail-info">
          <div className="modal-kicker-row">
            <span className="modal-collection-tag">{product.categoryName}</span>
            <span className="modal-collection-tag">{product.gender}</span>
            {product.badge && <span className="modal-badge-tag">{product.badge}</span>}
          </div>

          <h1 className="detail-title">{product.name}</h1>
          <p className="detail-subtitle">{product.subtitle}</p>

          <div className="detail-price-row">
            <span className="detail-price">{formatINR(product.sellingPrice)}</span>
            {product.discountPercent > 0 && (
              <>
                <span className="detail-mrp">{formatINR(product.mrpPrice)}</span>
                <span className="detail-discount-pill">{product.discountPercent}% OFF</span>
              </>
            )}
          </div>

          <div className="modal-rating">
            <span className="stars">
              {"★".repeat(Math.round(product.avgRating || 0))}
              {"☆".repeat(5 - Math.round(product.avgRating || 0))}
            </span>
            <span className="rating-count">
              {Number(product.avgRating || 0).toFixed(1)} ({product.reviewCount} verified review
              {product.reviewCount === 1 ? "" : "s"})
            </span>
          </div>

          <p className="detail-description">{product.description}</p>

          {/* Colors */}
          <div className="modal-color-block">
            <span className="modal-block-label">
              Color: <strong>{selectedColor}</strong>
            </span>
            <div className="color-pill-row">
              {colors.map((c) => (
                <button
                  key={c.color}
                  type="button"
                  className={`color-pill-btn${selectedColor === c.color ? " active" : ""}`}
                  onClick={() => {
                    setSelectedColor(c.color);
                    const match = product.variants.find((v) => v.color === c.color && v.stock_qty > 0);
                    if (match) setSelectedSize(match.size);
                  }}
                >
                  <span className="color-dot" style={{ backgroundColor: c.hex }} />
                  <span>{c.color}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Sizes + Live Stock */}
          <div className="modal-selector-group">
            <div className="size-head-row">
              <span className="modal-block-label">
                Size: <strong>{selectedSize}</strong>
              </span>
              <button
                type="button"
                className="size-guide-btn"
                onClick={() => setShowSizeGuide((v) => !v)}
              >
                {showSizeGuide ? "Hide Size Guide" : "Size Guide"}
              </button>
            </div>

            <div className="street-size-row">
              {sizesForColor.map((v) => (
                <button
                  key={v.variant_id}
                  type="button"
                  disabled={v.stock_qty <= 0}
                  className={`street-size-box${selectedSize === v.size ? " active" : ""}`}
                  onClick={() => setSelectedSize(v.size)}
                >
                  {v.size}
                </button>
              ))}
            </div>

            <p className={`stock-pill ${stockQty === 0 ? "out" : stockQty <= 5 ? "low" : "ok"}`}>
              {stockQty === 0
                ? "Out of stock for this variant"
                : stockQty <= 5
                ? `Hurry — only ${stockQty} left in stock!`
                : `In stock (${stockQty} units ready to ship)`}
            </p>

            {showSizeGuide && (
              <div className="size-guide-table-wrap">
                <table className="size-guide-table">
                  <thead>
                    <tr>
                      <th>Size</th>
                      <th>Chest</th>
                      <th>Shoulder</th>
                      <th>Length</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SIZE_GUIDE_ROWS.map((row) => (
                      <tr key={row.size} className={selectedSize === row.size ? "active-row" : ""}>
                        <td>{row.size}</td>
                        <td>{row.chest}</td>
                        <td>{row.shoulder}</td>
                        <td>{row.length}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Quantity + Add to Cart + Buy Now + Wishlist */}
          <div className="detail-cta-block">
            <div className="street-cta-top">
              <div className="street-qty-box">
                <button
                  type="button"
                  disabled={qty <= 1 || stockQty === 0}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                >
                  −
                </button>
                <span className="qty-display">{qty}</span>
                <button
                  type="button"
                  disabled={qty >= stockQty || stockQty === 0}
                  onClick={() => setQty((q) => Math.min(stockQty, q + 1))}
                >
                  +
                </button>
              </div>

              <button
                type="button"
                className="btn btn-primary detail-add-btn"
                disabled={stockQty <= 0}
                onClick={handleAddToBag}
              >
                <BagIcon size={16} />
                <span>
                  {stockQty <= 0
                    ? "Out of Stock"
                    : `Add to Bag — ${formatINR(product.sellingPrice * qty)}`}
                </span>
              </button>

              <button
                type="button"
                className={`btn btn-outline wishlist-square-btn${saved ? " saved" : ""}`}
                onClick={async () => {
                  const res = await toggleWishlist(product.productId);
                  if (res.requiresAuth) navigate("/login");
                }}
                aria-label="Toggle wishlist"
              >
                <HeartIcon size={18} filled={saved} />
              </button>
            </div>

            <button
              type="button"
              className="street-buy-now-btn"
              disabled={stockQty <= 0}
              onClick={handleBuyNow}
            >
              BUY NOW
            </button>
          </div>

          {/* Delivery Estimator */}
          <form className="delivery-check-block" onSubmit={handleDeliveryCheck}>
            <div className="delivery-head-row">
              <span className="delivery-label">CHECK DELIVERY (PINCODE DB)</span>
              <span className="delivery-partner">StyleHub Express</span>
            </div>
            <div className="delivery-input-wrap">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="Enter 6-digit pincode (e.g. 140401)"
                value={pincode}
                onChange={(e) => {
                  setPincode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  setDeliveryInfo(null);
                }}
              />
              <button type="submit" className="delivery-arrow-btn" aria-label="Check delivery">
                <ArrowRightIcon size={16} />
              </button>
            </div>
            {deliveryInfo && (
              <p className={`delivery-status ${deliveryInfo.ok ? "ok" : "err"}`}>
                {deliveryInfo.text}
              </p>
            )}
          </form>

          {/* Specs Card */}
          <div className="specs-card">
            <div>
              <strong>Fabric</strong>
              <span>{product.fabricComposition}</span>
            </div>
            <div>
              <strong>Fit</strong>
              <span>{product.fitName}</span>
            </div>
            <div>
              <strong>Care</strong>
              <span>{product.careInstructions}</span>
            </div>
            <div>
              <strong>SKU</strong>
              <span>{activeVariant?.variant_sku || product.sku}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Verified Reviews */}
      <section className="reviews-section" id="reviews">
        <div className="reviews-grid">
          <div>
            <h2>Customer Reviews ({product.reviews?.length || 0})</h2>
            {!product.reviews || product.reviews.length === 0 ? (
              <p className="empty-msg">No verified reviews yet for this piece.</p>
            ) : (
              <ul className="review-list">
                {product.reviews.map((r) => (
                  <li key={r.review_id} className="review-entry">
                    <div className="review-entry-head">
                      <div>
                        <strong>{r.full_name || r.username}</strong>
                        <span className="verified-badge">Verified Buyer</span>
                      </div>
                      <span className="stars">
                        {"★".repeat(r.rating)}
                        {"☆".repeat(5 - r.rating)}
                      </span>
                    </div>
                    {r.title && <p className="review-title">{r.title}</p>}
                    <p>{r.comment}</p>
                    <small className="review-date">{formatDate(r.created_at)}</small>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="review-form-card">
            <h3>Write a Verified Review</h3>
            {!isAuthenticated ? (
              <div className="review-gate-box">
                <p>Log in with a customer account that has received this piece in a DELIVERED order.</p>
                <Link to="/login" className="btn btn-outline">
                  Log in to review
                </Link>
              </div>
            ) : !product.canReview ? (
              <div className="review-gate-box">
                <p>
                  Only customers with a <strong>DELIVERED</strong> order containing this piece can
                  submit one verified review.
                </p>
                <Link to="/orders" className="link-helper">
                  Check your order statuses →
                </Link>
              </div>
            ) : (
              <form className="auth-form" onSubmit={handleSubmitReview}>
                <div className="field">
                  <label htmlFor="rating">Rating (1–5)</label>
                  <select id="rating" value={rating} onChange={(e) => setRating(e.target.value)}>
                    <option value="5">5 — Excellent</option>
                    <option value="4">4 — Good</option>
                    <option value="3">3 — Okay</option>
                    <option value="2">2 — Fair</option>
                    <option value="1">1 — Poor</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="reviewTitle">Headline (optional)</label>
                  <input
                    id="reviewTitle"
                    type="text"
                    maxLength={100}
                    placeholder="Summarize your fit & fabric impression"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="reviewComment">Review</label>
                  <textarea
                    id="reviewComment"
                    rows="3"
                    required
                    minLength={4}
                    maxLength={600}
                    placeholder="Share thoughts on sizing, fabric weight, and finish"
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-block" disabled={reviewSubmitting}>
                  {reviewSubmitting ? "Submitting..." : "Publish Verified Review"}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="section-pad">
          <h2 className="section-title">You May Also Like</h2>
          <div className="catalog-grid four-col">
            {related.map((p) => (
              <ProductCard key={p.productId} product={p} />
            ))}
          </div>
        </section>
      )}
    </section>
  );
}
