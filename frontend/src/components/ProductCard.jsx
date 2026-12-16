import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreContext.jsx";
import { formatINR } from "../utils/format.js";
import { ArrowUpRightIcon, BagIcon, HeartIcon } from "./Icons.jsx";

export function ProductCard({ product }) {
  const { addToCart, isInWishlist, toggleWishlist } = useStore();
  const navigate = useNavigate();

  const variants = product.variants || [];
  const availableSizes = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const v of variants) {
      if (!seen.has(v.size)) {
        seen.add(v.size);
        list.push(v);
      }
    }
    return list;
  }, [variants]);

  const defaultVariant =
    variants.find((v) => v.size === "M" && v.stock_qty > 0) ||
    variants.find((v) => v.stock_qty > 0) ||
    variants[0];

  const [selectedSize, setSelectedSize] = useState(defaultVariant?.size || "M");
  const activeVariant =
    variants.find((v) => v.size === selectedSize && v.stock_qty > 0) ||
    variants.find((v) => v.size === selectedSize) ||
    defaultVariant;

  const hoverImage = product.images?.[1]?.image_url;
  const saved = isInWishlist(product.productId);
  const outOfStock = (product.totalStock ?? 0) <= 0;

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!activeVariant || activeVariant.stock_qty <= 0) return;
    const res = await addToCart(activeVariant.variant_id, 1);
    if (res.requiresAuth) navigate("/login");
  };

  const handleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const res = await toggleWishlist(product.productId);
    if (res.requiresAuth) navigate("/login");
  };

  return (
    <article className="product-card">
      <div className="product-image-button">
        <Link to={`/product/${product.slug}`} aria-label={`View ${product.name}`}>
          <img
            className="product-swatch"
            src={product.primaryImage}
            alt={product.name}
            loading="lazy"
          />
          {hoverImage && (
            <img
              className="product-swatch product-swatch-hover"
              src={hoverImage}
              alt=""
              aria-hidden="true"
              loading="lazy"
            />
          )}
        </Link>

        <div className="product-badges">
          <span className="product-collection">{product.categoryName}</span>
          {product.discountPercent > 0 && (
            <span className="product-badge is-discount">-{product.discountPercent}%</span>
          )}
          {product.badge && <span className="product-badge is-new">{product.badge}</span>}
        </div>

        <button
          type="button"
          className={`card-wishlist-btn${saved ? " saved" : ""}`}
          onClick={handleWishlist}
          aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
          title={saved ? "Saved in wishlist" : "Save to wishlist"}
        >
          <HeartIcon size={16} filled={saved} />
        </button>

        <Link to={`/product/${product.slug}`} className="quick-view">
          <span>View piece</span>
          <ArrowUpRightIcon size={14} />
        </Link>
      </div>

      <div className="product-body">
        <div className="product-title-row">
          <Link to={`/product/${product.slug}`} className="product-name-link">
            <h3 className="product-name">{product.name}</h3>
          </Link>
          <div className="product-price-stack">
            <span className="product-price">{formatINR(product.sellingPrice)}</span>
            {product.discountPercent > 0 && (
              <span className="product-mrp">{formatINR(product.mrpPrice)}</span>
            )}
          </div>
        </div>

        <p className="product-meta">
          {product.fabricName} · {product.fitName} · {product.gender}
        </p>

        <div className="mini-rating">
          <span className="stars" aria-hidden="true">
            {"★".repeat(Math.round(product.avgRating || 0))}
            {"☆".repeat(5 - Math.round(product.avgRating || 0))}
          </span>
          <span className="rating-count">
            {Number(product.avgRating || 0).toFixed(1)} ({product.reviewCount || 0})
          </span>
        </div>

        <div className="size-row" role="group" aria-label={`Size for ${product.name}`}>
          {availableSizes.map((v) => {
            const hasStock = variants.some((x) => x.size === v.size && x.stock_qty > 0);
            return (
              <button
                key={v.size}
                type="button"
                disabled={!hasStock}
                className={`size-chip${selectedSize === v.size ? " active" : ""}`}
                onClick={() => setSelectedSize(v.size)}
              >
                {v.size}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="btn btn-primary btn-block add-btn"
          disabled={outOfStock || !activeVariant || activeVariant.stock_qty <= 0}
          onClick={handleQuickAdd}
        >
          <BagIcon size={15} />
          <span>{outOfStock ? "Out of stock" : "Add to bag"}</span>
        </button>
      </div>
    </article>
  );
}
