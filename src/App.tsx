import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Helmet } from "react-helmet-async";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Clapperboard,
  Code2,
  Dribbble,
  Facebook,
  Figma,
  Instagram,
  Layers3,
  Menu,
  Palette,
  Play,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { AuthForm, useAuth } from "./auth";
import { isFirebaseConfigured, db, functions } from "./firebase";
import { useContent, usePublicSettings } from "./data";
import { AdminDashboard } from "./admin";
import type { ContentItem, SiteSettings } from "./types";
import { httpsCallable } from "firebase/functions";

const defaultSettings: SiteSettings = {
  businessName: "Digital Studio",
  description: "We help ambitious businesses turn good ideas into meaningful digital experiences.",
  email: "hello@digitalstudio.lk",
  whatsapp: "",
  logoUrl: "",
  instagram: "",
  facebook: "",
  youtube: "",
  footer: "Made with care in Sri Lanka.",
};

const services = [
  { title: "Website development", icon: Code2, description: "Fast, thoughtful websites that turn curious visitors into customers." },
  { title: "Graphic design", icon: Palette, description: "Distinctive visual identities and graphics that feel like your brand." },
  { title: "Social media design", icon: Instagram, description: "Scroll-stopping social posts, designed to work together." },
  { title: "YouTube thumbnails", icon: Play, description: "Clear, compelling thumbnails that earn the next click." },
  { title: "Video editing", icon: Clapperboard, description: "Polished stories, cut with intention and ready to share." },
  { title: "YouTube Shorts", icon: Sparkles, description: "Short-form edits shaped for vertical screens and quick attention." },
  { title: "Digital products", icon: Layers3, description: "Useful templates, guides, and digital products made with care." },
];

const fallbackPrices = [
  { name: "One-page website", description: "A focused, beautiful home for your business.", price: 7500 },
  { name: "Business website", description: "A complete multi-page website for growing teams.", price: 10000 },
  { name: "5 social media designs", description: "A coordinated set of five branded posts.", price: 2000 },
  { name: "5 short videos", description: "Five edited vertical videos, ready to publish.", price: 3000 },
];

function PageMeta({ title, description }: { title: string; description?: string }) {
  return (
    <Helmet>
      <title>{title} — Digital Studio</title>
      <meta name="description" content={description ?? "Creative digital services for ambitious businesses in Sri Lanka."} />
    </Helmet>
  );
}

function Header({ settings }: { settings: SiteSettings }) {
  const [open, setOpen] = useState(false);
  const { user, role, logout } = useAuth();
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link className="brand" to="/" aria-label="Digital Studio home">
          {settings.logoUrl ? <img src={settings.logoUrl} alt="" /> : <span className="brand-mark"><Sparkles size={17} /></span>}
          <span>{settings.businessName || "Digital Studio"}<small>CREATIVE DIGITAL PARTNER</small></span>
        </Link>
        <button className="icon-button mobile-menu" onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"}>
          {open ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav className={`main-nav ${open ? "is-open" : ""}`}>
          <NavLink to="/services">Services</NavLink>
          <NavLink to="/pricing">Pricing</NavLink>
          <NavLink to="/portfolio">Portfolio</NavLink>
          <NavLink to="/about">About</NavLink>
          <NavLink to="/contact">Contact</NavLink>
          {user ? (
            <div className="nav-account">
              {(role === "OWNER" || role === "ADMIN") && <Link className="nav-dashboard" to="/admin">Dashboard</Link>}
              <button className="nav-login" onClick={() => void logout()}>Sign out</button>
            </div>
          ) : <Link className="nav-login" to="/login">Sign in</Link>}
          <Link className="button button-primary nav-cta" to="/contact">Let’s talk <ArrowUpRight size={15} /></Link>
        </nav>
      </div>
    </header>
  );
}

