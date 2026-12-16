import React from "react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext.jsx";
import { formatINR } from "../utils/format.js";

export function WishlistPage() {
  const { wishlistItems, toggleWishlist } = useStore();

  return (
    <section className="wrap section-pad">
      <div className="section-head-row">
        <div>
          <p className="eyebrow">SAVED WARDROBE</p>
          <h1 className="section-title">My Wishlist ({wishlistItems.length})</h1>
        </div>
        <Link to="/shop" className="btn btn-outline">
          Explore More
        </Link>
      </div>

      {wishlistItems.length === 0 ? (
        <div className="catalog-empty">
          <p>Your wishlist is empty. Tap the heart on any piece to save it here.</p>
          <Link to="/shop" className="btn btn-primary">
            Browse Shop
          </Link>
        </div>
      ) : (
        <div className="catalog-grid four-col">
          {wishlistItems.map((item) => (
            <article key={item.productId} className="product-card">
              <div className="product-image-button">
                <Link to={`/product/${item.slug}`}>
                  <img className="product-swatch" src={item.primaryImage} alt={item.name} />
                </Link>
              </div>
              <div className="product-body">
                <div className="product-title-row">
                  <Link to={`/product/${item.slug}`} className="product-name-link">
                    <h3 className="product-name">{item.name}</h3>
                  </Link>
                  <span className="product-price">{formatINR(item.sellingPrice)}</span>
                </div>
                <p className="product-meta">
                  {item.categoryName} · {item.gender}
                </p>
                <div className="drawer-btn-pair">
                  <Link to={`/product/${item.slug}`} className="btn btn-primary">
                    Select Size
                  </Link>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => toggleWishlist(item.productId)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
