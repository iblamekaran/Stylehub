import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiClient, getApiError } from "../../api/client.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useStore } from "../../context/StoreContext.jsx";
import { formatDateTime, formatINR } from "../../utils/format.js";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "products", label: "Products CRUD" },
  { id: "categories", label: "Categories" },
  { id: "inventory", label: "Inventory" },
  { id: "orders", label: "Orders & Status" },
  { id: "users", label: "Users" },
  { id: "transactions", label: "Transactions" },
  { id: "reviews", label: "Reviews" },
];

const NEXT_STATUS_OPTIONS = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export function AdminDashboard() {
  const { user, logout } = useAuth();
  const { showToast } = useStore();
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Overview state
  const [dashData, setDashData] = useState(null);

  // Products & filter metadata
  const [products, setProducts] = useState([]);
  const [meta, setMeta] = useState({ categories: [], fabrics: [], fits: [] });
  const [editingProdId, setEditingProdId] = useState(null);
  const [prodForm, setProdForm] = useState({
    sku: "",
    name: "",
    subtitle: "",
    description: "",
    categoryId: "",
    fabricId: "",
    fitId: "",
    gender: "Unisex",
    price: "",
    discountPercent: "0",
    badge: "",
    imageUrl: "/images/p1-1.jpg",
    variantSize: "M",
    variantColor: "OCHRE",
    variantStock: "10",
  });

  // Categories
  const [categories, setCategories] = useState([]);
  const [catForm, setCatForm] = useState({ name: "", description: "", image_url: "/images/p1-1.jpg" });
  const [editingCatId, setEditingCatId] = useState(null);

  // Inventory
  const [inventory, setInventory] = useState({ variants: [], auditLogs: [] });
  const [lowOnly, setLowOnly] = useState(false);
  const [stockEdits, setStockEdits] = useState({});

  // Orders, Users, Transactions, Reviews
  const [orders, setOrders] = useState([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState("ALL");
  const [users, setUsers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [reviews, setReviews] = useState([]);

  const loadTab = useCallback(
    async (tab) => {
      setLoading(true);
      setError("");
      try {
        if (tab === "overview") {
          const { data } = await apiClient.get("/admin/dashboard");
          setDashData(data);
        } else if (tab === "products") {
          const [prodRes, filterRes] = await Promise.all([
            apiClient.get("/products?limit=50&includeInactive=true"),
            apiClient.get("/products/filters"),
          ]);
          setProducts(prodRes.data.products || []);
          const f = filterRes.data.filters || { categories: [], fabrics: [], fits: [] };
          setMeta(f);
          setProdForm((prev) => ({
            ...prev,
            categoryId: prev.categoryId || String(f.categories[0]?.category_id || ""),
            fabricId: prev.fabricId || String(f.fabrics[0]?.fabric_id || ""),
            fitId: prev.fitId || String(f.fits[0]?.fit_id || ""),
          }));
        } else if (tab === "categories") {
          const { data } = await apiClient.get("/admin/categories");
          setCategories(data.categories || []);
        } else if (tab === "inventory") {
          const { data } = await apiClient.get(`/admin/inventory?lowOnly=${lowOnly}`);
          setInventory({ variants: data.variants || [], auditLogs: data.auditLogs || [] });
          const nextEdits = {};
          for (const v of data.variants || []) nextEdits[v.variant_id] = String(v.stock_qty);
          setStockEdits(nextEdits);
        } else if (tab === "orders") {
          const { data } = await apiClient.get(`/admin/orders?status=${orderStatusFilter}`);
          setOrders(data.orders || []);
        } else if (tab === "users") {
          const { data } = await apiClient.get("/admin/users");
          setUsers(data.users || []);
        } else if (tab === "transactions") {
          const { data } = await apiClient.get("/admin/transactions");
          setTransactions(data.transactions || []);
        } else if (tab === "reviews") {
          const { data } = await apiClient.get("/admin/reviews");
          setReviews(data.reviews || []);
        }
      } catch (err) {
        setError(getApiError(err, "Failed to load admin data."));
      } finally {
        setLoading(false);
      }
    },
    [lowOnly, orderStatusFilter]
  );

  useEffect(() => {
    loadTab(activeTab);
  }, [activeTab, loadTab]);

  // Product CRUD Handlers
  const handleSaveProduct = async (e) => {
    e.preventDefault();
    try {
      if (editingProdId) {
        await apiClient.put(`/admin/products/${editingProdId}`, {
          name: prodForm.name,
          subtitle: prodForm.subtitle,
          description: prodForm.description,
          categoryId: Number(prodForm.categoryId),
          fabricId: Number(prodForm.fabricId),
          fitId: Number(prodForm.fitId),
          gender: prodForm.gender,
          price: Number(prodForm.price),
          discountPercent: Number(prodForm.discountPercent || 0),
          badge: prodForm.badge || null,
        });
        showToast("Product updated", "success");
      } else {
        await apiClient.post("/admin/products", {
          sku: prodForm.sku || undefined,
          name: prodForm.name,
          subtitle: prodForm.subtitle,
          description: prodForm.description,
          categoryId: Number(prodForm.categoryId),
          fabricId: Number(prodForm.fabricId),
          fitId: Number(prodForm.fitId),
          gender: prodForm.gender,
          price: Number(prodForm.price),
          discountPercent: Number(prodForm.discountPercent || 0),
          badge: prodForm.badge || null,
          images: [prodForm.imageUrl || "/images/p1-1.jpg"],
          variants: [
            {
              size: prodForm.variantSize,
              color: prodForm.variantColor.toUpperCase(),
              stock_qty: Number(prodForm.variantStock || 0),
            },
          ],
        });
        showToast("Product created in MySQL", "success");
      }
      setEditingProdId(null);
      setProdForm((prev) => ({
        ...prev,
        sku: "",
        name: "",
        subtitle: "",
        description: "",
        price: "",
        discountPercent: "0",
        badge: "",
      }));
      loadTab("products");
    } catch (err) {
      showToast(getApiError(err, "Could not save product."), "error");
    }
  };

  const handleEditProduct = (p) => {
    setEditingProdId(p.productId);
    setProdForm({
      sku: p.sku,
      name: p.name,
      subtitle: p.subtitle || "",
      description: p.description,
      categoryId: String(p.categoryId),
      fabricId: String(p.fabricId),
      fitId: String(p.fitId),
      gender: p.gender,
      price: String(p.mrpPrice),
      discountPercent: String(p.discountPercent),
      badge: p.badge || "",
      imageUrl: p.primaryImage || "/images/p1-1.jpg",
      variantSize: "M",
      variantColor: "DEFAULT",
      variantStock: "10",
    });
  };

  const handleDeleteProduct = async (productId) => {
    try {
      const { data } = await apiClient.delete(`/admin/products/${productId}`);
      showToast(data.message || "Product removed", "success");
      loadTab("products");
    } catch (err) {
      showToast(getApiError(err, "Delete failed."), "error");
    }
  };

  // Category CRUD Handlers
  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      if (editingCatId) {
        await apiClient.put(`/admin/categories/${editingCatId}`, catForm);
        showToast("Category updated", "success");
      } else {
        await apiClient.post("/admin/categories", catForm);
        showToast("Category created", "success");
      }
      setEditingCatId(null);
      setCatForm({ name: "", description: "", image_url: "/images/p1-1.jpg" });
      loadTab("categories");
    } catch (err) {
      showToast(getApiError(err, "Could not save category."), "error");
    }
  };

  const handleDeleteCategory = async (id) => {
    try {
      await apiClient.delete(`/admin/categories/${id}`);
      showToast("Category deleted", "success");
      loadTab("categories");
    } catch (err) {
      showToast(getApiError(err, "Cannot delete category with existing products."), "error");
    }
  };

  // Inventory Stock Update
  const handleSaveStock = async (variantId) => {
    try {
      const qty = Number.parseInt(stockEdits[variantId], 10);
      await apiClient.patch(`/admin/inventory/${variantId}`, { stockQty: qty });
      showToast("Stock updated (trigger logged audit entry)", "success");
      loadTab("inventory");
    } catch (err) {
      showToast(getApiError(err, "Failed to update stock."), "error");
    }
  };

  // Order Status Update
  const handleOrderStatusChange = async (orderId, nextStatus) => {
    try {
      await apiClient.patch(`/admin/orders/${orderId}/status`, { status: nextStatus });
      showToast(`Order updated to ${nextStatus}`, "success");
      loadTab("orders");
    } catch (err) {
      showToast(getApiError(err, "Status transition failed."), "error");
    }
  };

  // Delete Review
  const handleDeleteReview = async (reviewId) => {
    try {
      await apiClient.delete(`/admin/reviews/${reviewId}`);
      showToast("Review deleted (product rating recalculated via trigger)", "success");
      loadTab("reviews");
    } catch (err) {
      showToast(getApiError(err, "Could not delete review."), "error");
    }
  };

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <span className="eyebrow">ADMIN STUDIO</span>
          <h2>StyleHub Control</h2>
          <small>Signed in as @{user?.username}</small>
        </div>

        <nav className="admin-nav">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`admin-nav-btn${activeTab === t.id ? " active" : ""}`}
              onClick={() => setActiveTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-foot">
          <Link to="/" className="btn btn-outline btn-block btn-sm">
            ← Back to Storefront
          </Link>
          <button type="button" className="btn btn-danger-outline btn-block btn-sm" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>

      <main className="admin-main">
        {error && <div className="error-card"><p>{error}</p></div>}
        {loading && <p className="loading-state">Loading {activeTab}...</p>}

        {/* 1. OVERVIEW */}
        {activeTab === "overview" && dashData && (
          <div className="admin-section">
            <h1>Dashboard Overview</h1>
            <div className="kpi-grid">
              <div className="kpi-card">
                <span>Net Revenue (Non-Cancelled)</span>
                <strong>{formatINR(dashData.stats.total_revenue)}</strong>
              </div>
              <div className="kpi-card">
                <span>Total Orders ({dashData.stats.pending_orders} Pending)</span>
                <strong>{dashData.stats.total_orders}</strong>
              </div>
              <div className="kpi-card">
                <span>Active Products</span>
                <strong>{dashData.stats.active_products}</strong>
              </div>
              <div className="kpi-card warn">
                <span>Low Stock Variants (≤ 5)</span>
                <strong>{dashData.stats.low_stock_count}</strong>
              </div>
              <div className="kpi-card">
                <span>Customers</span>
                <strong>{dashData.stats.total_customers}</strong>
              </div>
              <div className="kpi-card">
                <span>Verified Reviews</span>
                <strong>{dashData.stats.total_reviews}</strong>
              </div>
            </div>

            <div className="admin-two-col">
              <div className="admin-card">
                <h3>Low Stock Alerts (vw_low_stock_variants)</h3>
                <div className="table-scroll">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>SKU</th>
                        <th>Product</th>
                        <th>Variant</th>
                        <th>Stock</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashData.lowStock.map((v) => (
                        <tr key={v.variant_id}>
                          <td>{v.variant_sku}</td>
                          <td>{v.product_name}</td>
                          <td>{v.size} / {v.color}</td>
                          <td>
                            <span className={`stock-badge ${v.stock_qty === 0 ? "out" : "low"}`}>
                              {v.stock_qty}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="admin-card">
                <h3>Category Revenue (vw_category_sales_summary)</h3>
                <div className="table-scroll">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th>Products</th>
                        <th>Units Sold</th>
                        <th>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashData.categorySales.map((c) => (
                        <tr key={c.category_id}>
                          <td>{c.category_name}</td>
                          <td>{c.product_count}</td>
                          <td>{c.units_sold}</td>
                          <td>{formatINR(c.net_revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="admin-card">
              <h3>Recent Orders</h3>
              <div className="table-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Customer</th>
                      <th>Location</th>
                      <th>Payment</th>
                      <th>Status</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashData.recentOrders.map((o) => (
                      <tr key={o.order_id}>
                        <td>{o.order_number}</td>
                        <td>{o.username}</td>
                        <td>{o.city} ({o.pincode})</td>
                        <td>{o.payment_method} · {o.payment_status}</td>
                        <td>
                          <span className={`status-pill status-${o.order_status.toLowerCase()}`}>
                            {o.order_status}
                          </span>
                        </td>
                        <td>{formatINR(o.total_amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 2. PRODUCTS CRUD */}
        {activeTab === "products" && (
          <div className="admin-section">
            <h1>Products CRUD</h1>
            <form className="admin-card admin-form" onSubmit={handleSaveProduct}>
              <h3>{editingProdId ? `Edit Product #${editingProdId}` : "Add New Product"}</h3>
              <div className="field-row three-col">
                <div className="field">
                  <label>Name *</label>
                  <input
                    required
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>SKU (auto if blank)</label>
                  <input
                    disabled={Boolean(editingProdId)}
                    value={prodForm.sku}
                    onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                    placeholder="SH-P17"
                  />
                </div>
                <div className="field">
                  <label>Subtitle</label>
                  <input
                    value={prodForm.subtitle}
                    onChange={(e) => setProdForm({ ...prodForm, subtitle: e.target.value })}
                    placeholder="Cotton twill · Relaxed"
                  />
                </div>
              </div>

              <div className="field-row three-col">
                <div className="field">
                  <label>Category *</label>
                  <select
                    value={prodForm.categoryId}
                    onChange={(e) => setProdForm({ ...prodForm, categoryId: e.target.value })}
                  >
                    {meta.categories.map((c) => (
                      <option key={c.category_id} value={c.category_id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Fabric *</label>
                  <select
                    value={prodForm.fabricId}
                    onChange={(e) => setProdForm({ ...prodForm, fabricId: e.target.value })}
                  >
                    {meta.fabrics.map((f) => (
                      <option key={f.fabric_id} value={f.fabric_id}>{f.fabric_name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Fit Style *</label>
                  <select
                    value={prodForm.fitId}
                    onChange={(e) => setProdForm({ ...prodForm, fitId: e.target.value })}
                  >
                    {meta.fits.map((f) => (
                      <option key={f.fit_id} value={f.fit_id}>{f.fit_name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row three-col">
                <div className="field">
                  <label>Gender</label>
                  <select
                    value={prodForm.gender}
                    onChange={(e) => setProdForm({ ...prodForm, gender: e.target.value })}
                  >
                    <option value="Unisex">Unisex</option>
                    <option value="Men">Men</option>
                    <option value="Women">Women</option>
                  </select>
                </div>
                <div className="field">
                  <label>MRP Price (INR) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={prodForm.price}
                    onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Discount % (0–90)</label>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    value={prodForm.discountPercent}
                    onChange={(e) => setProdForm({ ...prodForm, discountPercent: e.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label>Description *</label>
                <textarea
                  rows="2"
                  required
                  minLength={10}
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                />
              </div>

              {!editingProdId && (
                <div className="field-row three-col">
                  <div className="field">
                    <label>Local Image Path</label>
                    <input
                      value={prodForm.imageUrl}
                      onChange={(e) => setProdForm({ ...prodForm, imageUrl: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Initial Size / Color</label>
                    <div className="price-inputs-row">
                      <select
                        value={prodForm.variantSize}
                        onChange={(e) => setProdForm({ ...prodForm, variantSize: e.target.value })}
                      >
                        {["XS", "S", "M", "L", "XL", "XXL"].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <input
                        value={prodForm.variantColor}
                        onChange={(e) => setProdForm({ ...prodForm, variantColor: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label>Initial Stock Qty</label>
                    <input
                      type="number"
                      min="0"
                      value={prodForm.variantStock}
                      onChange={(e) => setProdForm({ ...prodForm, variantStock: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div className="order-card-actions">
                <button type="submit" className="btn btn-primary">
                  {editingProdId ? "Update Product" : "Create Product"}
                </button>
                {editingProdId && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setEditingProdId(null)}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>

            <div className="admin-card">
              <h3>All Products ({products.length})</h3>
              <div className="table-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Product</th>
                      <th>Category</th>
                      <th>MRP / Disc / Final</th>
                      <th>Total Stock</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.productId}>
                        <td>{p.sku}</td>
                        <td>
                          <strong>{p.name}</strong>
                          {!p.isActive && <span className="stock-badge out"> Archived</span>}
                        </td>
                        <td>{p.categoryName}</td>
                        <td>
                          {formatINR(p.mrpPrice)} · {p.discountPercent}% ·{" "}
                          <strong>{formatINR(p.sellingPrice)}</strong>
                        </td>
                        <td>{p.totalStock}</td>
                        <td className="table-actions">
                          <button
                            type="button"
                            className="btn btn-outline btn-xs"
                            onClick={() => handleEditProduct(p)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-xs"
                            onClick={() => handleDeleteProduct(p.productId)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 3. CATEGORIES CRUD */}
        {activeTab === "categories" && (
          <div className="admin-section">
            <h1>Categories CRUD</h1>
            <form className="admin-card admin-form" onSubmit={handleSaveCategory}>
              <h3>{editingCatId ? "Edit Category" : "Create Category"}</h3>
              <div className="field-row three-col">
                <div className="field">
                  <label>Name *</label>
                  <input
                    required
                    value={catForm.name}
                    onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Description</label>
                  <input
                    value={catForm.description}
                    onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Image Path</label>
                  <input
                    value={catForm.image_url}
                    onChange={(e) => setCatForm({ ...catForm, image_url: e.target.value })}
                  />
                </div>
              </div>
              <div className="order-card-actions">
                <button type="submit" className="btn btn-primary">
                  {editingCatId ? "Update Category" : "Add Category"}
                </button>
                {editingCatId && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => {
                      setEditingCatId(null);
                      setCatForm({ name: "", description: "", image_url: "/images/p1-1.jpg" });
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="admin-card">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Slug</th>
                    <th>Products</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c) => (
                    <tr key={c.category_id}>
                      <td>{c.category_id}</td>
                      <td>{c.name}</td>
                      <td>{c.slug}</td>
                      <td>{c.product_count}</td>
                      <td className="table-actions">
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          onClick={() => {
                            setEditingCatId(c.category_id);
                            setCatForm({
                              name: c.name,
                              description: c.description || "",
                              image_url: c.image_url || "/images/p1-1.jpg",
                            });
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-xs"
                          onClick={() => handleDeleteCategory(c.category_id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. INVENTORY */}
        {activeTab === "inventory" && (
          <div className="admin-section">
            <div className="section-head-row">
              <h1>Variant Inventory</h1>
              <label className="sim-fail-toggle">
                <input
                  type="checkbox"
                  checked={lowOnly}
                  onChange={(e) => setLowOnly(e.target.checked)}
                />
                <span>Show Low Stock Only (≤ 5)</span>
              </label>
            </div>

            <div className="admin-card">
              <div className="table-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Variant SKU</th>
                      <th>Product</th>
                      <th>Size / Color</th>
                      <th>Stock Qty</th>
                      <th>Update</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventory.variants.map((v) => (
                      <tr key={v.variant_id}>
                        <td>{v.variant_sku}</td>
                        <td>{v.product_name}</td>
                        <td>{v.size} · {v.color}</td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            className="stock-input-inline"
                            value={stockEdits[v.variant_id] ?? v.stock_qty}
                            onChange={(e) =>
                              setStockEdits({ ...stockEdits, [v.variant_id]: e.target.value })
                            }
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline btn-xs"
                            onClick={() => handleSaveStock(v.variant_id)}
                          >
                            Save
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="admin-card">
              <h3>Trigger Audit Log (inventory_audit_log)</h3>
              <div className="table-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Event</th>
                      <th>Variant</th>
                      <th>Old → New</th>
                      <th>Note</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventory.auditLogs.map((l) => (
                      <tr key={l.log_id}>
                        <td><span className="order-pill">{l.event_type}</span></td>
                        <td>{l.variant_sku}</td>
                        <td>{l.old_stock} → {l.new_stock}</td>
                        <td>{l.note}</td>
                        <td>{formatDateTime(l.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 5. ORDERS & STATUS */}
        {activeTab === "orders" && (
          <div className="admin-section">
            <div className="section-head-row">
              <h1>Orders &amp; Status Management</h1>
              <select
                className="shop-select"
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">PENDING</option>
                <option value="CONFIRMED">CONFIRMED</option>
                <option value="SHIPPED">SHIPPED</option>
                <option value="DELIVERED">DELIVERED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </div>

            <div className="admin-card">
              <div className="table-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Customer</th>
                      <th>Total</th>
                      <th>Payment</th>
                      <th>Status</th>
                      <th>Transition</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => {
                      const nextOpts = NEXT_STATUS_OPTIONS[o.order_status] || [];
                      return (
                        <tr key={o.order_id}>
                          <td>{o.order_number}</td>
                          <td>{o.username} ({o.city})</td>
                          <td>{formatINR(o.total_amount)}</td>
                          <td>{o.payment_method} · {o.payment_status}</td>
                          <td>
                            <span className={`status-pill status-${o.order_status.toLowerCase()}`}>
                              {o.order_status}
                            </span>
                          </td>
                          <td className="table-actions">
                            {nextOpts.length === 0 ? (
                              <span className="muted-text">Final</span>
                            ) : (
                              nextOpts.map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  className={`btn btn-xs ${
                                    st === "CANCELLED" ? "btn-danger-outline" : "btn-outline"
                                  }`}
                                  onClick={() => handleOrderStatusChange(o.order_id, st)}
                                >
                                  → {st}
                                </button>
                              ))
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 6. USERS */}
        {activeTab === "users" && (
          <div className="admin-section">
            <h1>Registered Users ({users.length})</h1>
            <div className="admin-card">
              <div className="table-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Username</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Location</th>
                      <th>Orders</th>
                      <th>Total Spent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.user_id}>
                        <td>{u.user_id}</td>
                        <td>{u.username}</td>
                        <td>{u.email}</td>
                        <td><span className="order-pill">{u.role}</span></td>
                        <td>{u.city ? `${u.city}, ${u.state}` : "—"}</td>
                        <td>{u.order_count}</td>
                        <td>{formatINR(u.total_spent)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 7. TRANSACTIONS */}
        {activeTab === "transactions" && (
          <div className="admin-section">
            <h1>Payment Transactions ({transactions.length})</h1>
            <div className="admin-card">
              <div className="table-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Ref</th>
                      <th>Order #</th>
                      <th>User</th>
                      <th>Method</th>
                      <th>Amount</th>
                      <th>Payment Status</th>
                      <th>Order Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((t) => (
                      <tr key={t.transaction_id}>
                        <td>{t.payment_reference}</td>
                        <td>{t.order_number}</td>
                        <td>{t.username}</td>
                        <td>{t.payment_method}</td>
                        <td>{formatINR(t.amount)}</td>
                        <td><span className="order-pill">{t.payment_status}</span></td>
                        <td>{t.order_status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 8. REVIEWS */}
        {activeTab === "reviews" && (
          <div className="admin-section">
            <h1>Verified Reviews ({reviews.length})</h1>
            <div className="admin-card">
              <div className="table-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>User</th>
                      <th>Order #</th>
                      <th>Rating</th>
                      <th>Comment</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reviews.map((r) => (
                      <tr key={r.review_id}>
                        <td>{r.product_name}</td>
                        <td>{r.username}</td>
                        <td>{r.order_number}</td>
                        <td>{r.rating} ★</td>
                        <td>{r.comment}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-xs"
                            onClick={() => handleDeleteReview(r.review_id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