function Footer({ settings }: { settings: SiteSettings }) {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <Link className="brand footer-brand" to="/"><span className="brand-mark"><Sparkles size={17} /></span><span>{settings.businessName}<small>CREATIVE DIGITAL PARTNER</small></span></Link>
          <p>Creative work for businesses ready to grow.</p>
        </div>
        <div><h4>Explore</h4><Link to="/services">Services</Link><Link to="/pricing">Pricing</Link><Link to="/portfolio">Portfolio</Link></div>
        <div><h4>Say hello</h4><a href={`mailto:${settings.email}`}>{settings.email}</a>{settings.whatsapp && <a href={`https://wa.me/${settings.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">WhatsApp us</a>}</div>
        <div className="footer-social">
          <h4>Follow along</h4>
          <div className="social-links">{settings.instagram && <a aria-label="Instagram" href={settings.instagram} target="_blank" rel="noreferrer"><Instagram size={17} /></a>}{settings.facebook && <a aria-label="Facebook" href={settings.facebook} target="_blank" rel="noreferrer"><Facebook size={17} /></a>}</div>
        </div>
      </div>
      <div className="container footer-bottom"><span>© {new Date().getFullYear()} {settings.businessName}. All rights reserved.</span><span>{settings.footer}</span><Link to="/login">Client account</Link></div>
    </footer>
  );
}

function SectionHeading({ eyebrow, title, text, centered = false }: { eyebrow: string; title: ReactNode; text?: string; centered?: boolean }) {
  return <div className={`section-heading ${centered ? "centered" : ""}`}><span className="eyebrow"><span />{eyebrow}</span><h2>{title}</h2>{text && <p>{text}</p>}</div>;
}

function HeroArtwork() {
  return (
    <div className="hero-art" aria-hidden="true">
      <div className="art-glow" />
      <div className="art-window">
        <div className="window-bar"><span /><span /><span /><i>digitalstudio.lk</i><ArrowUpRight size={14} /></div>
        <div className="window-canvas">
          <div className="canvas-copy"><span>MADE TO</span><strong>MOVE<br />YOU.</strong><i>Ideas into impact.</i><b>Explore our work <ArrowRight size={12} /></b></div>
          <div className="canvas-image"><div className="image-orb" /><div className="image-grid" /></div>
          <div className="canvas-foot"><span>01 — CREATIVE STUDIO</span><span>COLOMBO, SRI LANKA</span></div>
        </div>
      </div>
      <div className="floating-card floating-card-top"><span className="float-icon"><Figma size={17} /></span><span>Thoughtful design<small>Built around your brand</small></span><BadgeCheck size={17} className="float-check" /></div>
      <div className="floating-card floating-card-bottom"><span className="rating-star"><Star size={15} fill="currentColor" /></span><span>Made for growth<small>Good work, real results</small></span><span className="mini-bars"><i /><i /><i /><i /><i /></span></div>
      <div className="hero-sticker"><span>LOCAL<br />HEART.</span><span>BIG<br />IDEAS.</span></div>
    </div>
  );
}

function HomePage({ settings }: { settings: SiteSettings }) {
  const { items: liveServices, loading: servicesLoading, error: servicesError } = useContent("services");
  const { items: projects, error: projectsError } = useContent("portfolio");
  const { items: livePrices, error: pricesError } = useContent("pricing");
  const displayedServices = liveServices.length
    ? liveServices.slice(0, 4)
    : isFirebaseConfigured ? [] : services.slice(0, 4);
  const displayedPrices = livePrices.length
    ? livePrices.slice(0, 2)
    : isFirebaseConfigured ? [] : fallbackPrices.slice(0, 2);

  return (
    <>
      <PageMeta title="Creative digital services" description="Grow your business with thoughtful websites, design and video from Digital Studio in Sri Lanka." />
      <main>
        <section className="hero-section">
          <div className="container hero-layout">
            <div className="hero-copy">
              <span className="eyebrow"><span /> DIGITAL STUDIO · SRI LANKA</span>
              <h1>Grow Your Business<br />With Digital <span>Creativity.</span></h1>
              <p>{settings.description || "We turn your next big idea into a website, visual identity or video people remember — and your business can grow with."}</p>
              <div className="hero-actions"><Link className="button button-primary button-large" to="/contact">Get started <ArrowUpRight size={17} /></Link><Link className="text-link" to="/portfolio"><span className="play-circle"><Play size={11} fill="currentColor" /></span> See what we create</Link></div>
              <div className="hero-proof"><div className="proof-avatars"><span>D</span><span>S</span><span>+</span></div><p>Thoughtful work.<br /><b>Made for your next chapter.</b></p></div>
            </div>
            <HeroArtwork />
          </div>
          <div className="container hero-caption"><span><ArrowDown size={14} /> SCROLL TO EXPLORE</span><span>DESIGN · DEVELOPMENT · VIDEO</span></div>
        </section>
        <section className="intro-section section-pad">
          <div className="container intro-layout">
            <SectionHeading eyebrow="A LITTLE ABOUT US" title={<>Good ideas deserve<br /><span className="serif-accent">to go places.</span></>} />
            <div className="intro-copy"><p>Digital Studio is an independent creative partner for growing businesses. We bring strategy, design and digital craft together to help you show up with confidence.</p><Link className="text-link" to="/about">Get to know us <ArrowRight size={15} /></Link></div>
          </div>
        </section>
        <section className="services-section section-pad">
          <div className="container">
            <div className="section-topline"><SectionHeading eyebrow="WHAT WE DO" title="Digital, done thoughtfully." text="Everything you need to bring your brand to life and keep it moving." /><Link className="text-link desktop-link" to="/services">Explore all services <ArrowRight size={15} /></Link></div>
            {servicesError && <ErrorMessage message={servicesError} />}
            {servicesLoading ? <p className="loading-inline">Loading services…</p> : displayedServices.length ? <div className="service-grid">
              {displayedServices.map((service, index) => {
                const title = "title" in service ? service.title : service.name;
                const description = service.description;
                const Icon = services.find((item) => item.title.toLowerCase() === title.toLowerCase())?.icon ?? [Code2, Palette, Instagram, Clapperboard][index % 4];
                return <Link className="service-card" to="/services" key={title}><span className="service-number">0{index + 1}</span><span className="service-icon"><Icon size={20} /></span><h3>{title}</h3><p>{description}</p><span className="card-arrow"><ArrowUpRight size={17} /></span></Link>;
              })}
            </div> : <p className="loading-inline">Our services are being updated. Get in touch to discuss your project.</p>}
            <Link className="text-link mobile-link" to="/services">Explore all services <ArrowRight size={15} /></Link>
          </div>
        </section>
        <section className="work-section section-pad">
          <div className="container">
            <div className="section-topline"><SectionHeading eyebrow="SELECTED WORK" title="Ideas, made tangible." text="A peek at the kinds of creative work we love to make." /><Link className="text-link desktop-link" to="/portfolio">View the portfolio <ArrowRight size={15} /></Link></div>
            {projectsError && <ErrorMessage message={projectsError} />}
            {projects.length ? <div className="project-preview-grid">{projects.slice(0, 2).map((project) => <ProjectCard key={project.id} project={project} />)}</div> : isFirebaseConfigured ? <p className="loading-inline">New work will appear here as the portfolio grows.</p> : <div className="work-placeholder"><div className="placeholder-art"><div className="placeholder-shape shape-a" /><div className="placeholder-shape shape-b" /><span>YOUR NEXT<br />BIG THING</span><small>STUDIO / 001</small></div><div><span className="eyebrow"><span /> SAMPLE PROJECT</span><h3>Good work starts with a good idea.</h3><p>Our portfolio is growing. Explore clearly labeled sample concepts once the studio adds its first projects.</p><Link className="text-link" to="/portfolio">View sample work <ArrowRight size={15} /></Link></div></div>}
            <Link className="text-link mobile-link" to="/portfolio">View the portfolio <ArrowRight size={15} /></Link>
          </div>
        </section>
        <section className="pricing-teaser section-pad"><div className="container pricing-teaser-inner"><div><span className="eyebrow"><span /> CLEAR, HONEST PRICING</span><h2>Start with a small step.<br /><span className="serif-accent">Grow from there.</span></h2><p>Packages designed to make great digital work more accessible.</p><Link className="button button-primary" to="/pricing">Explore pricing <ArrowRight size={16} /></Link></div><div className="price-teaser-cards">{pricesError && <ErrorMessage message={pricesError} />}{displayedPrices.length ? displayedPrices.map((item) => <div className="price-teaser-card" key={item.name}><span>{item.name}</span><strong>Rs. {(item.price ?? 0).toLocaleString("en-LK")}</strong><ArrowUpRight size={16} /></div>) : <p className="loading-inline">Pricing packages are being prepared.</p>}</div></div></section>
        <section className="testimonials-section section-pad"><div className="container testimonial-empty"><div className="quote-mark">“</div><SectionHeading centered eyebrow="KIND WORDS" title="We let the work speak first." text="We don’t publish testimonials without real, verified customer feedback. Check back as our clients share their stories." /></div></section>
        <ContactCta />
      </main>
    </>
  );
}

function ProjectCard({ project }: { project: ContentItem }) {
  return <article className="project-card"><div className="project-image">{project.imageUrl || project.thumbnailUrl ? <img src={project.imageUrl || project.thumbnailUrl} alt="" /> : <div className="project-image-fallback"><Sparkles size={36} /><span>{project.category || "CREATIVE PROJECT"}</span></div>}{project.sample && <span className="sample-pill">Sample work</span>}{project.demoUrl ? <a className="project-open" href={project.demoUrl} target="_blank" rel="noreferrer" aria-label={`Open ${project.name} demo`}><ArrowUpRight size={17} /></a> : <span className="project-open"><ArrowUpRight size={17} /></span>}</div><div className="project-meta"><div><span>{project.category || "Digital"}</span><h3>{project.name}</h3></div><p>{project.description}</p></div></article>;
}

function ContactCta() {
  return <section className="contact-cta"><div className="container contact-cta-inner"><div><span className="eyebrow"><span /> HAVE SOMETHING IN MIND?</span><h2>Your next chapter<br />starts <span>here.</span></h2></div><Link className="button button-light button-large" to="/contact">Tell us about it <ArrowUpRight size={17} /></Link><div className="cta-doodle" aria-hidden="true"><Dribbble size={102} strokeWidth={0.65} /></div></div></section>;
}

function ServicesPage() {
  const { items, loading, error } = useContent("services");
  return <><PageMeta title="Services" /><PageIntro eyebrow="OUR SERVICES" title={<>Everything your brand<br />needs to <span>move forward.</span></>} text="A little strategy, a lot of creativity, and digital work that makes a difference." />
    <section className="page-section"><div className="container"><div className="service-grid service-grid-large">{loading ? <p className="loading-inline">Loading services…</p> : error ? <ErrorMessage message={error} /> : items.length ? items.map((item, index) => <article className="service-card" key={item.id}><span className="service-number">0{index + 1}</span><span className="service-icon">{iconForService(item.name)}</span><h3>{item.name}</h3><p>{item.description}</p>{item.imageUrl && <img className="service-card-image" src={item.imageUrl} alt="" />}</article>) : isFirebaseConfigured ? <EmptyState title="Our services are being updated" text="Please get in touch to discuss what you need." /> : services.map((item, index) => {const Icon = item.icon; return <article className="service-card" key={item.title}><span className="service-number">0{index + 1}</span><span className="service-icon"><Icon size={20} /></span><h3>{item.title}</h3><p>{item.description}</p></article>;})}</div><div className="page-cta-row"><p>Not sure what fits? Tell us what you’re working on.</p><Link className="button button-primary" to="/contact">Let’s talk <ArrowRight size={16} /></Link></div></div></section><ContactCta /></>;
}

function iconForService(name: string) {
  const match = services.find((service) => service.title.toLowerCase() === name.toLowerCase());
  const Icon = match?.icon ?? Sparkles;
  return <Icon size={20} />;
}

function PricingPage() {
  const { items, loading, error } = useContent("pricing");
  const packages = isFirebaseConfigured ? items : fallbackPrices as ContentItem[];
  return <><PageMeta title="Pricing" /><PageIntro eyebrow="SIMPLE PRICING" title={<>Good work. Clear prices.<br /><span>No surprises.</span></>} text="A few helpful starting points. Every project is a little different, so let’s find what works for you." /><section className="page-section pricing-page"><div className="container"><div className="pricing-grid">{loading ? <p className="loading-inline">Loading packages…</p> : error ? <ErrorMessage message={error} /> : packages.length ? packages.map((item) => <article className={`pricing-card ${item.featured ? "is-featured" : ""}`} key={item.id || item.name}>{item.featured && <span className="featured-label"><Sparkles size={13} /> MOST POPULAR</span>}<span className="pricing-kind">{item.name}</span><p>{item.description}</p><div className="price-amount"><small>{item.currency || "LKR"}</small><strong>Rs. {(item.price ?? 0).toLocaleString("en-LK")}</strong></div><ul><li><BadgeCheck size={16} /> Personal project consultation</li><li><BadgeCheck size={16} /> Designed around your goals</li><li><BadgeCheck size={16} /> Clear communication</li></ul><Link className={`button ${item.featured ? "button-primary" : "button-outline"} button-full`} to="/contact">Get started <ArrowRight size={16} /></Link></article>) : <EmptyState title="Pricing is being updated" text="Please get in touch for a custom quote." />}</div>{!isFirebaseConfigured && <p className="pricing-note">Starting prices shown in Sri Lankan Rupees. Final scope and pricing will be confirmed together before work begins.</p>}</div></section><ContactCta /></>;
}

function PortfolioPage() {
  const { items, loading, error } = useContent("portfolio");
  const [filter, setFilter] = useState("All work");
  const categories = ["All work", ...new Set(items.map((item) => item.category).filter(Boolean) as string[])];
  const filtered = filter === "All work" ? items : items.filter((item) => item.category === filter);
  return <><PageMeta title="Portfolio" /><PageIntro eyebrow="OUR PORTFOLIO" title={<>Small details.<br /><span>Big impressions.</span></>} text="A collection of creative ideas, thoughtful design, and digital experiences." /><section className="page-section portfolio-page"><div className="container">{items.length > 0 && <div className="portfolio-filters">{categories.map((category) => <button key={category} className={filter === category ? "filter-active" : ""} onClick={() => setFilter(category)}>{category}</button>)}</div>}{loading ? <p className="loading-inline">Loading projects…</p> : error ? <ErrorMessage message={error} /> : filtered.length ? <div className="portfolio-grid">{filtered.map((project) => <ProjectCard key={project.id} project={project} />)}</div> : <EmptyState title="A little more room for inspiration" text="The portfolio is taking shape. In the meantime, tell us about the project you have in mind." action={<Link className="button button-primary" to="/contact">Start a project <ArrowRight size={16} /></Link>} />}</div></section><ContactCta /></>;
}

function AboutPage({ settings }: { settings: SiteSettings }) {
  return <><PageMeta title="About us" /><PageIntro eyebrow="ABOUT DIGITAL STUDIO" title={<>A creative partner<br />for your <span>next chapter.</span></>} text={settings.description || "Independent by nature. Curious by design. Here to help your business stand out and move forward."} /><section className="page-section about-page"><div className="container about-grid"><div className="about-art"><div className="about-art-orbit" /><div className="about-art-label">GOOD IDEAS<br />GROW HERE.</div><span>DESIGN WITH PURPOSE · BUILT TO CONNECT</span></div><div className="about-copy"><span className="eyebrow"><span /> WHY DIGITAL STUDIO</span><h2>We believe good digital work should feel <span className="serif-accent">like you.</span></h2><p>{settings.description || "Digital Studio is a digital services company based in Sri Lanka. We work with businesses and individuals to create useful websites, memorable visuals, and engaging video content."}</p><p>Our approach is collaborative and clear: understand your goals, make work with intention, and give your brand the care it deserves.</p><div className="about-values"><div><b>01</b><span>Thoughtful by design</span></div><div><b>02</b><span>Clear from day one</span></div><div><b>03</b><span>Made to move you forward</span></div></div></div></div></section><ContactCta /></>;
}

function PageIntro({ eyebrow, title, text }: { eyebrow: string; title: ReactNode; text: string }) {
  return <section className="page-intro"><div className="container page-intro-inner"><span className="eyebrow"><span /> {eyebrow}</span><h1>{title}</h1><p>{text}</p><div className="intro-decoration" aria-hidden="true"><Sparkles size={38} /></div></div></section>;
}

function ContactPage({ settings }: { settings: SiteSettings }) {
  const { user } = useAuth();
  const { items } = useContent("services");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: user?.displayName ?? "", email: user?.email ?? "", whatsapp: "", service: "", description: "", website: "" });
  const whatsappUrl = settings.whatsapp ? `https://wa.me/${settings.whatsapp.replace(/\D/g, "")}` : "";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (!functions || !db) throw new Error("The contact form is not available until Firebase is configured.");
      const submitEnquiry = httpsCallable(functions, "submitEnquiry");
      await submitEnquiry(form);
      setSent(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your enquiry could not be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <><PageMeta title="Contact" /><PageIntro eyebrow="LET’S MAKE SOMETHING GOOD" title={<>Tell us what you’re<br /><span>thinking about.</span></>} text="A quick hello is the first step. Share a little about your project and we’ll get back to you." /><section className="page-section contact-page"><div className="container contact-layout"><div className="contact-details"><span className="eyebrow"><span /> GET IN TOUCH</span><h2>We’d love to hear<br />what’s on your mind.</h2><p>No big pitch. No pressure. Just a real conversation about what you need.</p><a className="contact-detail" href={`mailto:${settings.email}`}><span>@</span><div><small>DROP US AN EMAIL</small><b>{settings.email}</b></div><ArrowUpRight size={17} /></a>{whatsappUrl && <a className="contact-detail" href={whatsappUrl} target="_blank" rel="noreferrer"><span>↗</span><div><small>CHAT ON WHATSAPP</small><b>{settings.whatsapp}</b></div><ArrowUpRight size={17} /></a>}<div className="contact-note"><Sparkles size={16} /><span>Based in Sri Lanka. Working with good people everywhere.</span></div></div><div className="contact-form-card"><h3>Start a conversation</h3><p>Tell us the basics and we’ll take it from there.</p>{sent ? <div className="submitted-state"><span><BadgeCheck size={25} /></span><h3>Thanks for reaching out.</h3><p>Your enquiry is safely with us. We’ll be in touch soon.</p><button className="text-link" onClick={() => setSent(false)}>Send another message <ArrowRight size={14} /></button></div> : <form className="contact-form" onSubmit={submit}><div className="field-row"><label>Your name<input required minLength={2} maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label>Email address<input required type="email" maxLength={254} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label></div><div className="field-row"><label>WhatsApp number<input required type="tel" minLength={7} maxLength={30} value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} /></label><label>What do you need?<select required value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })}><option value="">Choose a service</option>{(items.length ? items.map((item) => item.name) : services.map((item) => item.title)).map((name) => <option key={name}>{name}</option>)}<option>Something else</option></select></label></div><label>Tell us about your project<textarea required minLength={10} maxLength={3000} rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="A little context helps us give you a thoughtful reply…" /></label><label className="honeypot" aria-hidden="true">Leave this blank<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></label>{error && <p role="alert" className="form-error">{error}</p>}<button disabled={busy || !isFirebaseConfigured} className="button button-primary button-full">{busy ? "Sending securely…" : "Send your enquiry"} <ArrowUpRight size={16} /></button>{!isFirebaseConfigured && <p className="form-caption">The enquiry form will be available when Firebase is configured.</p>}<p className="form-caption">Your details are only used to respond to your enquiry.</p></form>}</div></div></section></>;
}

