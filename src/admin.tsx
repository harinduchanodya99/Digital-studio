import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  BarChart3,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CircleHelp,
  ExternalLink,
  FileImage,
  Globe2,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Package,
  Plus,
  Search,
  Settings,
  Shield,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "./auth";
import { getAllContent } from "./data";
import { db, functions, storage } from "./firebase";
import type { ContentItem, Enquiry, SiteSettings } from "./types";

type Section = "Overview" | "Services" | "Pricing" | "Portfolio" | "Enquiries" | "Users" | "Manage Administrators" | "Website Settings";
type ContentCollection = "services" | "pricing" | "portfolio";

interface DashboardCounts {
  userCount: number;
  serviceCount: number;
  disabledServiceCount: number;
  pricingCount: number;
  disabledPricingCount: number;
  portfolioCount: number;
  enquiryCount: number;
  adminCount: number | null;
}

interface UserSummary {
  uid: string;
  email: string;
  name: string;
  role: "OWNER" | "ADMIN" | "CUSTOMER";
  accountStatus: "ACTIVE" | "DISABLED";
}

const sections: { name: Section; icon: typeof LayoutDashboard }[] = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Services", icon: Package },
  { name: "Pricing", icon: BarChart3 },
  { name: "Portfolio", icon: BriefcaseBusiness },
  { name: "Enquiries", icon: MessageSquareText },
];

