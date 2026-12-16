import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiClient, getApiError } from "../api/client.js";
import { ArrowUpRightIcon, ShieldIcon, TruckIcon } from "../components/Icons.jsx";
import { ProductCard } from "../components/ProductCard.jsx";
import { useStore } from "../context/StoreContext.jsx";

export function HomePage() {
  const { showToast } = useStore();
  const [categories, setCategories] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [trending, setTrending] = useState([]);
  const [bestSellers, setBestSellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newsEmail, setNewsEmail] = useState("");
  const [newsSending, setNewsSending] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadHome() {
      setLoading(true);
      setError("");
      try {
        const [catRes, newRes, trendRes, bestRes] = await Promise.all([
          apiClient.get("/categories"),
          apiClient.get("/products?section=new&limit=4"),
          apiClient.get("/products?section=trending&limit=4"),
          apiClient.get("/products?section=bestseller&limit=4"),
        ]);
        if (!active) return;
        setCategories(catRes.data.categories || []);
        setNewArrivals(newRes.data.products || []);
        setTrending(trendRes.data.products || []);
        setBestSellers(bestRes.data.products || []);
      } catch (err) {
        if (active) setError(getApiError(err, "Unable to load storefront catalog."));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadHome();
    return () => {
      active = false;
    };
  }, []);

  const handleNewsletter = async (e) => {
    e.preventDefault();
    if (!newsEmail.trim()) return;
    setNewsSending(true);
    try {
      const { data } = await apiClient.post("/newsletter/subscribe", { email: newsEmail.trim() });
      showToast(data.message || "Subscribed!", "success");
      setNewsEmail("");
    } catch (err) {
      showToast(getApiError(err, "Subscription failed."), "error");
    } finally {
      setNewsSending(false);
    }
  };

  return (
    <div className="home-page">
      {/* 1. Editorial Hero */}
      <section className="hero" id="top">
        <div className="hero-backdrop" aria-hidden="true" />
        <div className="wrap hero-inner">
          <div className="hero-content">
            <p className="hero-kicker">STYLEHUB STUDIO · SEASON 03</p>
            <h1>
              Discover Your Style.
              <br />
              Define Your Look.
            </h1>
            <p className="hero-sub">
              A considered wardrobe built around heavyweight outerwear, breathable natural
              fibres, and tailored silhouettes.
            </p>
            <div className="hero-cta-row">
              <Link to="/shop" className="btn btn-hero-primary">
                Shop all pieces
                <ArrowUpRightIcon size={15} />
              </Link>
              <Link to="/shop?category=jackets-outerwear" className="btn btn-hero-ghost">
                Explore Jackets Edit
              </Link>
            </div>
            <div className="hero-metrics">
              <div className="hero-metric">
                <strong>16</strong>
                <span>Curated Pieces</span>
              </div>
              <div className="hero-metric">
                <strong>{categories.length || 5}</strong>
                <span>Collections</span>
              </div>
              <div className="hero-metric">
                <strong>₹2,500+</strong>
                <span>Free India Shipping</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="wrap section-pad">
          <div className="error-card">
            <p>{error}</p>
          </div>
        </div>
      )}

      {/* 2. Collections / Categories Strip */}
      <section className="wrap section-pad">
        <div className="section-head-row">
          <div>
            <p className="eyebrow">CURATED COLLECTIONS</p>
            <h2 className="section-title">Shop by Category</h2>
          </div>
          <Link to="/shop" className="link-arrow">
            View full catalog <ArrowUpRightIcon size={15} />
          </Link>
        </div>

        {loading ? (
          <div className="loading-grid">Loading collections...</div>
        ) : (
          <div className="category-cards-grid">
            {categories.map((cat) => (
              <Link
                key={cat.category_id}
                to={`/shop?category=${cat.slug}`}
                className="category-showcase-card"
              >
                <div className="category-img-wrap">
                  <img src={cat.image_url || "/images/p1-1.jpg"} alt={cat.name} loading="lazy" />
                </div>
                <div className="category-card-body">
                  <h3>{cat.name}</h3>
                  <span>{cat.product_count} pieces</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 3. New Arrivals */}
      <section className="wrap section-pad">
        <div className="section-head-row">
          <div>
            <p className="eyebrow">JUST LANDED</p>
            <h2 className="section-title">New Arrivals</h2>
          </div>
          <Link to="/shop?section=new" className="link-arrow">
            Shop new arrivals <ArrowUpRightIcon size={15} />
          </Link>
        </div>

        {loading ? (
          <div className="loading-grid">Loading new arrivals...</div>
        ) : newArrivals.length === 0 ? (
          <p className="empty-msg">No new arrivals available right now.</p>
        ) : (
          <div className="catalog-grid four-col">
            {newArrivals.map((p) => (
              <ProductCard key={p.productId} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* 4. Men / Women Editorial Split */}
      <section className="wrap section-pad">
        <div className="gender-split-grid">
          <Link to="/shop?gender=Men" className="gender-banner-card">
            <img src="/images/p7-1.jpg" alt="Menswear Outerwear Edit" loading="lazy" />
            <div className="gender-banner-overlay">
              <p className="eyebrow">TAILORED OUTERWEAR & STAPLES</p>
              <h3>Men&apos;s Collection</h3>
              <span className="btn btn-hero-primary">Shop Men</span>
            </div>
          </Link>
          <Link to="/shop?gender=Women" className="gender-banner-card">
            <img src="/images/p6-1.jpg" alt="Womenswear Fluid Silhouettes" loading="lazy" />
            <div className="gender-banner-overlay">
              <p className="eyebrow">FLUID SILHOUETTES & KNITS</p>
              <h3>Women&apos;s Collection</h3>
              <span className="btn btn-hero-primary">Shop Women</span>
            </div>
          </Link>
        </div>
      </section>

      {/* 5. Trending Now */}
      <section className="wrap section-pad">
        <div className="section-head-row">
          <div>
            <p className="eyebrow">MOST COVETED</p>
            <h2 className="section-title">Trending Now</h2>
          </div>
          <Link to="/shop?section=trending" className="link-arrow">
            See trending edit <ArrowUpRightIcon size={15} />
          </Link>
        </div>

        {loading ? (
          <div className="loading-grid">Loading trending pieces...</div>
        ) : (
          <div className="catalog-grid four-col">
            {trending.map((p) => (
              <ProductCard key={p.productId} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* 6. Editorial Promo Band */}
      <section className="wrap section-pad">
        <div className="promo-band">
          <div className="promo-copy">
            <p className="eyebrow">SEASONAL OFFER</p>
            <h2>Up to 25% Off Considered Wardrobe Essentials</h2>
            <p>
              Every discount is verified directly in MySQL at checkout, paired with real-time
              variant stock reservation and free shipping over ₹2,500.
            </p>
            <div className="promo-badges-row">
              <span><TruckIcon size={15} /> Fast Dispatch</span>
              <span><ShieldIcon size={15} /> Verified Reviews Only</span>
            </div>
          </div>
          <Link to="/shop?sort=price_asc" className="btn btn-primary promo-cta">
            Explore Offers <ArrowUpRightIcon size={15} />
          </Link>
        </div>
      </section>

      {/* 7. Best Sellers */}
      <section className="wrap section-pad">
        <div className="section-head-row">
          <div>
            <p className="eyebrow">STUDIO FAVORITES</p>
            <h2 className="section-title">Best Sellers</h2>
          </div>
          <Link to="/shop?section=bestseller" className="link-arrow">
            Browse best sellers <ArrowUpRightIcon size={15} />
          </Link>
        </div>

        {loading ? (
          <div className="loading-grid">Loading best sellers...</div>
        ) : (
          <div className="catalog-grid four-col">
            {bestSellers.map((p) => (
              <ProductCard key={p.productId} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* 8. Newsletter Banner */}
      <section className="wrap section-pad">
        <div className="newsletter-box">
          <div>
            <p className="eyebrow">THE STUDIO DISPATCH</p>
            <h2>Get early access to new drops & restocks.</h2>
            <p>No spam — only seasonal lookbooks and back-in-stock alerts.</p>
          </div>
          <form className="newsletter-form" onSubmit={handleNewsletter}>
            <input
              type="email"
              required
              placeholder="Enter your email address"
              value={newsEmail}
              onChange={(e) => setNewsEmail(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={newsSending}>
              {newsSending ? "Subscribing..." : "Subscribe"}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