function AccountPage({ mode }: { mode: "login" | "register" | "reset" }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  if (user && mode !== "reset") return <Navigate to={location.state?.from?.pathname ?? "/"} replace />;
  const isRegister = mode === "register";
  return <><PageMeta title={isRegister ? "Create your account" : mode === "reset" ? "Reset password" : "Sign in"} /><section className="auth-page"><div className="auth-card"><div className="auth-icon"><Sparkles size={20} /></div><span className="eyebrow"><span /> YOUR DIGITAL STUDIO ACCOUNT</span><h1>{isRegister ? "Create an account" : mode === "reset" ? "Reset your password" : "Welcome back"}</h1><p>{isRegister ? "Save your details and keep in touch about your next project." : mode === "reset" ? "We’ll send a secure reset link to your email." : "Sign in to your Digital Studio account."}</p><AuthForm mode={mode} onSuccess={() => { if (mode === "login" || mode === "register") navigate("/"); }} />{mode === "login" ? <div className="auth-links"><Link to="/reset-password">Forgot password?</Link><span>New here? <Link to="/register">Create an account</Link></span></div> : mode === "register" ? <div className="auth-links"><span>Already have an account? <Link to="/login">Sign in</Link></span></div> : <div className="auth-links"><Link to="/login">Back to sign in</Link></div>}</div><div className="auth-side"><div className="auth-side-art"><div className="auth-side-orb" /><Sparkles size={28} /><p>Good ideas<br />grow <span>here.</span></p><small>CREATIVE DIGITAL PARTNER · SRI LANKA</small></div></div></section></>;
}

