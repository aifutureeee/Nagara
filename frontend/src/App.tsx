import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ApiError,
  createProduct as createProductRequest,
  createRepair as createRepairRequest,
  deleteProduct as deleteProductRequest,
  fetchAdvice,
  fetchCatalog,
  fetchCentres,
  fetchProducts,
  fetchRepairs,
  sendAssistantMessage,
  updateProduct as updateProductRequest,
  updateRepairStatus as updateRepairStatusRequest,
  type ProductInput,
  type RepairInput,
} from "./api";
import {
  FALLBACK_CATEGORIES,
  formatDate,
  formatMoney,
  formatTimestamp,
  getWarrantyDetails,
  newId,
  todayISO,
  warrantyLabel,
  warrantyTimeLabel,
} from "./domain";
import type {
  AssistantPending,
  Category,
  CategoryOption,
  Centre,
  Product,
  RepairRequest,
  RepairStatus,
  StatusOption,
  WarrantyStatus,
} from "./types";

type IconName =
  | "grid"
  | "box"
  | "plus"
  | "wrench"
  | "sparkles"
  | "search"
  | "chevron"
  | "arrow"
  | "shield"
  | "calendar"
  | "clock"
  | "mic"
  | "send"
  | "check"
  | "close"
  | "home";

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.8,
  };
  const shapes: Record<IconName, ReactNode> = {
    grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>,
    box: <><path d="m4 7 8-4 8 4v10l-8 4-8-4V7Z" /><path d="m4 7 8 4 8-4M12 11v10" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    wrench: <><path d="M14.7 6.3a5 5 0 0 0-6.4 6.4L3.5 17.5a2.1 2.1 0 0 0 3 3l4.8-4.8a5 5 0 0 0 6.4-6.4l-3.1 3.1-3.5-3.5 3.6-2.6Z" /><path d="m17 4 3 3" /></>,
    sparkles: <><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    chevron: <><path d="m9 18 6-6-6-6" /></>,
    arrow: <><path d="M19 12H5M12 19l-7-7 7-7" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    mic: <><rect x="9" y="2.5" width="6" height="12" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v4M9 22h6" /></>,
    send: <><path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1V10Z" /></>,
  };

  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" {...common}>
      {shapes[name]}
    </svg>
  );
}

function ProductGlyph({ category, size = "large" }: { category: Category; size?: "large" | "small" }) {
  const icon = category === "air_conditioner" || category === "refrigerator"
    ? "home"
    : category === "washing_machine"
      ? "wrench"
      : category === "phone" || category === "laptop"
        ? "box"
        : "grid";
  return <span className={`product-glyph product-glyph--${category} product-glyph--${size}`}><Icon name={icon} size={size === "large" ? 25 : 19} /></span>;
}

function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "quiet" }) {
  return <button className={`button button--${variant} ${className}`} {...props}>{children}</button>;
}