const emptyCounts: DashboardCounts = {
  userCount: 0,
  serviceCount: 0,
  disabledServiceCount: 0,
  pricingCount: 0,
  disabledPricingCount: 0,
  portfolioCount: 0,
  enquiryCount: 0,
  adminCount: null,
};

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export function AdminDashboard() {
  const { user, role, logout } = useAuth();
  const [section, setSection] = useState<Section>("Overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isOwner = role === "OWNER";
  const menuSections = useMemo(() => [
    ...sections,
    ...(isOwner ? [
      { name: "Users" as Section, icon: Users },
      { name: "Manage Administrators" as Section, icon: Shield },
      { name: "Website Settings" as Section, icon: Settings },
    ] : []),
  ], [isOwner]);

  function navigate(next: Section) {
    setSection(next);
    setSidebarOpen(false);
  }

  return (
    <div className="admin-layout">
      {sidebarOpen && <button className="admin-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside className={`admin-sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="admin-brand"><span className="brand-mark"><Activity size={17} /></span><span>Digital Studio<small>STUDIO CONTROL</small></span><button className="admin-close-mobile" onClick={() => setSidebarOpen(false)} aria-label="Close navigation"><X size={18} /></button></div>
        <div className="admin-workspace"><span className="workspace-avatar">DS</span><span>Digital Studio<small>Workspace</small></span><ChevronDown size={15} /></div>
        <nav className="admin-nav" aria-label="Admin navigation">
          <span className="admin-nav-label">WORKSPACE</span>
          {menuSections.slice(0, 5).map((item) => <SidebarItem key={item.name} item={item} active={section === item.name} onClick={() => navigate(item.name)} />)}
          {isOwner && <><span className="admin-nav-label admin-nav-spaced">OWNER TOOLS</span>{menuSections.slice(5).map((item) => <SidebarItem key={item.name} item={item} active={section === item.name} onClick={() => navigate(item.name)} />)}</>}
        </nav>
        <div className="sidebar-bottom"><LinkToWebsite /><div className="admin-user"><span className="user-avatar">{(user?.displayName || user?.email || "A").slice(0, 1).toUpperCase()}</span><div><b>{user?.displayName || "Administrator"}</b><small>{role === "OWNER" ? "Primary owner" : "Administrator"}</small></div><button title="Sign out" onClick={() => void logout()}><LogOut size={16} /></button></div></div>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar"><button className="admin-menu-toggle" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu size={20} /></button><div className="admin-breadcrumb"><span>Workspace</span><span>/</span><b>{section}</b></div><div className="admin-top-right"><span className="live-indicator"><i /> Live site</span><a href="/" target="_blank" rel="noreferrer" aria-label="Open website"><ExternalLink size={16} /></a><span className="user-avatar top-avatar">{(user?.displayName || user?.email || "A").slice(0, 1).toUpperCase()}</span></div></header>
        <div className="admin-content">
          {section === "Overview" && <Overview onNavigate={navigate} isOwner={isOwner} />}
          {section === "Services" && <ContentManager collectionName="services" title="Services" description="Manage the services visitors can explore on your website." isOwner={isOwner} />}
          {section === "Pricing" && <ContentManager collectionName="pricing" title="Pricing packages" description="Keep your offers clear and your pricing up to date." isOwner={isOwner} />}
          {section === "Portfolio" && <ContentManager collectionName="portfolio" title="Portfolio projects" description="Showcase the work and ideas behind your studio." isOwner={isOwner} />}
          {section === "Enquiries" && <Enquiries />}
          {section === "Users" && isOwner && <UsersPanel />}
          {section === "Manage Administrators" && isOwner && <AdministratorsPanel currentUid={user?.uid ?? ""} />}
          {section === "Website Settings" && isOwner && <SettingsPanel />}
        </div>
      </main>
    </div>
  );
}

function LinkToWebsite() {
  return <a className="admin-site-link" href="/" target="_blank" rel="noreferrer"><Globe2 size={16} /> View website <ExternalLink size={13} /></a>;
}

function SidebarItem({ item, active, onClick }: { item: { name: Section; icon: typeof LayoutDashboard }; active: boolean; onClick: () => void }) {
  const Icon = item.icon;
  return <button className={`admin-nav-item ${active ? "active" : ""}`} onClick={onClick}><Icon size={17} /><span>{item.name}</span>{item.name === "Enquiries" && <span className="nav-item-dot" />}</button>;
}

function Overview({ onNavigate, isOwner }: { onNavigate: (section: Section) => void; isOwner: boolean }) {
  const [counts, setCounts] = useState(emptyCounts);
  const [recent, setRecent] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!functions || !db) {
      setLoading(false);
      setError("Connect Firebase to load dashboard data.");
      return;
    }
    try {
      const getStats = httpsCallable<unknown, DashboardCounts>(functions, "getDashboardStats");
      const [stats, enquiries] = await Promise.all([
        getStats(),
        getDocs(query(collection(db, "enquiries"), orderBy("createdAt", "desc"), limit(5))),
      ]);
      setCounts(stats.data);
      setRecent(enquiries.docs.map((item) => ({ id: item.id, ...(item.data() as Omit<Enquiry, "id">) })));
      setError("");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  const statCards = [
    { label: "Registered users", value: counts.userCount, icon: Users, note: "Across all accounts" },
    ...(isOwner ? [{ label: "Administrators", value: counts.adminCount ?? 0, icon: Shield, note: "Approved access" }] : []),
    { label: "Active services", value: counts.serviceCount, icon: Package, note: "Website services" },
    { label: "Disabled services", value: counts.disabledServiceCount, icon: Package, note: "Hidden from public" },
    { label: "Portfolio projects", value: counts.portfolioCount, icon: BriefcaseBusiness, note: "Total projects" },
    { label: "Active pricing", value: counts.pricingCount, icon: BarChart3, note: "Active packages" },
    { label: "Disabled pricing", value: counts.disabledPricingCount, icon: BarChart3, note: "Hidden from public" },
  ];

  return <><DashboardTitle eyebrow="MONDAY, LET’S MAKE IT COUNT" title="Good to see you." description="Here’s what’s happening across your digital studio." actions={<button className="button button-primary" onClick={() => onNavigate("Services")}><Plus size={16} /> Add new content</button>} />
    {error && <div className="admin-alert" role="alert"><CircleHelp size={17} />{error}</div>}
    <div className={`stats-grid ${isOwner ? "" : "stats-admin"}`}>{statCards.map((card) => {const Icon = card.icon; return <div className="stat-card" key={card.label}><div className="stat-card-top"><span>{card.label}</span><Icon size={18} /></div><strong>{loading ? "—" : card.value.toLocaleString()}</strong><small>{card.note}</small><span className="stat-decoration" /></div>;})}</div>
    <div className="overview-lower"><div className="admin-panel recent-panel"><div className="panel-heading"><div><h3>Recent enquiries</h3><p>The latest messages from prospective clients.</p></div><button className="panel-link" onClick={() => onNavigate("Enquiries")}>View all <ArrowDown size={14} /></button></div>{loading ? <TableLoading /> : recent.length ? <div className="table-scroll"><table><thead><tr><th>CLIENT</th><th>SERVICE</th><th>RECEIVED</th><th>STATUS</th></tr></thead><tbody>{recent.map((enquiry) => <tr key={enquiry.id}><td><b>{enquiry.name}</b><small>{enquiry.email}</small></td><td>{enquiry.service}</td><td>{formatDate(enquiry.createdAt)}</td><td><StatusBadge status={enquiry.status} /></td></tr>)}</tbody></table></div> : <div className="table-empty"><MessageSquareText size={22} /><b>No enquiries yet</b><span>New project messages will appear here.</span></div>}</div><div className="admin-panel quick-panel"><div className="panel-heading"><div><h3>Quick actions</h3><p>Jump right into it.</p></div></div><QuickAction icon={Package} title="Add a service" onClick={() => onNavigate("Services")} /><QuickAction icon={BarChart3} title="Update pricing" onClick={() => onNavigate("Pricing")} /><QuickAction icon={FileImage} title="Add portfolio work" onClick={() => onNavigate("Portfolio")} /><QuickAction icon={MessageSquareText} title="Manage enquiries" onClick={() => onNavigate("Enquiries")} />{isOwner && <QuickAction icon={Shield} title="Manage administrators" onClick={() => onNavigate("Manage Administrators")} />}</div></div>
  </>;
}

function DashboardTitle({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: ReactNode }) {
  return <div className="dashboard-title"><div><span className="eyebrow"><span /> {eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{actions && <div className="dashboard-actions">{actions}</div>}</div>;
}

function QuickAction({ icon: Icon, title, onClick }: { icon: typeof Package; title: string; onClick: () => void }) {
  return <button className="quick-action" onClick={onClick}><span><Icon size={16} /></span>{title}<ArrowDown size={14} /></button>;
}

function ContentManager({ collectionName, title, description, isOwner }: { collectionName: ContentCollection; title: string; description: string; isOwner: boolean }) {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<ContentItem | null | undefined>(undefined);

  const load = useCallback(async () => {
    try {
      const rows = await getAllContent(collectionName);
      setItems(rows as ContentItem[]);
      setError("");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, [collectionName]);

  useEffect(() => { void load(); }, [load]);
  const filtered = items.filter((item) => `${item.name} ${item.description}`.toLowerCase().includes(search.toLowerCase()));

  async function toggle(item: ContentItem) {
    if (!db) return;
    try {
      await updateDoc(doc(db, collectionName, item.id), { enabled: !item.enabled, updatedAt: serverTimestamp() });
      setItems((previous) => previous.map((entry) => entry.id === item.id ? { ...entry, enabled: !entry.enabled } : entry));
      setNotice(`${item.name} ${item.enabled ? "disabled" : "enabled"}.`);
    } catch (reason) { setError(messageOf(reason)); }
  }

  async function remove(item: ContentItem) {
    if (!db || !window.confirm(`Delete “${item.name}”? This cannot be undone.`)) return;
    try {
      await deleteDoc(doc(db, collectionName, item.id));
      if (storage && item.imagePath) await deleteObject(ref(storage, item.imagePath)).catch((reason: unknown) => setError(`Content deleted, but image cleanup failed: ${messageOf(reason)}`));
      setItems((previous) => previous.filter((entry) => entry.id !== item.id));
      setNotice(`${item.name} deleted.`);
    } catch (reason) { setError(messageOf(reason)); }
  }

  async function reorder(item: ContentItem, direction: -1 | 1) {
    const index = items.findIndex((entry) => entry.id === item.id);
    const target = items[index + direction];
    if (!db || !target) return;
    try {
      await Promise.all([
        updateDoc(doc(db, collectionName, item.id), { order: target.order ?? index }),
        updateDoc(doc(db, collectionName, target.id), { order: item.order ?? index + direction }),
      ]);
      await load();
    } catch (reason) { setError(messageOf(reason)); }
  }

  async function save(values: Omit<ContentItem, "id">, file?: File) {
    if (!db) throw new Error("Firebase is not configured.");
    const id = editing?.id;
    const target = id ? doc(db, collectionName, id) : doc(collection(db, collectionName));
    const current = editing ?? null;
    let imageUrl = values.imageUrl ?? "";
    let imagePath = values.imagePath ?? "";
    if (file) {
      if (!storage) throw new Error("Firebase Storage is not configured.");
      imagePath = `${collectionName}/${target.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const imageRef = ref(storage, imagePath);
      await uploadBytes(imageRef, file, { contentType: file.type });
      imageUrl = await getDownloadURL(imageRef);
      if (current?.imagePath && current.imagePath !== imagePath) {
        await deleteObject(ref(storage, current.imagePath)).catch((reason: unknown) => setError(`Image updated, but the previous image could not be removed: ${messageOf(reason)}`));
      }
    }
    const normalized = {
      ...values,
      imageUrl,
      imagePath,
      order: Number(values.order) || 0,
      updatedAt: serverTimestamp(),
      ...(current ? {} : { createdAt: serverTimestamp() }),
    };
    if (id) await updateDoc(target, normalized);
    else await setDoc(target, normalized);
    await load();
    setEditing(undefined);
    setNotice(`${values.name} ${current ? "updated" : "added"}.`);
  }

  return <><DashboardTitle eyebrow="CONTENT MANAGEMENT" title={title} description={description} actions={<button className="button button-primary" onClick={() => setEditing(null)}><Plus size={16} /> Add {singular(collectionName)}</button>} />
    {notice && <div className="admin-success"><Check size={16} />{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15} /></button></div>}
    {error && <div className="admin-alert" role="alert"><CircleHelp size={17} />{error}<button onClick={() => setError("")} aria-label="Dismiss"><X size={15} /></button></div>}
    <div className="admin-panel content-panel"><div className="content-toolbar"><div><h3>All {title.toLowerCase()}</h3><p>{items.length} {items.length === 1 ? singular(collectionName) : plural(collectionName)} in your workspace</p></div><label className="admin-search"><Search size={16} /><input placeholder={`Search ${singular(collectionName)}…`} value={search} onChange={(event) => setSearch(event.target.value)} /><kbd>⌘ K</kbd></label></div>
      {loading ? <TableLoading /> : filtered.length ? <div className="table-scroll"><table className="content-table"><thead><tr><th>{collectionName === "portfolio" ? "PROJECT" : "NAME"}</th>{collectionName === "pricing" && <th>PRICE</th>}{collectionName === "portfolio" && <th>CATEGORY</th>}<th>DISPLAY ORDER</th><th>STATUS</th><th>UPDATED</th><th /></tr></thead><tbody>{filtered.map((item, index) => <tr key={item.id}><td><div className="item-cell"><span className="item-thumb">{item.imageUrl || item.thumbnailUrl ? <img src={item.imageUrl || item.thumbnailUrl} alt="" /> : <SparklesIcon />}</span><div><b>{item.name}</b><small>{item.description}</small></div></div></td>{collectionName === "pricing" && <td><b>{item.currency || "LKR"} {Number(item.price ?? 0).toLocaleString()}</b>{item.featured && <span className="featured-mini">Featured</span>}</td>}{collectionName === "portfolio" && <td>{item.category || "—"}{item.sample && <span className="featured-mini">Sample</span>}</td>}<td><div className="reorder-buttons"><span>{item.order ?? index + 1}</span><button title="Move up" disabled={index === 0} onClick={() => void reorder(item, -1)}><ArrowUp size={13} /></button><button title="Move down" disabled={index === filtered.length - 1} onClick={() => void reorder(item, 1)}><ArrowDown size={13} /></button></div></td><td><button className={`toggle ${item.enabled ? "toggle-on" : ""}`} role="switch" aria-checked={item.enabled} aria-label={`${item.enabled ? "Disable" : "Enable"} ${item.name}`} onClick={() => void toggle(item)}><span /></button><span className={`status-label ${item.enabled ? "status-live" : "status-off"}`}>{item.enabled ? "Enabled" : "Disabled"}</span></td><td>{formatDate(item.updatedAt as { seconds: number } | undefined)}</td><td><div className="row-actions"><button title="Edit" onClick={() => setEditing(item)}><Settings size={15} /></button><button title="Delete" onClick={() => void remove(item)}><Trash2 size={15} /></button></div></td></tr>)}</tbody></table></div> : <div className="table-empty"><Package size={23} /><b>{search ? "No matching items" : `No ${plural(collectionName)} yet`}</b><span>{search ? "Try a different search." : `Add your first ${singular(collectionName)} to get started.`}</span>{!search && <button className="button button-outline" onClick={() => setEditing(null)}><Plus size={15} /> Add {singular(collectionName)}</button>}</div>}
    </div>
    {editing !== undefined && <ContentModal collectionName={collectionName} item={editing} isOwner={isOwner} onClose={() => setEditing(undefined)} onSave={save} />}
  </>;
}

function SparklesIcon() {
  return <ImagePlus size={18} />;
}

function singular(collectionName: ContentCollection) {
  return collectionName === "pricing" ? "package" : collectionName === "portfolio" ? "project" : "service";
}

function plural(collectionName: ContentCollection) {
  return collectionName === "pricing" ? "packages" : collectionName === "portfolio" ? "projects" : "services";
}

function ContentModal({ collectionName, item, isOwner, onClose, onSave }: { collectionName: ContentCollection; item: ContentItem | null; isOwner: boolean; onClose: () => void; onSave: (values: Omit<ContentItem, "id">, file?: File) => Promise<void> }) {
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [order, setOrder] = useState(item?.order ?? 0);
  const [price, setPrice] = useState(item?.price ?? 0);
  const [currency, setCurrency] = useState(item?.currency ?? "LKR");
  const [category, setCategory] = useState(item?.category ?? "");
  const [demoUrl, setDemoUrl] = useState(item?.demoUrl ?? "");
  const [featured, setFeatured] = useState(item?.featured ?? false);
  const [sample, setSample] = useState(item?.sample ?? false);
  const [enabled, setEnabled] = useState(item?.enabled ?? true);
  const [file, setFile] = useState<File>();
  const [imageUrl, setImageUrl] = useState(item?.imageUrl ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave({
        name: name.trim(),
        description: description.trim(),
        enabled,
        order: Number(order),
        price: collectionName === "pricing" ? Number(price) : undefined,
        currency: collectionName === "pricing" ? currency.trim().toUpperCase() : undefined,
        featured: collectionName === "pricing" ? featured : undefined,
        category: collectionName === "portfolio" ? category.trim() : undefined,
        demoUrl: collectionName === "portfolio" ? demoUrl.trim() : undefined,
        sample: collectionName === "portfolio" ? sample : undefined,
        imageUrl: item?.imageUrl,
        imagePath: item?.imagePath,
      }, file);
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className="edit-modal" role="dialog" aria-modal="true" aria-labelledby="modal-heading"><div className="modal-header"><div><span className="eyebrow"><span /> CONTENT EDITOR</span><h2 id="modal-heading">{item ? "Edit" : "Add"} {singular(collectionName)}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button></div><form className="modal-form" onSubmit={(event) => void submit(event)}><label>{collectionName === "portfolio" ? "Project name" : collectionName === "pricing" ? "Package name" : "Service name"}<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label><label>Description<textarea required minLength={5} maxLength={1000} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} /></label>{collectionName === "pricing" && <div className="field-row"><label>Price<input required type="number" min={0} step="1" value={price} onChange={(event) => setPrice(Number(event.target.value))} /></label><label>Currency<input required maxLength={5} value={currency} onChange={(event) => setCurrency(event.target.value)} /></label></div>}{collectionName === "portfolio" && <><div className="field-row"><label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Choose category</option><option>Website</option><option>Graphic design</option><option>Video editing</option><option>Social media</option><option>Digital product</option><option>Other</option></select></label><label>Demo link (optional)<input type="url" value={demoUrl} onChange={(event) => setDemoUrl(event.target.value)} placeholder="https://" /></label></div><label className="checkbox-field"><input type="checkbox" checked={sample} onChange={(event) => setSample(event.target.checked)} /> Label as sample work</label></>}<label>Display order<input type="number" min={0} step={1} value={order} onChange={(event) => setOrder(Number(event.target.value))} /></label><label className="upload-field"><span>Cover image <small>JPG, PNG or WebP · max 10 MB</small></span><input type="file" accept="image/*" onChange={(event) => {const selected = event.target.files?.[0]; if (selected) { if (selected.size > 10 * 1024 * 1024) { setError("Choose an image smaller than 10 MB."); return; } setFile(selected); setImageUrl(URL.createObjectURL(selected)); }}} />{imageUrl && <img className="upload-preview" src={imageUrl} alt="Selected cover preview" />}</label>{collectionName === "pricing" && <label className="checkbox-field"><input type="checkbox" checked={featured} onChange={(event) => setFeatured(event.target.checked)} /> Feature this package</label>}<label className="checkbox-field"><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} /> Visible on the public website</label>{error && <p className="form-error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? "Saving…" : item ? "Save changes" : `Add ${singular(collectionName)}`}</button></div>{!isOwner && <small className="modal-footnote">Changes are protected by your administrator role.</small>}</form></div></div>;
}

function Enquiries() {
  const [items, setItems] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All enquiries");
  const [search, setSearch] = useState("");
  const statuses: Enquiry["status"][] = ["New", "Contacted", "In Progress", "Completed", "Rejected"];

  const load = useCallback(async () => {
    if (!db) { setError("Connect Firebase to view enquiries."); setLoading(false); return; }
    try {
      const snapshot = await getDocs(query(collection(db, "enquiries"), orderBy("createdAt", "desc")));
      setItems(snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as Omit<Enquiry, "id">) })));
    } catch (reason) { setError(messageOf(reason)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function changeStatus(item: Enquiry, status: Enquiry["status"]) {
    if (!db) return;
    try {
      await updateDoc(doc(db, "enquiries", item.id), { status });
      setItems((previous) => previous.map((entry) => entry.id === item.id ? { ...entry, status } : entry));
    } catch (reason) { setError(messageOf(reason)); }
  }

  const filtered = items.filter((item) => (filter === "All enquiries" || item.status === filter) && `${item.name} ${item.email} ${item.service}`.toLowerCase().includes(search.toLowerCase()));

  return <><DashboardTitle eyebrow="CLIENT MESSAGES" title="Enquiries" description="Every new idea begins with a conversation." /><div className="admin-panel content-panel"><div className="content-toolbar"><div><h3>All enquiries <span className="count-pill">{items.length}</span></h3><p>Read and update the status of incoming project enquiries.</p></div><label className="admin-search"><Search size={16} /><input placeholder="Search enquiries…" value={search} onChange={(event) => setSearch(event.target.value)} /></label></div><div className="filter-toolbar"><div className="filter-chips">{["All enquiries", ...statuses].map((status) => <button key={status} className={filter === status ? "filter-active" : ""} onClick={() => setFilter(status)}>{status}{status === "New" && <span>{items.filter((item) => item.status === "New").length}</span>}</button>)}</div></div>{error && <div className="admin-alert">{error}</div>}{loading ? <TableLoading /> : filtered.length ? <div className="table-scroll"><table className="enquiry-table"><thead><tr><th>CLIENT</th><th>REQUESTED SERVICE</th><th>PROJECT DESCRIPTION</th><th>SUBMITTED</th><th>STATUS</th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}><td><b>{item.name}</b><a href={`mailto:${item.email}`}>{item.email}</a><a href={`https://wa.me/${item.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">{item.whatsapp}</a></td><td>{item.service}</td><td className="enquiry-description">{item.description}</td><td>{formatDate(item.createdAt)}</td><td><select className={`status-select status-${item.status.toLowerCase().replace(" ", "-")}`} aria-label={`Status for ${item.name}`} value={item.status} onChange={(event) => void changeStatus(item, event.target.value as Enquiry["status"])}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></td></tr>)}</tbody></table></div> : <div className="table-empty"><MessageSquareText size={23} /><b>{search || filter !== "All enquiries" ? "No matching enquiries" : "No enquiries yet"}</b><span>New project messages will appear here.</span></div>}</div></>;
}

function UsersPanel() {
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All users");
  const { refreshClaims } = useAuth();
  const load = useCallback(async () => {
    if (!db) { setError("Connect Firebase to manage users."); setLoading(false); return; }
    try {
      const result = await getDocs(collection(db, "users"));
      setUsers(result.docs.map((entry) => entry.data() as UserSummary).sort((a, b) => a.email.localeCompare(b.email)));
      setError("");
    } catch (reason) { setError(messageOf(reason)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function changeUser(user: UserSummary, role: UserSummary["role"], accountStatus: UserSummary["accountStatus"]) {
    if (!functions) return;
    try {
      const manage = httpsCallable(functions, "manageUserAccess");
      await manage({ uid: user.uid, role, accountStatus });
      await load();
      await refreshClaims();
    } catch (reason) { setError(messageOf(reason)); }
  }
  const filtered = users.filter((user) => (filter === "All users" || user.role === filter.toUpperCase()) && `${user.name} ${user.email}`.toLowerCase().includes(search.toLowerCase()));

  return <><DashboardTitle eyebrow="ACCOUNT DIRECTORY" title="Users" description="Review registered accounts and their access status." /><div className="admin-panel content-panel"><div className="content-toolbar"><div><h3>Registered users <span className="count-pill">{users.length}</span></h3><p>Only the primary owner can view this directory.</p></div><label className="admin-search"><Search size={16} /><input placeholder="Search name or email…" value={search} onChange={(event) => setSearch(event.target.value)} /></label></div><div className="filter-toolbar"><div className="filter-chips">{["All users", "Customer", "Admin", "Owner"].map((item) => <button className={filter === item ? "filter-active" : ""} key={item} onClick={() => setFilter(item)}>{item}</button>)}</div></div>{error && <div className="admin-alert" role="alert">{error}</div>}{loading ? <TableLoading /> : <div className="table-scroll"><table><thead><tr><th>ACCOUNT</th><th>ROLE</th><th>STATUS</th><th>ACCOUNT ACTION</th></tr></thead><tbody>{filtered.map((entry) => <tr key={entry.uid}><td><div className="user-table-cell"><span className="user-avatar">{(entry.name || entry.email || "U").slice(0, 1).toUpperCase()}</span><div><b>{entry.name || "Unnamed account"}</b><small>{entry.email}</small></div></div></td>  <td><RoleBadge role={entry.role} /></td><td><StatusBadge status={entry.accountStatus} /></td><td>{entry.role === "OWNER" ? <span className="protected-label"><Shield size={14} /> Protected owner</span> : <button className="button button-outline button-small" onClick={() => void changeUser(entry, entry.role, entry.accountStatus === "ACTIVE" ? "DISABLED" : "ACTIVE")}>{entry.accountStatus === "ACTIVE" ? "Deactivate" : "Reactivate"}</button>}</td></tr>)}</tbody></table></div>}</div></>;
}

function AdministratorsPanel({ currentUid }: { currentUid: string }) {
  const [admins, setAdmins] = useState<UserSummary[]>([]);
  const [results, setResults] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [busyUid, setBusyUid] = useState("");
  const [error, setError] = useState("");
  const { refreshClaims } = useAuth();

  const loadAdmins = useCallback(async () => {
    if (!db) { setLoading(false); setError("Connect Firebase to manage administrators."); return; }
    try {
      const querySnapshot = await getDocs(query(collection(db, "users"), where("role", "==", "ADMIN")));
      setAdmins(querySnapshot.docs.map((entry) => entry.data() as UserSummary));
    } catch (reason) { setError(messageOf(reason)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadAdmins(); }, [loadAdmins]);

  async function searchUsers(value: string) {
    setSearch(value);
    if (value.trim().length < 2) { setResults([]); return; }
    if (!functions) return;
    try {
      const searchCall = httpsCallable<{ query: string }, { users: UserSummary[] }>(functions, "searchUsers");
      const result = await searchCall({ query: value.trim() });
      setResults(result.data.users);
      setError("");
    } catch (reason) { setError(messageOf(reason)); }
  }

  async function setAccess(user: UserSummary, role: "ADMIN" | "CUSTOMER", accountStatus: "ACTIVE" | "DISABLED") {
    if (!functions) return;
    setBusyUid(user.uid);
    try {
      const manage = httpsCallable(functions, "manageUserAccess");
      await manage({ uid: user.uid, role, accountStatus });
      setResults((previous) => previous.map((entry) => entry.uid === user.uid ? { ...entry, role, accountStatus } : entry));
      await loadAdmins();
      await refreshClaims();
    } catch (reason) { setError(messageOf(reason)); }
    finally { setBusyUid(""); }
  }

  return <><DashboardTitle eyebrow="OWNER CONTROLS" title="Manage administrators" description="Only the primary owner can grant or remove administrator access." />
    <div className="admin-alert info-alert"><Shield size={17} /><span>Administrator privileges are granted by the secure server. Changes to browser profiles cannot grant access.</span></div>
    {error && <div className="admin-alert" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss"><X size={15} /></button></div>}
    <div className="admin-panel admin-search-panel"><div className="panel-heading"><div><h3>Find a registered user</h3><p>Search by name or email, then promote an existing account.</p></div><span className="owner-only-tag"><Shield size={13} /> OWNER ONLY</span></div><label className="admin-search admin-search-wide"><Search size={16} /><input value={search} onChange={(event) => void searchUsers(event.target.value)} placeholder="Enter at least 2 characters…" /><kbd>EMAIL OR NAME</kbd></label>{search.trim().length > 0 && search.trim().length < 2 && <p className="search-hint">Enter at least two characters to search.</p>}{results.length > 0 && <div className="admin-user-results">{results.map((entry) => <div className="admin-result-row" key={entry.uid}><div className="user-table-cell"><span className="user-avatar">{(entry.name || entry.email || "U").slice(0, 1).toUpperCase()}</span><div><b>{entry.name || "Unnamed account"}</b><small>{entry.email}</small></div></div><RoleBadge role={entry.role} /><span className="result-status">{entry.accountStatus}</span>{entry.uid === currentUid || entry.role === "OWNER" ? <span className="protected-label"><Shield size={14} /> Protected</span> : entry.role === "ADMIN" ? <button className="button button-outline button-small" disabled={busyUid === entry.uid} onClick={() => void setAccess(entry, "CUSTOMER", entry.accountStatus)}>{busyUid === entry.uid ? "Saving…" : "Remove admin"}</button> : <button className="button button-primary button-small" disabled={busyUid === entry.uid || entry.accountStatus !== "ACTIVE"} onClick={() => void setAccess(entry, "ADMIN", "ACTIVE")}>{busyUid === entry.uid ? "Saving…" : "Promote to admin"}</button>}</div>)}</div>}{search.trim().length >= 2 && results.length === 0 && <div className="search-no-results">No matching registered accounts found.</div>}</div>
    <div className="admin-panel content-panel"><div className="content-toolbar"><div><h3>Administrator list <span className="count-pill">{admins.length}</span></h3><p>Manage existing administrator access and account status.</p></div></div>{loading ? <TableLoading /> : admins.length ? <div className="table-scroll"><table><thead><tr><th>ADMINISTRATOR</th><th>STATUS</th><th>PERMISSIONS</th><th>ACCOUNT</th></tr></thead><tbody>{admins.map((entry) => <tr key={entry.uid}><td><div className="user-table-cell"><span className="user-avatar">{(entry.name || entry.email || "A").slice(0, 1).toUpperCase()}</span><div><b>{entry.name || "Administrator"}</b><small>{entry.email}</small></div></div></td><td><StatusBadge status={entry.accountStatus} /></td><td><RoleBadge role="ADMIN" /></td><td><button className="button button-outline button-small" disabled={entry.uid === currentUid || busyUid === entry.uid} onClick={() => void setAccess(entry, "ADMIN", entry.accountStatus === "ACTIVE" ? "DISABLED" : "ACTIVE")}>{entry.accountStatus === "ACTIVE" ? "Deactivate" : "Reactivate"}</button></td></tr>)}</tbody></table></div> : <div className="table-empty"><Shield size={23} /><b>No administrators yet</b><span>Search for a registered customer above to promote them.</span></div>}</div>
  </>;
}

function SettingsPanel() {
  const [settings, setSettings] = useState<SiteSettings>({ businessName: "Digital Studio", description: "", email: "", whatsapp: "", logoUrl: "", instagram: "", facebook: "", youtube: "", footer: "" });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [file, setFile] = useState<File>();
  useEffect(() => {
    if (!db) { setError("Connect Firebase to manage website settings."); setLoading(false); return; }
    getDoc(doc(db, "settings", "public")).then((snapshot) => {
      if (snapshot.exists()) setSettings((current) => ({ ...current, ...(snapshot.data() as Partial<SiteSettings>) }));
    }).catch((reason: unknown) => setError(messageOf(reason))).finally(() => setLoading(false));
  }, []);

  function setField<K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!db) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      let updated = settings;
      if (file) {
        if (!storage) throw new Error("Firebase Storage is not configured.");
        const path = `settings/brand/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
        const imageRef = ref(storage, path);
        await uploadBytes(imageRef, file, { contentType: file.type });
        updated = { ...updated, logoUrl: await getDownloadURL(imageRef) };
      }
      await setDoc(doc(db, "settings", "public"), { ...updated, updatedAt: serverTimestamp() }, { merge: true });
      setSettings(updated);
      setFile(undefined);
      setNotice("Website settings saved. Public pages will reflect your changes.");
    } catch (reason) { setError(messageOf(reason)); }
    finally { setBusy(false); }
  }

  return <><DashboardTitle eyebrow="BRAND & CONTACT" title="Website settings" description="Update the public details and social links shown across your website." /><div className="admin-alert info-alert"><Shield size={17} /><span>Website settings are protected. Only the authenticated primary owner can change these values.</span></div>{error && <div className="admin-alert" role="alert">{error}</div>}{notice && <div className="admin-success"><Check size={16} />{notice}</div>}<form className="admin-panel settings-form" onSubmit={(event) => void save(event)}><div className="panel-heading"><div><h3>Business details</h3><p>These details appear on public pages and contact links.</p></div><span className="owner-only-tag"><Shield size={13} /> OWNER ONLY</span></div>{loading ? <TableLoading /> : <><div className="settings-fields"><label>Business name<input required value={settings.businessName} onChange={(e) => setField("businessName", e.target.value)} /></label><label>Contact email<input required type="email" value={settings.email} onChange={(e) => setField("email", e.target.value)} /></label><label>WhatsApp number<input type="tel" value={settings.whatsapp} onChange={(e) => setField("whatsapp", e.target.value)} placeholder="94…" /></label><label>Instagram URL<input type="url" value={settings.instagram} onChange={(e) => setField("instagram", e.target.value)} placeholder="https://" /></label><label>Facebook URL<input type="url" value={settings.facebook} onChange={(e) => setField("facebook", e.target.value)} placeholder="https://" /></label><label>YouTube URL<input type="url" value={settings.youtube} onChange={(e) => setField("youtube", e.target.value)} placeholder="https://" /></label><label className="settings-wide">Business description<textarea rows={3} maxLength={500} value={settings.description} onChange={(e) => setField("description", e.target.value)} /></label><label className="settings-wide">Footer information<input value={settings.footer} onChange={(e) => setField("footer", e.target.value)} /></label><label className="upload-field settings-wide"><span>Brand logo <small>JPG, PNG or WebP · max 10 MB</small></span><input type="file" accept="image/*" onChange={(e) => {const selected = e.target.files?.[0]; if (selected && selected.size <= 10 * 1024 * 1024) setFile(selected); else if (selected) setError("Choose an image smaller than 10 MB.");}} />{settings.logoUrl && <img className="settings-logo-preview" src={file ? URL.createObjectURL(file) : settings.logoUrl} alt="Business logo preview" />}</label></div><div className="settings-save-row"><span>Changes are published immediately after saving.</span><button className="button button-primary" disabled={busy}>{busy ? "Saving…" : "Save settings"} <Check size={15} /></button></div></>}</form></>;
}

function RoleBadge({ role }: { role: UserSummary["role"] }) {
  return <span className={`role-badge role-${role.toLowerCase()}`}>{role}</span>;
}

function StatusBadge({ status }: { status?: string }) {
  const normalized = (status ?? "New").toLowerCase().replace(" ", "-");
  return <span className={`status-badge badge-${normalized}`}><i />{status ?? "New"}</span>;
}

function TableLoading() {
  return <div className="table-loading"><span className="spinner" /><span>Loading your workspace…</span></div>;
}

function formatDate(value?: { seconds: number } | null) {
  if (!value?.seconds) return "—";
  return new Intl.DateTimeFormat("en-LK", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value.seconds * 1000));
}
