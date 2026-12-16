import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiClient, getApiError } from "../api/client.js";
import { SearchIcon, XIcon } from "../components/Icons.jsx";
import { ProductCard } from "../components/ProductCard.jsx";

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [filtersMeta, setFiltersMeta] = useState({
    categories: [],
    fabrics: [],
    fits: [],
    genders: ["Men", "Women", "Unisex"],
  });
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const q = searchParams.get("q") || "";
  const category = searchParams.get("category") || "";
  const gender = searchParams.get("gender") || "";
  const fabric = searchParams.get("fabric") || "";
  const fit = searchParams.get("fit") || "";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const section = searchParams.get("section") || "";
  const sort = searchParams.get("sort") || "featured";
  const page = Number.parseInt(searchParams.get("page") || "1", 10) || 1;

  const [searchInput, setSearchInput] = useState(q);

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    apiClient
      .get("/products/filters")
      .then(({ data }) => {
        if (data.filters) setFiltersMeta(data.filters);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    async function loadProducts() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        if (q) params.set("q", q);
        if (category) params.set("category", category);
        if (gender) params.set("gender", gender);
        if (fabric) params.set("fabric", fabric);
        if (fit) params.set("fit", fit);
        if (minPrice) params.set("minPrice", minPrice);
        if (maxPrice) params.set("maxPrice", maxPrice);
        if (section) params.set("section", section);
        if (sort) params.set("sort", sort);
        params.set("page", String(page));
        params.set("limit", "8");

        const { data } = await apiClient.get(`/products?${params.toString()}`);
        if (!active) return;
        setProducts(data.products || []);
        setPagination(data.pagination || { page: 1, limit: 8, total: 0, totalPages: 1 });
      } catch (err) {
        if (active) setError(getApiError(err, "Failed to fetch products."));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadProducts();
    return () => {
      active = false;
    };
  }, [q, category, gender, fabric, fit, minPrice, maxPrice, section, sort, page]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.set("page", "1");
    setSearchParams(next);
  };

  const resetAll = () => {
    setSearchInput("");
    setSearchParams({});
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    updateParam("q", searchInput.trim());
  };

  return (
    <section className="wrap section-pad shop-page">
      <div className="catalog-heading">
        <div>
          <p className="eyebrow">THE CONSIDERED EDIT</p>
          <h1 className="section-title">Shop StyleHub</h1>
        </div>
        <p className="catalog-note">
          Filter across categories, gender, fabrics, fits, and price range — queried live
          from MySQL 8.0.
        </p>
      </div>

      {/* Top search + sort bar */}
      <div className="shop-toolbar">
        <form className="catalog-search" onSubmit={handleSearchSubmit}>
          <SearchIcon size={15} />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search jackets, linen, corduroy, kurta..."
          />
          {searchInput && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => {
                setSearchInput("");
                updateParam("q", "");
              }}
              aria-label="Clear search"
            >
              <XIcon size={13} />
            </button>
          )}
          <button type="submit" className="btn btn-outline btn-xs">
            Search
          </button>
        </form>

        <div className="shop-sort-wrap">
          <span className="result-count-pill">
            {pagination.total} piece{pagination.total === 1 ? "" : "s"}
          </span>
          <select
            className="shop-select"
            value={sort}
            onChange={(e) => updateParam("sort", e.target.value)}
            aria-label="Sort products"
          >
            <option value="featured">Sort: Featured</option>
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
      </div>

      <div className="shop-layout">
        {/* Filter Sidebar */}
        <aside className="shop-filters-panel" aria-label="Product filters">
          <div className="filters-head">
            <h3>Filters</h3>
            <button type="button" className="link-helper" onClick={resetAll}>
              Reset all
            </button>
          </div>

          <div className="filter-group">
            <label>Category</label>
            <select value={category} onChange={(e) => updateParam("category", e.target.value)}>
              <option value="">All Categories</option>
              {filtersMeta.categories.map((c) => (
                <option key={c.category_id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label>Gender</label>
            <div className="chip-group">
              {["", "Men", "Women", "Unisex"].map((g) => (
                <button
                  key={g || "all"}
                  type="button"
                  className={`filter-chip${gender === g ? " active" : ""}`}
                  onClick={() => updateParam("gender", g)}
                >
                  {g || "All"}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <label>Price Range (INR)</label>
            <div className="price-inputs-row">
              <input
                type="number"
                min="0"
                placeholder="Min ₹"
                value={minPrice}
                onChange={(e) => updateParam("minPrice", e.target.value)}
              />
              <span>–</span>
              <input
                type="number"
                min="0"
                placeholder="Max ₹"
                value={maxPrice}
                onChange={(e) => updateParam("maxPrice", e.target.value)}
              />
            </div>
          </div>

          <div className="filter-group">
            <label>Fabric</label>
            <select value={fabric} onChange={(e) => updateParam("fabric", e.target.value)}>
              <option value="">All Fabrics</option>
              {filtersMeta.fabrics.map((f) => (
                <option key={f.fabric_id} value={f.fabric_id}>
                  {f.fabric_name}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label>Fit Style</label>
            <select value={fit} onChange={(e) => updateParam("fit", e.target.value)}>
              <option value="">All Fits</option>
              {filtersMeta.fits.map((f) => (
                <option key={f.fit_id} value={f.fit_id}>
                  {f.fit_name}
                </option>
              ))}
            </select>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="shop-results">
          {error && (
            <div className="error-card">
              <p>{error}</p>
            </div>
          )}

          {loading ? (
            <div className="loading-grid">Loading catalog from MySQL...</div>
          ) : products.length === 0 ? (
            <div className="catalog-empty">
              <p>No pieces matched your current filters.</p>
              <button type="button" className="btn btn-outline" onClick={resetAll}>
                Clear all filters
              </button>
            </div>
          ) : (
            <>
              <div className="catalog-grid">
                {products.map((product) => (
                  <ProductCard key={product.productId} product={product} />
                ))}
              </div>

              {pagination.totalPages > 1 && (
                <div className="pagination-bar" role="navigation" aria-label="Catalog pages">
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={pagination.page <= 1}
                    onClick={() => updateParam("page", String(pagination.page - 1))}
                  >
                    Previous
                  </button>
                  <span className="page-indicator">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => updateParam("page", String(pagination.page + 1))}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