function SessionNotice() {
  return (
    <div className="session-notice">
      <span className="session-dot" />
      <span><strong>Stored locally</strong><span className="notice-detail"> · Not synced to an online account</span></span>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: IconName;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-state__icon"><Icon name={icon} size={24} /></span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

function StatusBadge({ status }: { status: WarrantyStatus }) {
  return <span className={`status-badge status-badge--${status}`}><span />{warrantyLabel(status)}</span>;
}

function ProductCard({
  product,
  categoryLabel,
}: {
  product: Product;
  categoryLabel: string;
}) {
  const warranty = getWarrantyDetails(product);
  return (
    <Link className="product-card" to={`/products/${product.id}`}>
      <ProductGlyph category={product.category} />
      <div className="product-card__body">
        <div className="product-card__topline">
          <div>
            <p className="eyebrow">{product.brand}</p>
            <h3>{product.name}</h3>
          </div>
          <Icon name="chevron" size={18} />
        </div>
        <div className="product-card__meta">
          <span>{categoryLabel}</span><span className="meta-separator">·</span><span>{warrantyTimeLabel(warranty.daysLeft)}</span>
        </div>
        <StatusBadge status={warranty.status} />
      </div>
    </Link>
  );
}

function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [repairs, setRepairs] = useState<RepairRequest[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>(FALLBACK_CATEGORIES);
  const [statuses, setStatuses] = useState<StatusOption[]>([
    { id: "requested", label: "Request saved" },
    { id: "acknowledged", label: "Acknowledged" },
    { id: "in_service", label: "With service centre" },
    { id: "ready", label: "Ready for you" },
    { id: "completed", label: "Completed" },
  ]);
  const [backendError, setBackendError] = useState("");
  const [notice, setNotice] = useState("");
  const [dataLoading, setDataLoading] = useState(true);
  const navigate = useNavigate();

  const refreshSavedData = useCallback(async () => {
    try {
      const [savedProducts, savedRepairs] = await Promise.all([fetchProducts(), fetchRepairs()]);
      setProducts(savedProducts);
      setRepairs(savedRepairs);
      setBackendError("");
      return true;
    } catch (error) {
      setBackendError(error instanceof Error ? error.message : "Could not load saved household data.");
      return false;
    }
  }, []);

  function categoryLabel(category: Category) {
    return categories.find((item) => item.id === category)?.label ?? category;
  }

  useEffect(() => {
    let active = true;
    async function load() {
      setDataLoading(true);
      try {
        const [catalog, savedProducts, savedRepairs] = await Promise.all([
          fetchCatalog(),
          fetchProducts(),
          fetchRepairs(),
        ]);
        if (!active) return;
        setCategories(catalog.categories);
        setStatuses(catalog.statuses);
        setProducts(savedProducts);
        setRepairs(savedRepairs);
        setBackendError("");
      } catch (error) {
        if (active) setBackendError(error instanceof Error ? error.message : "The backend is unavailable.");
      } finally {
        if (active) setDataLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function saveProduct(input: ProductInput, productId?: string) {
    const saved = productId
      ? await updateProductRequest(productId, input)
      : await createProductRequest(input);
    setProducts((current) => productId
      ? current.map((product) => product.id === saved.id ? saved : product)
      : [saved, ...current]);
    setNotice(`${saved.brand} ${saved.name} saved to this device.`);
    void refreshSavedData();
    navigate(`/products/${saved.id}`);
  }

  async function removeProduct(product: Product) {
    await deleteProductRequest(product.id);
    setProducts((current) => current.filter((item) => item.id !== product.id));
    setRepairs((current) => current.map((repair) => repair.productId === product.id
      ? { ...repair, productId: null, productLabel: `${product.brand} ${product.name}` }
      : repair));
    setNotice("Product deleted. Its repair history has been kept.");
    void refreshSavedData();
    navigate("/products");
  }

  async function saveRepair(input: RepairInput) {
    const saved = await createRepairRequest(input);
    setRepairs((current) => [saved, ...current]);
    setNotice("Repair request saved.");
    void refreshSavedData();
  }

  async function saveRepairStatus(repairId: string, status: RepairStatus) {
    const saved = await updateRepairStatusRequest(repairId, status);
    setRepairs((current) => current.map((repair) => repair.id === saved.id ? saved : repair));
    setNotice("Repair status updated in your local database. No service centre was contacted.");
    void refreshSavedData();
  }

  async function refreshAfterAssistantAction() {
    return refreshSavedData();
  }

  const activeRepairs = repairs.filter((repair) => repair.status !== "completed").length;
  const pageTitle = usePageTitle(products);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <p className="sidebar__label">YOUR HOUSEHOLD</p>
        <nav className="side-nav" aria-label="Main navigation">
          <NavItem to="/" icon="grid" label="Overview" end />
          <NavItem to="/products" icon="box" label="My products" />
          <NavItem to="/repairs" icon="wrench" label="Repairs" count={activeRepairs} />
          <NavItem to="/assistant" icon="sparkles" label="Ask Nagara" />
        </nav>
        <Link className="sidebar-add" to="/products/new"><Icon name="plus" size={18} /> Add a product</Link>
        <div className="sidebar__footer">
          <div className="sidebar-avatar">N</div>
          <div><strong>My home</strong><span>Personal household</span></div>
          <span className="online-indicator" title="Local database" />
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar__heading">
            <p className="eyebrow">YOUR HOME, IN GOOD HANDS</p>
            <h1>{pageTitle}</h1>
          </div>
          <SessionNotice />
          <Link className="topbar-add" to="/products/new" aria-label="Add a product"><Icon name="plus" size={19} /></Link>
        </header>

        <main className="page-content">
          {backendError && (
            <div className="api-warning" role="alert">
              <span><strong>Could not load saved data.</strong> {backendError}</span>
              <button type="button" aria-label="Dismiss message" onClick={() => setBackendError("")}><Icon name="close" size={17} /></button>
            </div>
          )}
          {notice && <div className="toast" role="status"><Icon name="check" size={17} />{notice}</div>}

          {dataLoading ? (
            <div className="loading-state" role="status"><span className="loading-spinner" />Loading your saved home…</div>
          ) : (
            <Routes>
              <Route path="/" element={<Dashboard products={products} repairs={repairs} categoryLabel={categoryLabel} />} />
              <Route path="/products" element={<ProductsPage products={products} categories={categories} categoryLabel={categoryLabel} />} />
              <Route path="/products/new" element={<AddProductPage categories={categories} onSave={saveProduct} />} />
              <Route path="/products/:productId/edit" element={<ProductEditRoute products={products} categories={categories} onSave={saveProduct} />} />
              <Route path="/products/:productId" element={<ProductDetailsPage products={products} repairs={repairs} categoryLabel={categoryLabel} onDelete={removeProduct} />} />
              <Route path="/repairs" element={<RepairsPage products={products} repairs={repairs} statuses={statuses} onCreate={saveRepair} onStatusChange={saveRepairStatus} />} />
              <Route path="/assistant" element={<AssistantPage onCommitted={refreshAfterAssistantAction} />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Mobile navigation">
        <NavItem to="/" icon="grid" label="Home" end />
        <NavItem to="/products" icon="box" label="Products" />
        <NavItem to="/repairs" icon="wrench" label="Repairs" />
        <NavItem to="/assistant" icon="sparkles" label="Ask" />
      </nav>
    </div>
  );
}

function usePageTitle(products: Product[]) {
  const { pathname } = useLocation();
  const productId = pathname.split("/")[2] ?? "";
  if (pathname === "/") return "Overview";
  if (pathname === "/products") return "My products";
  if (pathname === "/products/new") return "Add a product";
  if (pathname === "/repairs") return "Repairs";
  if (pathname === "/assistant") return "Ask Nagara";
  if (pathname.endsWith("/edit")) return "Update product";
  const product = products.find((item) => item.id === productId);
  return product ? `${product.brand} ${product.name}` : "Product details";
}

function Brand() {
  return (
    <Link className="brand-lockup" to="/" aria-label="Nagara home">
      <span className="brand-mark"><span /></span>
      <span className="brand-word">nagara<span>.</span></span>
    </Link>
  );
}

function NavItem({
  to,
  icon,
  label,
  end = false,
  count = 0,
}: {
  to: string;
  icon: IconName;
  label: string;
  end?: boolean;
  count?: number;
}) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => `nav-item${isActive ? " nav-item--active" : ""}`}>
      <Icon name={icon} size={19} />
      <span>{label}</span>
      {count > 0 && <span className="nav-count">{count}</span>}
    </NavLink>
  );
}

function Dashboard({
  products,
  repairs,
  categoryLabel,
}: {
  products: Product[];
  repairs: RepairRequest[];
  categoryLabel: (category: Category) => string;
}) {
  const navigate = useNavigate();
  const soon = products.filter((product) => getWarrantyDetails(product).status === "expiring");
  const covered = products.filter((product) => getWarrantyDetails(product).status !== "expired").length;
  const openRepairs = repairs.filter((repair) => repair.status !== "completed").length;
  const recent = [...products].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);

  return (
    <div className="dashboard-page page-stack">
      <section className="welcome-hero">
        <div className="welcome-hero__copy">
          <span className="hero-kicker"><span /> A LITTLE MORE PEACE OF MIND</span>
          <h2>Everything your home<br className="desktop-break" /> depends on, <em>in one place.</em></h2>
          <p>Keep the details close. We’ll help you stay ahead of the little things.</p>
          <Button onClick={() => navigate("/products/new")}><Icon name="plus" size={17} /> Add your first product</Button>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-art__orbit hero-art__orbit--one" />
          <div className="hero-art__orbit hero-art__orbit--two" />
          <div className="hero-art__house"><Icon name="home" size={74} /></div>
          <span className="hero-art__spark hero-art__spark--a">✳</span>
          <span className="hero-art__spark hero-art__spark--b">✦</span>
          <span className="hero-art__label">your home</span>
        </div>
      </section>

      <section className="metric-grid" aria-label="Household summary">
        <MetricCard label="Products at home" value={products.length} icon="box" detail="Across your household" tone="green" />
        <MetricCard label="In warranty" value={covered} icon="shield" detail="Still covered today" tone="blue" />
        <MetricCard label="Ending soon" value={soon.length} icon="clock" detail="Within the next 30 days" tone="amber" />
        <MetricCard label="Open repairs" value={openRepairs} icon="wrench" detail="Saved requests not completed" tone="purple" />
      </section>

      <div className="dashboard-grid">
        <section className="panel recent-panel">
          <div className="section-heading">
            <div><p className="eyebrow">YOUR HOME</p><h2>Recently added</h2></div>
            {products.length > 0 && <Link className="text-link" to="/products">See all <Icon name="chevron" size={15} /></Link>}
          </div>
          {recent.length > 0 ? (
            <div className="recent-list">
              {recent.map((product) => <ProductCard key={product.id} product={product} categoryLabel={categoryLabel(product.category)} />)}
            </div>
          ) : (
            <EmptyState
              icon="box"
              title="Your home starts here"
              description="Add a product to keep its purchase details and warranty close by."
              action={<Link className="button button--secondary" to="/products/new"><Icon name="plus" size={16} /> Add a product</Link>}
            />
          )}
        </section>

        <div className="dashboard-side">
          <section className="panel warranty-panel">
            <div className="section-heading section-heading--compact">
              <div><p className="eyebrow">A GENTLE HEADS-UP</p><h2>Warranty watch</h2></div>
              <span className="heading-icon heading-icon--amber"><Icon name="shield" size={18} /></span>
            </div>
            {soon.length ? (
              <div className="watch-list">
                {soon.slice(0, 3).map((product) => (
                  <Link key={product.id} className="watch-item" to={`/products/${product.id}`}>
                    <span><strong>{product.brand} {product.name}</strong><small>Ends {formatDate(getWarrantyDetails(product).expiry)}</small></span>
                    <Icon name="chevron" size={16} />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="quiet-copy">{products.length ? "Nothing is ending in the next 30 days." : "Add a product to see upcoming warranty dates here."}</p>
            )}
            <Link className="panel-footer-link" to="/products">Review your products <Icon name="chevron" size={15} /></Link>
          </section>

          <Link className="assistant-promo" to="/assistant">
            <span className="assistant-promo__icon"><Icon name="sparkles" size={20} /></span>
            <div><p className="eyebrow">HERE WHEN YOU NEED US</p><h3>Ask Nagara</h3><p>Questions about warranties, products or repairs? Let’s figure it out together.</p><span className="assistant-promo__link">Start a conversation <Icon name="chevron" size={15} /></span></div>
            <span className="assistant-promo__shine" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  icon,
  detail,
  tone,
}: {
  label: string;
  value: number;
  icon: IconName;
  detail: string;
  tone: string;
}) {
  return (
    <article className="metric-card">
      <span className={`metric-icon metric-icon--${tone}`}><Icon name={icon} size={19} /></span>
      <p className="metric-label">{label}</p>
      <p className="metric-value">{value.toString().padStart(2, "0")}</p>
      <p className="metric-detail">{detail}</p>
    </article>
  );
}

function ProductsPage({
  products,
  categories,
  categoryLabel,
}: {
  products: Product[];
  categories: CategoryOption[];
  categoryLabel: (category: Category) => string;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const filtered = useMemo(() => products.filter((product) => {
    const text = `${product.brand} ${product.name} ${categoryLabel(product.category)}`.toLowerCase();
    return text.includes(search.toLowerCase())
      && (filter === "all" || product.category === filter);
  }), [products, search, filter, categoryLabel]);

  return (
    <div className="page-stack">
      <div className="page-intro page-intro--with-action">
        <div><p className="eyebrow">WHAT MAKES A HOME</p><h2>Your products</h2><p>Keep the useful details together, without the drawer full of old receipts.</p></div>
        <Link className="button button--primary" to="/products/new"><Icon name="plus" size={17} /> Add product</Link>
      </div>
      <section className="panel product-library">
        <div className="product-toolbar">
          <label className="search-field"><Icon name="search" size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your products" aria-label="Search products" /><kbd>⌘ K</kbd></label>
          <label className="filter-field"><span className="sr-only">Filter by category</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All categories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}</select></label>
        </div>
        {filtered.length ? (
          <div className="product-grid">
            {filtered.map((product) => <ProductCard key={product.id} product={product} categoryLabel={categoryLabel(product.category)} />)}
          </div>
        ) : products.length ? (
          <EmptyState icon="search" title="No matches this time" description="Try a different search or category." action={<Button variant="quiet" onClick={() => { setSearch(""); setFilter("all"); }}>Clear filters</Button>} />
        ) : (
          <EmptyState icon="box" title="Nothing here just yet" description="Products you add are saved in this installation’s local database." action={<Link className="button button--secondary" to="/products/new"><Icon name="plus" size={16} /> Add your first product</Link>} />
        )}
      </section>
    </div>
  );
}

interface ProductFormValues {
  name: string;
  brand: string;
  category: Category;
  purchaseDate: string;
  warrantyMonths: string;
  serialNumber: string;
  price: string;
}

function AddProductPage({
  categories,
  onSave,
  product,
}: {
  categories: CategoryOption[];
  onSave: (input: ProductInput, productId?: string) => Promise<void>;
  product?: Product;
}) {
  const navigate = useNavigate();
  const [values, setValues] = useState<ProductFormValues>({
    name: product?.name ?? "",
    brand: product?.brand ?? "",
    category: product?.category ?? categories[0]?.id ?? "phone",
    purchaseDate: product?.purchaseDate ?? todayISO(),
    warrantyMonths: String(product?.warrantyMonths ?? 12),
    serialNumber: product?.serialNumber ?? "",
    price: product?.price == null ? "" : String(product.price),
  });
  const [formError, setFormError] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!categories.some((category) => category.id === values.category) && categories[0]) {
      setValues((current) => ({ ...current, category: categories[0].id }));
    }
  }, [categories, values.category]);

  function update<K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const warrantyMonths = Number(values.warrantyMonths);
    const price = values.price.trim() ? Number(values.price) : null;
    if (!values.name.trim() || !values.brand.trim()) {
      setFormError("Add both a product name and brand before saving.");
      return;
    }
    if (!Number.isInteger(warrantyMonths) || warrantyMonths < 0 || warrantyMonths > 180) {
      setFormError("Warranty duration must be between 0 and 180 whole months.");
      return;
    }
    if (price !== null && (!Number.isFinite(price) || price < 0)) {
      setFormError("Price must be a positive amount, or leave it blank.");
      return;
    }
    if (values.purchaseDate > todayISO()) {
      setFormError("Purchase date cannot be in the future.");
      return;
    }
    const input: ProductInput = {
      name: values.name.trim(),
      brand: values.brand.trim(),
      category: values.category,
      purchaseDate: values.purchaseDate,
      warrantyMonths,
      serialNumber: values.serialNumber.trim(),
      price,
    };
    setSaving(true);
    setFormError("");
    try {
      await onSave(input, product?.id);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "The product could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-stack form-page">
      <div className="page-intro">
        <Link className="back-link" to="/products"><Icon name="arrow" size={17} /> Back to products</Link>
        <p className="eyebrow">A FEW DETAILS, ALL IN ONE PLACE</p>
        <h2>{product ? "Update product" : "Add a product"}</h2>
        <p>Record the details that are useful when you need them. You can leave anything off the receipt blank.</p>
      </div>
      <form className="panel product-form" onSubmit={submit}>
        <div className="form-section-heading"><span className="form-section-icon"><Icon name="box" size={18} /></span><div><h3>Product details</h3><p>What would you like to keep track of?</p></div></div>
        <div className="form-grid">
          <label className="form-field form-field--wide"><span>Product name <b>*</b></span><input required maxLength={100} value={values.name} onChange={(event) => update("name", event.target.value)} placeholder="e.g. 55-inch OLED TV" autoFocus /><small>The model or name you know it by</small></label>
          <label className="form-field"><span>Brand <b>*</b></span><input required maxLength={80} value={values.brand} onChange={(event) => update("brand", event.target.value)} placeholder="e.g. Samsung" /></label>
          <label className="form-field"><span>Category <b>*</b></span><select required value={values.category} onChange={(event) => update("category", event.target.value as Category)}>{categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}</select></label>
        </div>

        <div className="form-section-heading form-section-heading--spaced"><span className="form-section-icon form-section-icon--soft"><Icon name="calendar" size={18} /></span><div><h3>Purchase & coverage</h3><p>These details help keep warranty dates clear.</p></div></div>
        <div className="form-grid">
          <label className="form-field"><span>Purchase date <b>*</b></span><input required type="date" max={todayISO()} value={values.purchaseDate} onChange={(event) => update("purchaseDate", event.target.value)} /></label>
          <label className="form-field"><span>Warranty duration <b>*</b></span><div className="input-with-suffix"><input required type="number" min="0" max="180" step="1" value={values.warrantyMonths} onChange={(event) => update("warrantyMonths", event.target.value)} /><span>months</span></div><small>Enter 0 if there is no warranty</small></label>
          <label className="form-field"><span>Serial number <small>(optional)</small></span><input maxLength={100} value={values.serialNumber} onChange={(event) => update("serialNumber", event.target.value)} placeholder="Usually on the product label" /></label>
          <label className="form-field"><span>Purchase price <small>(optional)</small></span><div className="input-with-prefix"><span>₹</span><input type="number" min="0" step="1" value={values.price} onChange={(event) => update("price", event.target.value)} placeholder="0" /></div></label>
        </div>
        <VoiceButton onTranscript={(text) => update("name", `${values.name} ${text}`.trim())} onError={setVoiceError} />
        {voiceError && <p className="inline-hint inline-hint--error" role="status">{voiceError}</p>}
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <div className="form-actions"><Button type="button" variant="quiet" onClick={() => navigate(product ? `/products/${product.id}` : "/products")}>Cancel</Button><Button type="submit" disabled={saving}><Icon name={saving ? "clock" : "check"} size={17} /> {saving ? "Saving…" : product ? "Save changes" : "Save product"}</Button></div>
        <p className="form-disclaimer"><Icon name="shield" size={15} /> Stored in this Nagara installation’s local SQLite database. It is not synced to an online account.</p>
      </form>
    </div>
  );
}

interface SpeechRecognitionResultLike {
  transcript: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionResultLike>>;
}

interface SpeechRecognitionLike {
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
}

interface SpeechRecognitionConstructor {
  new(): SpeechRecognitionLike;
}

function VoiceButton({
  onTranscript,
  onError,
}: {
  onTranscript: (text: string) => void;
  onError: (message: string) => void;
}) {
  const [listening, setListening] = useState(false);

  function startListening() {
    const speechWindow = window as Window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      onError("Voice input is not supported in this browser. You can type the product name instead.");
      return;
    }
    onError("");
    const recognition = new Recognition();
    recognition.lang = "en-IN";
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) onTranscript(transcript);
    };
    recognition.onerror = () => {
      setListening(false);
      onError("We couldn't hear that. Check microphone permission or type the product name.");
    };
    recognition.onend = () => setListening(false);
    try {
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      onError("Voice input could not start. Check microphone permission or type instead.");
    }
  }

  return (
    <button className={`voice-button${listening ? " voice-button--listening" : ""}`} type="button" onClick={startListening}>
      <Icon name="mic" size={17} /> {listening ? "Listening…" : "Speak product name"}
    </button>
  );
}

function ProductEditRoute({
  products,
  categories,
  onSave,
}: {
  products: Product[];
  categories: CategoryOption[];
  onSave: (input: ProductInput, productId?: string) => Promise<void>;
}) {
  const { productId } = useParams();
  const product = products.find((item) => item.id === productId);
  if (!product) {
    return <EmptyState icon="box" title="Product not found" description="It may have been deleted. Check your saved product list." action={<Link className="button button--primary" to="/products">View products</Link>} />;
  }
  return <AddProductPage key={product.id} product={product} categories={categories} onSave={onSave} />;
}

function ProductDetailsPage({
  products,
  repairs,
  categoryLabel,
  onDelete,
}: {
  products: Product[];
  repairs: RepairRequest[];
  categoryLabel: (category: Category) => string;
  onDelete: (product: Product) => Promise<void>;
}) {
  const { productId } = useParams();
  const product = products.find((item) => item.id === productId);
  const [formError, setFormError] = useState("");
  const [deleting, setDeleting] = useState(false);
  if (!product) {
    return <EmptyState icon="box" title="Product not found" description="It may have been deleted. Check your saved product list." action={<Link className="button button--primary" to="/products">View products</Link>} />;
  }
  const warranty = getWarrantyDetails(product);
  const history = repairs.filter((repair) => repair.productId === product.id);

  async function deleteCurrentProduct() {
    if (!product) return;
    const confirmed = window.confirm(
      `Delete ${product.brand} ${product.name}? Its repair history will be kept without the product.`,
    );
    if (!confirmed) return;
    setDeleting(true);
    setFormError("");
    try {
      await onDelete(product);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "The product could not be deleted.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="page-stack">
      <Link className="back-link" to="/products"><Icon name="arrow" size={17} /> All products</Link>
      <section className="product-detail-hero">
        <ProductGlyph category={product.category} />
        <div className="product-detail-hero__text"><p className="eyebrow">{categoryLabel(product.category)}</p><h2>{product.brand} {product.name}</h2><p>Added {formatTimestamp(product.createdAt)} · Stored locally</p></div>
        <StatusBadge status={warranty.status} />
      </section>
      <div className="detail-actions">
        <Link className="button button--secondary" to={`/products/${product.id}/edit`}><Icon name="box" size={16} /> Edit product</Link>
        <Button type="button" variant="quiet" className="button--danger" disabled={deleting} onClick={() => void deleteCurrentProduct()}><Icon name="close" size={16} /> {deleting ? "Deleting…" : "Delete product"}</Button>
      </div>
      {formError && <p className="form-error" role="alert">{formError}</p>}
      <div className="detail-grid">
        <section className="panel detail-panel">
          <div className="section-heading"><div><p className="eyebrow">THE IMPORTANT DETAILS</p><h2>Product information</h2></div></div>
          <div className="detail-list">
            <DetailRow icon="box" label="Category" value={categoryLabel(product.category)} />
            <DetailRow icon="calendar" label="Purchased" value={formatDate(product.purchaseDate)} />
            <DetailRow icon="shield" label="Warranty ends" value={`${formatDate(warranty.expiry)} · ${warrantyTimeLabel(warranty.daysLeft)}`} />
            <DetailRow icon="clock" label="Warranty duration" value={`${product.warrantyMonths} months`} />
            <DetailRow icon="box" label="Serial number" value={product.serialNumber || "Not added"} />
            <DetailRow icon="grid" label="Purchase price" value={formatMoney(product.price)} />
          </div>
          <Link className="button button--secondary detail-cta" to={`/repairs?product=${product.id}`}><Icon name="wrench" size={17} /> Log a repair</Link>
        </section>
        <section className="panel detail-panel">
          <div className="section-heading"><div><p className="eyebrow">CARE OVER TIME</p><h2>Maintenance history</h2></div></div>
          {history.length ? (
            <div className="timeline">
              {history.map((repair) => <div className="timeline-item" key={repair.id}><span className="timeline-dot" /><div><p className="timeline-date">{formatTimestamp(repair.createdAt)}</p><strong>{repair.problem}</strong><span>Repair request · {statusLabel(repair.status)}</span></div></div>)}
            </div>
          ) : (
            <EmptyState icon="clock" title="No history yet" description="Saved repair requests for this product will appear here." />
          )}
        </section>
      </div>
    </div>
  );
}

function DetailRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return <div className="detail-row"><span className="detail-row__icon"><Icon name={icon} size={17} /></span><span className="detail-row__label">{label}</span><strong>{value}</strong></div>;
}

function RepairsPage({
  products,
  repairs,
  statuses,
  onCreate,
  onStatusChange,
}: {
  products: Product[];
  repairs: RepairRequest[];
  statuses: StatusOption[];
  onCreate: (repair: RepairInput) => Promise<void>;
  onStatusChange: (repairId: string, status: RepairStatus) => Promise<void>;
}) {
  const [params] = useSearchParams();
  const [productId, setProductId] = useState(params.get("product") || "");
  const [problem, setProblem] = useState("");
  const [formError, setFormError] = useState("");
  const [adviceError, setAdviceError] = useState("");
  const [centres, setCentres] = useState<Centre[] | null>(null);
  const [centresError, setCentresError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const selectedProduct = products.find((product) => product.id === productId);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!problem.trim()) {
      setFormError("Describe what is wrong before logging the repair.");
      return;
    }
    setBusy(true);
    setFormError("");
    setAdviceError("");
    let advice: string[] | undefined;
    if (selectedProduct) {
      try {
        advice = (await fetchAdvice(problem.trim(), selectedProduct, getWarrantyDetails(selectedProduct).status)).steps;
      } catch (error) {
        setAdviceError(error instanceof Error
          ? `${error.message} Repair advice could not load; you can still save the repair request.`
          : "Repair advice could not load; you can still save the repair request.");
      }
    }
    try {
      await onCreate({
        productId: selectedProduct?.id ?? null,
        problem: problem.trim(),
        advice,
      });
      setProblem("");
      setShowForm(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "The repair request could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(repairId: string, status: RepairStatus) {
    setAdviceError("");
    try {
      await onStatusChange(repairId, status);
    } catch (error) {
      setAdviceError(error instanceof Error ? error.message : "Repair status could not be updated.");
    }
  }

  async function showCentres(product?: Product) {
    setCentresError("");
    try {
      const result = await fetchCentres({
        city: "Bengaluru",
        brand: product?.brand,
        category: product?.category,
      });
      setCentres(result.centres);
    } catch (error) {
      setCentresError(error instanceof Error ? error.message : "Sample centre listings are unavailable.");
    }
  }

  const sortedRepairs = [...repairs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="page-stack">
      <div className="page-intro page-intro--with-action">
        <div><p className="eyebrow">WHEN SOMETHING NEEDS A HAND</p><h2>Repairs</h2><p>Keep track of an issue and what happens next. Nagara does not contact a service centre.</p></div>
        <Button onClick={() => setShowForm((open) => !open)}><Icon name="plus" size={17} /> Log a repair</Button>
      </div>
      <div className="demo-callout"><span className="callout-icon"><Icon name="shield" size={17} /></span><p><strong>Stored locally.</strong> Repair records and status history are saved in this installation’s SQLite database. Status changes are for tracking here only; no real service centre is connected.</p></div>

      {showForm && (
        <form className="panel repair-form" onSubmit={submit}>
          <div className="section-heading"><div><p className="eyebrow">NEW REQUEST</p><h2>What needs attention?</h2></div><button type="button" className="icon-button" aria-label="Close form" onClick={() => setShowForm(false)}><Icon name="close" size={18} /></button></div>
          <div className="form-grid">
            <label className="form-field form-field--wide"><span>Product <small>(optional)</small></span><select value={productId} onChange={(event) => setProductId(event.target.value)}><option value="">Not added to my products</option>{products.map((product) => <option key={product.id} value={product.id}>{product.brand} {product.name}</option>)}</select>{!products.length && <small><Link to="/products/new">Add a product first</Link>, or log an issue without one.</small>}</label>
            <label className="form-field form-field--wide"><span>Describe the issue <b>*</b></span><textarea required maxLength={1000} rows={4} value={problem} onChange={(event) => setProblem(event.target.value)} placeholder="What happened? When did you first notice it?" /></label>
          </div>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="form-actions"><Button variant="quiet" type="button" onClick={() => setShowForm(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save repair request"}</Button></div>
        </form>
      )}

      <section className="panel repairs-panel">
        <div className="section-heading"><div><p className="eyebrow">YOUR REPAIR LOG</p><h2>Requests & history</h2></div><span className="record-count">{repairs.length} {repairs.length === 1 ? "request" : "requests"}</span></div>
        {adviceError && <p className="form-error" role="alert">{adviceError}</p>}
        {sortedRepairs.length ? (
          <div className="repair-list">
            {sortedRepairs.map((repair) => {
              const product = products.find((item) => item.id === repair.productId);
              return (
                <article className="repair-card" key={repair.id}>
                  <div className="repair-card__top">
                    <span className="repair-icon"><Icon name="wrench" size={19} /></span>
                    <div className="repair-card__title"><p className="eyebrow">{product ? `${product.brand} ${product.name}` : repair.productLabel}</p><h3>{repair.problem}</h3><span>Logged {formatTimestamp(repair.createdAt)}</span></div>
                    <label className="status-select-label"><span className="sr-only">Repair status</span><select aria-label="Repair status" value={repair.status} onChange={(event) => void changeStatus(repair.id, event.target.value as RepairStatus)}>{statuses.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}</select></label>
                  </div>
                  {repair.advice?.length ? <div className="repair-advice"><strong>Suggested next steps</strong><ol>{repair.advice.map((step, index) => <li key={`${repair.id}-${index}`}>{step}</li>)}</ol></div> : null}
                  <div className="repair-history">
                    <strong>History</strong>
                    {repair.history.map((event, index) => <span key={`${repair.id}-${index}`}><i />{statusLabel(event.status)} · {formatTimestamp(event.at)}</span>)}
                  </div>
                  <p className="repair-disclaimer">Status is saved locally. It has not been shared with a real service centre.</p>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState icon="wrench" title="No repair requests yet" description="If something needs attention, log it here and keep the details together." action={<Button variant="secondary" onClick={() => setShowForm(true)}><Icon name="plus" size={16} /> Log a repair issue</Button>} />
        )}
      </section>

      <section className="panel centres-panel">
        <div className="section-heading"><div><p className="eyebrow">DEMO LISTINGS</p><h2>Sample service centres</h2><p className="section-subtitle">Fictional listings for exploring the interface only.</p></div><Button variant="secondary" onClick={() => showCentres(selectedProduct)}>Show Bengaluru samples</Button></div>
        {centresError && <p className="form-error" role="alert">{centresError}</p>}
        {centres && <div className="centre-list">{centres.slice(0, 3).map((centre) => <article className="centre-card" key={centre.id}><div><strong>{centre.name}</strong><span>{centre.area} · {centre.distanceKm} km · {centre.hours}</span></div><p>{centre.disclaimer}</p></article>)}</div>}
      </section>
    </div>
  );
}

function statusLabel(status: RepairStatus) {
  const labels: Record<RepairStatus, string> = {
    requested: "Request saved",
    acknowledged: "Acknowledged",
    in_service: "With service centre",
    ready: "Ready for you",
    completed: "Completed",
  };
  return labels[status];
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  suggestions?: string[];
}

function AssistantPage({
  onCommitted,
}: {
  onCommitted: () => Promise<boolean>;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<AssistantPending | null>(null);
  const [busy, setBusy] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const conversationEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    conversationEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setDraft("");
    setVoiceError("");
    setMessages((current) => [...current, { id: newId(), role: "user", text: message }]);
    setBusy(true);
    try {
      const result = await sendAssistantMessage(message, pending);
      if (result.effects.length) await onCommitted();
      setPending(result.pending);
      setMessages((current) => [...current, {
        id: newId(),
        role: "assistant",
        text: result.reply,
        suggestions: result.suggestions,
      }]);
    } catch (error) {
      const detail = error instanceof ApiError ? error.message : "An unexpected error occurred.";
      setMessages((current) => [...current, {
        id: newId(),
        role: "assistant",
        text: `I couldn't reach the Nagara backend, so I couldn't process that request. ${detail} Your message has not been saved.`,
      }]);
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(draft);
  }

  return (
    <div className="assistant-page">
      <div className="assistant-heading">
        <span className="assistant-heading__icon"><Icon name="sparkles" size={23} /></span>
        <div><p className="eyebrow">A HELPFUL VOICE FOR YOUR HOME</p><h2>Ask Nagara</h2><p>Ask about your products, warranties or a repair. No question is too small.</p></div>
      </div>
      <div className="assistant-session-note"><Icon name="shield" size={16} /><span>Product and repair changes are saved in the local database. This conversation is not saved, and Nagara does not contact service centres.</span></div>
      <section className="chat-panel" aria-label="Nagara assistant chat">
        <div className="chat-scroll">
          {!messages.length && (
            <div className="chat-welcome">
              <span className="chat-avatar"><Icon name="sparkles" size={17} /></span>
              <div className="chat-bubble chat-bubble--assistant">
                <p>Hi, I’m Nagara. I can help you understand a warranty, add a product, or think through a repair.</p>
                <p className="chat-subtle">Products and repair requests are saved locally. This conversation isn’t stored, and I’m not connected to a service centre.</p>
                <div className="suggestion-list">
                  {["What do I own?", "Which warranties expire soon?", "My washing machine is leaking"].map((suggestion) => <button key={suggestion} type="button" onClick={() => void send(suggestion)}>{suggestion}<Icon name="chevron" size={14} /></button>)}
                </div>
              </div>
            </div>
          )}
          {messages.map((message) => (
            <div className={`chat-message chat-message--${message.role}`} key={message.id}>
              {message.role === "assistant" && <span className="chat-avatar"><Icon name="sparkles" size={16} /></span>}
              <div className={`chat-bubble chat-bubble--${message.role}`}>
                <p>{message.text}</p>
                {message.suggestions?.length ? <div className="suggestion-list">{message.suggestions.slice(0, 3).map((suggestion) => <button type="button" key={suggestion} onClick={() => void send(suggestion)}>{suggestion}<Icon name="chevron" size={14} /></button>)}</div> : null}
              </div>
            </div>
          ))}
          {busy && <div className="chat-message chat-message--assistant"><span className="chat-avatar"><Icon name="sparkles" size={16} /></span><div className="chat-bubble chat-bubble--assistant typing-indicator" aria-label="Nagara is responding"><i /><i /><i /></div></div>}
          <div ref={conversationEnd} />
        </div>
        {voiceError && <p className="chat-inline-error">{voiceError}</p>}
        <form className="chat-composer" onSubmit={submit}>
          <VoiceButton onTranscript={(text) => setDraft((current) => `${current} ${text}`.trim())} onError={setVoiceError} />
          <label className="sr-only" htmlFor="assistant-message">Your message</label>
          <textarea id="assistant-message" rows={1} maxLength={2000} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask about your home…" onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(draft); } }} />
          <button className="send-button" type="submit" disabled={busy || !draft.trim()} aria-label="Send message"><Icon name="send" size={18} /></button>
        </form>
        <p className="chat-footnote">Nagara’s guidance is based on the information you provide. For safety-critical issues, contact a qualified professional.</p>
      </section>
    </div>
  );
}

export default App;