function ProtectedAdmin() {
  const { user, role, accountStatus, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingPage />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (accountStatus !== "ACTIVE") return <AccessDenied reason="This account is currently disabled. Please contact the business owner." />;
  if (role !== "OWNER" && role !== "ADMIN") return <AccessDenied reason="This area is for approved administrators only." />;
  return <AdminDashboard />;
}

function AccessDenied({ reason }: { reason: string }) {
  return <div className="access-page"><div className="empty-icon"><BadgeCheck size={25} /></div><span className="eyebrow"><span /> ACCESS RESTRICTED</span><h1>You can’t access this page.</h1><p>{reason}</p><Link className="button button-primary" to="/">Back to the website</Link></div>;
}

function LoadingPage() {
  return <div className="loading-page"><span className="spinner" /><p>Loading your account…</p></div>;
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return <div className="empty-state"><div className="empty-icon"><Sparkles size={22} /></div><h3>{title}</h3><p>{text}</p>{action}</div>;
}

function ErrorMessage({ message }: { message: string }) {
  return <div className="inline-error" role="alert"><strong>Couldn’t load this content</strong><span>{message}</span></div>;
}

function PublicShell() {
  const { settings, error: settingsError } = usePublicSettings(defaultSettings);

  return <>{settingsError && <div className="public-error-banner" role="status">Some website settings could not be loaded: {settingsError}</div>}<Header settings={settings} /><Routes>
    <Route path="/" element={<HomePage settings={settings} />} />
    <Route path="/services" element={<ServicesPage />} />
    <Route path="/pricing" element={<PricingPage />} />
    <Route path="/portfolio" element={<PortfolioPage />} />
    <Route path="/about" element={<AboutPage settings={settings} />} />
    <Route path="/contact" element={<ContactPage settings={settings} />} />
    <Route path="/login" element={<AccountPage mode="login" />} />
    <Route path="/register" element={<AccountPage mode="register" />} />
    <Route path="/reset-password" element={<AccountPage mode="reset" />} />
    <Route path="*" element={<NotFound />} />
  </Routes><Footer settings={settings} /></>;
}

function NotFound() {
  return <section className="not-found"><span className="eyebrow"><span /> 404 · PAGE NOT FOUND</span><h1>This page took<br /><span>a little detour.</span></h1><Link className="button button-primary" to="/">Go home <ArrowRight size={15} /></Link></section>;
}

export default function App() {
  return <Routes><Route path="/admin/*" element={<ProtectedAdmin />} /><Route path="/*" element={<PublicShell />} /></Routes>;
}
