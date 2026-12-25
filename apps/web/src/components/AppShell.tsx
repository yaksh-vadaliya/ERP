import { Card } from './Card.js';
import React, { useEffect, useRef, useState } from 'react';
import { AssistantWidget } from './AssistantWidget.js';
import ClickSpark from './reactbits/ClickSpark.js';
import GradientText from './reactbits/GradientText.js';
import { CannotOpen, LoadingScreen } from './LoadingScreen.js';
import { ThemeToggle } from './ThemeToggle.js';
import { PERMISSIONS, roleLabel, type AuthenticatedUser, type PermissionKey } from '@erp/shared';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { GstContext } from '../lib/gst.js';
import { cacheUser, enterApp, readCachedUser } from '../lib/session.js';

interface NavItem {
  href: string;
  label: string;
  permission: PermissionKey;
  iconPath: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', permission: PERMISSIONS.DASHBOARD_VIEW, iconPath: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0h6' },
  { href: '/customers', label: 'Customers', permission: PERMISSIONS.CUSTOMERS_VIEW, iconPath: 'M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87m6-4.13a4 4 0 11-8 0 4 4 0 018 0zm6 3a3 3 0 10-6 0' },
  { href: '/suppliers', label: 'Suppliers', permission: PERMISSIONS.SUPPLIERS_VIEW, iconPath: 'M3 7h18M5 7l1 12a2 2 0 002 2h8a2 2 0 002-2l1-12M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3' },
  { href: '/products', label: 'Products', permission: PERMISSIONS.PRODUCTS_VIEW, iconPath: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4' },
  { href: '/inventory', label: 'Inventory', permission: PERMISSIONS.PRODUCTS_VIEW, iconPath: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
  { href: '/purchases', label: 'Purchases', permission: PERMISSIONS.PURCHASES_VIEW, iconPath: 'M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z' },
  { href: '/sales', label: 'Sales & Invoices', permission: PERMISSIONS.SALES_VIEW, iconPath: 'M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z' },
  { href: '/payments', label: 'Payments', permission: PERMISSIONS.PAYMENTS_VIEW, iconPath: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z' },
  { href: '/expenses', label: 'Expenses', permission: PERMISSIONS.EXPENSES_VIEW, iconPath: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1' },
  { href: '/reports', label: 'Reports', permission: PERMISSIONS.REPORTS_VIEW, iconPath: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
  { href: '/settings', label: 'Settings', permission: PERMISSIONS.SETTINGS_MANAGE, iconPath: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z' },
  { href: '/users', label: 'Users & Roles', permission: PERMISSIONS.USERS_MANAGE, iconPath: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197' },
  { href: '/audit-logs', label: 'Audit Logs', permission: PERMISSIONS.AUDIT_VIEW, iconPath: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
];

interface AppShellProps {
  pageTitle: string;
  activePath: string;
  requiredPermission?: PermissionKey;
  children: (user: AuthenticatedUser) => React.ReactNode;
}

export function AppShell({ pageTitle, activePath, requiredPermission, children }: AppShellProps) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const [drawerExpanded, setDrawerExpanded] = useState(false);

  const drawerRef = useRef<HTMLDialogElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    const cached = readCachedUser();
    if (cached?.business) {
      setUser(cached);
      setLoading(false);
    }
    apiFetch<AuthenticatedUser>('/auth/me')
      .then((res) => {
        if (!active) return;
        if (!res.data.business) return enterApp(res.data);
        cacheUser(res.data);
        setUser(res.data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 401) {
          cacheUser(null);
          window.location.replace('/login');
          return;
        }
        // With a remembered user the screen is already open, and shows its own errors.
        setProblem(err instanceof ApiClientError ? err.message : 'Check your internet connection, then try again.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const drawer = drawerRef.current;
    const scroller = scrollerRef.current;
    const sheet = sheetRef.current;
    if (!drawer || !scroller || !sheet) return;

    const visibleThreshold = 1 / Math.max(window.innerWidth, 320);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry) return;
        if (entry.intersectionRatio < visibleThreshold && drawer.open) {
          drawer.close();
          setDrawerExpanded(false);
        }
        if (entry.intersectionRatio >= 0.99) {
          setDrawerExpanded(true);
        }
      },
      { root: drawer, threshold: [visibleThreshold, 1] }
    );
    observer.observe(sheet);

    let onScroll: (() => void) | null = null;
    if (!CSS.supports('animation-timeline: scroll()')) {
      onScroll = () => {
        const width = sheet.offsetWidth || 1;
        const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / width));
        drawer.style.setProperty('--drawer-backdrop', String(ratio));
      };
      scroller.addEventListener('scroll', onScroll, { passive: true });
    }

    const onCancel = (event: Event) => {
      if (event.cancelable) {
        event.preventDefault();
        closeDrawer();
      }
    };
    drawer.addEventListener('cancel', onCancel);

    return () => {
      observer.disconnect();
      if (onScroll) scroller.removeEventListener('scroll', onScroll);
      drawer.removeEventListener('cancel', onCancel);
    };
  }, [loading]);

  const openDrawer = async () => {
    const drawer = drawerRef.current;
    const scroller = scrollerRef.current;
    if (!drawer || !scroller) return;
    drawer.showModal();
    if (!CSS.supports('scroll-initial-target', 'nearest')) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
    scroller.scrollTo({ left: 0, behavior: 'auto' });
  };

  const closeDrawer = () => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
  };

  const handleLogout = async () => {
    try {
      cacheUser(null);
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      window.location.replace('/login');
    }
  };

  if (!user) return problem ? <CannotOpen message={problem} /> : <LoadingScreen />;

  const permittedNavItems = NAV_ITEMS.filter((item) => user.permissions.includes(item.permission));
  const isAuthorized = !requiredPermission || user.permissions.includes(requiredPermission);

  return (
    <div className="relative isolate min-h-screen flex bg-canvas text-ink">
      <a href="#main-content" className="visually-hidden skip-link">
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col sidebar bg-strong text-on-strong shrink-0 shadow-lg">
        <div className="h-16 flex items-center gap-2.5 px-5 border-b border-primary/60">
          <img src="/logo.svg" alt="" className="h-8 w-8" />
          <a href="/dashboard" className="text-base font-semibold tracking-tight text-on-strong">
            <GradientText colors={['#f1f8f2', '#f2b33d', '#a7dcc3']} animationSpeed={6}>Khatavo</GradientText>
          </a>
        </div>
        <nav aria-label="Primary" className="flex-1 px-3 py-4 overflow-y-auto">
          <ul className="space-y-1">
            {permittedNavItems.map((item) => {
              const isCurrent = activePath === item.href;
              return (
                <li key={item.href}>
                  <a
                    href={item.href}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      isCurrent
                        ? 'bg-primary text-on-strong shadow-xs ring-1 ring-accent/50'
                        : 'text-on-strong-muted/85 hover:bg-strong-hover hover:text-on-strong'
                    }`}
                  >
                    <svg
                      aria-hidden="true"
                      className={`w-4 h-4 shrink-0 ${isCurrent ? 'text-accent' : 'text-on-strong-muted/70 group-hover:text-accent'}`}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d={item.iconPath} />
                    </svg>
                    <span>{item.label}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="p-4 m-3 rounded-xl bg-strong-deep border border-primary/50 text-xs">
          <p className="mb-2 truncate border-b border-primary/50 pb-2 text-sm font-semibold text-accent">{user.business?.name}</p>
          <p className="font-semibold text-on-strong truncate">{user.fullName}</p>
          <p className="truncate text-on-strong-muted/80 mt-0.5">{user.email}</p>
          <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full bg-accent text-on-accent font-semibold">
            {roleLabel(user.roleName)}
          </span>
        </div>
      </aside>

      {/* Mobile Navigation Drawer (<dialog>) */}
      <dialog
        ref={drawerRef}
        id="mobile-nav-drawer"
        className="Drawer lg:hidden"
        aria-label="Mobile navigation"
        onClick={(e) => {
          if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
            closeDrawer();
          }
        }}
      >
        <div ref={scrollerRef} className="Drawer-scroller">
          <nav ref={sheetRef} className="Drawer-sheet p-4" aria-label="Mobile">
            <div className="flex items-center justify-between pb-4 border-b border-primary/60">
              <div className="flex items-center gap-2">
                <img src="/logo.svg" alt="" className="h-7 w-7" />
                <span className="font-semibold text-on-strong">Khatavo</span>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                autoFocus
                aria-label="Close navigation menu"
                className="min-w-10 min-h-10 inline-flex items-center justify-center rounded-lg text-on-strong-muted hover:bg-primary hover:text-on-strong"
              >
                <svg aria-hidden="true" className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <ul className="mt-4 space-y-1">
              {permittedNavItems.map((item) => {
                const isCurrent = activePath === item.href;
                return (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={`flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium ${
                        isCurrent ? 'bg-primary text-on-strong ring-1 ring-accent/50' : 'text-on-strong-muted hover:bg-strong-hover'
                      }`}
                    >
                      <svg aria-hidden="true" className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                        <path strokeLinecap="round" strokeLinejoin="round" d={item.iconPath} />
                      </svg>
                      <span>{item.label}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </dialog>

      {/* Main Content Area */}
      <div className="notebook flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-surface/90 backdrop-blur border-b border-line px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open navigation menu"
              aria-expanded={drawerExpanded}
              aria-controls="mobile-nav-drawer"
              className="lg:hidden min-w-11 min-h-11 inline-flex items-center justify-center rounded-xl border border-line bg-canvas text-ink hover:bg-soft-strong"
            >
              <svg aria-hidden="true" className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h1 id="main-heading" tabIndex={-1} className="book-title text-xl sm:text-2xl text-ink truncate lg:pl-5">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col items-end text-xs">
              <span className="font-semibold text-ink">{user.fullName}</span>
              <span className="text-muted font-medium">{roleLabel(user.roleName)}</span>
            </div>
            <ThemeToggle />
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-10 px-3.5 py-2 rounded-xl border border-line bg-canvas text-sm font-semibold text-ink hover:bg-soft-strong transition-colors"
            >
              Sign out
            </button>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:pl-11 max-w-7xl w-full mx-auto">
          <ClickSpark sparkColor={['#0e6b4f', '#f2b33d']} sparkSize={9} sparkRadius={18}>
          {isAuthorized ? (
            <GstContext.Provider value={user.business?.gstRegistered ?? true}>{children(user)}</GstContext.Provider>
          ) : (
            <Card className="rounded-2xl p-8 max-w-lg mx-auto text-center">
              <h2 className="text-lg font-bold text-ink">Access Restricted</h2>
              <p className="mt-2 text-sm text-muted">
                Your current role ({roleLabel(user.roleName)}) does not have permission to view this section.
              </p>
              <a
                href="/dashboard"
                className="mt-5 inline-flex items-center justify-center min-h-11 px-5 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors"
              >
                Return to Dashboard
              </a>
            </Card>
          )}
          </ClickSpark>
        </main>
      </div>

      <AssistantWidget />
    </div>
  );
}
