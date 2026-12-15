import { useEffect, useMemo, useState } from "react";
import { memberCodes, searchList } from "@/lib/search";
import { useNews } from "@/lib/news-store";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  Calendar,
  TreePine,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  Sun,
  Users,
  Wallet,
} from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarInset, SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth, usePermissions } from "@/lib/permissions";
import { Link } from "@tanstack/react-router";
import { LogIn, LogOut, Mail, MapPin, Phone, ShieldCheck, User } from "lucide-react";
import {
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMembers } from "@/lib/members-data";
import { useEvents } from "@/lib/events-store";
import { useTransactions } from "@/lib/treasury-store";
import { buildNotifications } from "@/lib/notifications";
import { BackToHomeButton } from "@/components/enterprise/back-to-home-button";

// ---------- Theme toggle (persisted) ----------
function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    const saved = (typeof window !== "undefined" && localStorage.getItem("theme")) as
      "light" | "dark" | null;
    const initial: "light" | "dark" =
      saved ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
  }, []);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* noop */
    }
  };
  return { theme, toggle };
}

// ---------- Global Command Palette (⌘K) ----------
function GlobalSearch({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const pages = [
    { label: "ໜ້າຫຼັກ", to: "/dashboard", icon: LayoutDashboard },
    { label: "ສະມາຊິກ", to: "/members", icon: Users },
    { label: "ກິດຈະກຳ", to: "/activities", icon: Calendar },
    { label: "ການເງິນ", to: "/finance", icon: Wallet },
    { label: "ຄະນະນຳ", to: "/leadership", icon: Users },
    { label: "ຜູ້ອາວຸໂສ", to: "/elders", icon: Users },
    { label: "ຂ່າວສານ", to: "/news", icon: Bell },
    { label: "ຜູ້ເຂົ້າຮ່ວມກອງທຶນ", to: "/fund-contributors", icon: Wallet },
    { label: "ຕິດຕາມການບໍລິຈາກ", to: "/donation-tracking", icon: Wallet },
  ];
  const members = useMembers();
  const events = useEvents();
  const news = useNews();
  const searching = q.trim().length > 0;
  const nameById = useMemo(() => new Map(members.map((m) => [m.id, m.name])), [members]);
  const shownPages = searching ? searchList(pages, q, (p) => [p.label, p.to]) : pages;
  const matched = searching
    ? searchList(members, q, (m) => [
        m.name,
        m.nickname,
        m.role,
        m.village,
        `phaj ${m.gen}`,
        ...memberCodes(m.id),
      ]).slice(0, 8)
    : [];
  const matchedEvents = searching
    ? searchList(events, q, (e) => [e.title, e.location, e.category, e.date]).slice(0, 5)
    : [];
  const matchedNews = searching
    ? searchList(news, q, (n) => [n.title, n.author, n.category, ...(n.tags || [])]).slice(0, 5)
    : [];

  const go = (to: string, search?: Record<string, unknown>) => {
    onOpenChange(false);
    setQ("");
    navigate({ to, search } as never);
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} shouldFilter={false}>
      <CommandInput placeholder="ຄົ້ນຫາສະມາຊິກ, ກິດຈະກຳ, ຂ່າວ, ໜ້າ..." value={q} onValueChange={setQ} />
      <CommandList>
        {searching &&
          shownPages.length + matched.length + matchedEvents.length + matchedNews.length === 0 && (
            <div className="py-6 text-center text-sm text-muted-foreground">
              ບໍ່ພົບ “{q.trim()}” — ລອງພິມສັ້ນລົງ ຫຼື ບາງສ່ວນຂອງຊື່
            </div>
          )}
        {matched.length > 0 && (
          <CommandGroup heading="ສະມາຊິກ">
            {matched.map((m) => (
              <CommandItem
                key={m.id}
                value={`member-${m.id}`}
                onSelect={() => go("/members", { member: m.id })}
              >
                <Users className="mr-2 h-4 w-4 text-primary" />
                <span className="font-medium">{m.name}</span>
                <span className="ml-2 truncate text-xs text-muted-foreground">
                  Phaj {m.gen}
                  {m.parent != null && nameById.get(m.parent)
                    ? ` · ລູກ ${nameById.get(m.parent)}`
                    : ""}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {matchedEvents.length > 0 && (
          <CommandGroup heading="ກິດຈະກຳ">
            {matchedEvents.map((e) => (
              <CommandItem
                key={e.id}
                value={`event-${e.id}`}
                onSelect={() => go("/activities", { q: e.title })}
              >
                <Calendar className="mr-2 h-4 w-4 text-primary" />
                <span className="truncate font-medium">{e.title}</span>
                <span className="ml-2 shrink-0 text-xs text-muted-foreground">{e.date}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {matchedNews.length > 0 && (
          <CommandGroup heading="ຂ່າວສານ">
            {matchedNews.map((n) => (
              <CommandItem
                key={n.id}
                value={`news-${n.id}`}
                onSelect={() => go("/news", { id: n.id })}
              >
                <Bell className="mr-2 h-4 w-4 text-primary" />
                <span className="truncate font-medium">{n.title}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {shownPages.length > 0 && (
          <>
            {searching && <CommandSeparator />}
            <CommandGroup heading="ໜ້າ">
              {shownPages.map((p) => (
                <CommandItem key={p.to} value={`page-${p.to}`} onSelect={() => go(p.to)}>
                  <p.icon className="mr-2 h-4 w-4" />
                  {p.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}

// ---------- Hamburger trigger ----------
function HamburgerTrigger() {
  const { toggleSidebar } = useSidebar();
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleSidebar}
      aria-label="ເປີດເມນູ"
      className="h-9 w-9 text-muted-foreground hover:text-foreground"
    >
      <Menu className="h-5 w-5" strokeWidth={2} />
    </Button>
  );
}

// ---------- Notifications (computed from live data) ----------
function useNotifications() {
  const members = useMembers();
  const events = useEvents();
  const transactions = useTransactions();
  const { isAuthenticated } = usePermissions();
  return useMemo(
    () => buildNotifications({ members, events, transactions, canSeeFinance: isAuthenticated }),
    [members, events, transactions, isAuthenticated],
  );
}

// ---------- Header ----------
function Header({ onOpenSearch }: { onOpenSearch: () => void }) {
  const { theme, toggle } = useTheme();
  const routerPath = useRouterState({ select: (s) => s.location.pathname });
  // Static build: the shell was pre-rendered at "/", so the first render must
  // match "/" and the real page title follows right after start-up.
  const [started, setStarted] = useState(!__STATIC_SPA__);
  useEffect(() => setStarted(true), []);
  const path = started ? routerPath : "/";
  const titleMap: Record<string, string> = {
    "/dashboard": "ໜ້າຫຼັກ",
    "/members": "ສະມາຊິກ",
    "/leadership": "ຄະນະນຳ",
    "/elders": "ຜູ້ອາວຸໂສ",
    "/activities": "ກິດຈະກຳ",
    "/news": "ຂ່າວສານ",
    "/finance": "ການເງິນ",
    "/fund-contributors": "ຜູ້ເຂົ້າຮ່ວມກອງທຶນ",
    "/donation-tracking": "ຕິດຕາມການບໍລິຈາກ",
    "/admin": "ຈັດການຜູ້ໃຊ້",
  };
  const title = titleMap[path] ?? "Kwv Tij Hmoob Xyooj";
  const isHome = path === "/dashboard" || path === "/" || path === "/login";

  const notifications = useNotifications();
  const navigate = useNavigate();

  return (
    <header className="print:hidden sticky top-0 z-40 grid h-14 grid-cols-[auto_1fr_auto] items-center gap-2 border-b border-border/70 bg-background/85 px-3 backdrop-blur-md md:gap-3 md:px-6">
      {/* Hamburger / sidebar trigger */}
      <HamburgerTrigger />

      {/* Page title */}
      <div className="flex min-w-0 items-center gap-2">
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-semibold tracking-tight">{title}</h1>
        </div>
      </div>

      <div className="flex items-center gap-1 justify-self-end">
        <button
          onClick={onOpenSearch}
          className="inline-flex h-9 w-9 items-center justify-center gap-2 rounded-md border border-border bg-muted/50 px-0 text-xs text-muted-foreground transition hover:border-border hover:bg-muted hover:text-foreground md:w-auto md:min-w-[260px] md:px-3"
        >
          <Search className="h-4 w-4 md:h-3.5 md:w-3.5" />
          <span className="hidden md:inline">ຄົ້ນຫາ...</span>
          <kbd className="ml-auto hidden rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground md:inline">
            ⌘K
          </kbd>
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative h-9 w-9 text-muted-foreground hover:text-foreground"
              aria-label={`ການແຈ້ງເຕືອນ (${notifications.length})`}
            >
              <Bell className="h-[18px] w-[18px]" strokeWidth={1.85} />
              {notifications.length > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-destructive ring-2 ring-background" />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuLabel>ການແຈ້ງເຕືອນ (7 ມື້)</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {notifications.length === 0 && (
              <div className="px-2 py-4 text-center text-xs text-muted-foreground">
                ບໍ່ມີການແຈ້ງເຕືອນ
              </div>
            )}
            {notifications.map((n) => (
              <DropdownMenuItem
                key={n.key}
                className="flex-col items-start gap-0.5"
                onSelect={() =>
                  navigate({ to: n.to, search: n.search } as unknown as Parameters<
                    typeof navigate
                  >[0])
                }
              >
                <span className="text-sm font-medium">
                  {n.icon} {n.title}
                </span>
                <span className="text-xs text-muted-foreground">{n.detail}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-muted-foreground hover:text-foreground"
          onClick={toggle}
          aria-label="theme"
        >
          {theme === "dark" ? (
            <Sun className="h-[18px] w-[18px]" strokeWidth={1.85} />
          ) : (
            <Moon className="h-[18px] w-[18px]" strokeWidth={1.85} />
          )}
        </Button>
        <SessionControl />
      </div>
    </header>
  );
}

function SessionControl({ onDark = false }: { onDark?: boolean }) {
  const { session, logout } = useAuth();
  if (session.role === "guest") {
    return (
      <div className="flex items-center gap-1.5">
        <Badge variant="secondary" className="hidden sm:inline-flex text-[10px] font-medium">
          ຜູ້ຢ້ຽມຊົມ
        </Badge>
        <Link to="/login">
          <Button
            size="sm"
            variant="default"
            className={
              onDark ? "h-9 gap-1.5 bg-white text-primary hover:bg-white/90" : "h-9 gap-1.5"
            }
          >
            <LogIn className="h-4 w-4" />
            <span className="hidden md:inline">ເຂົ້າລະບົບສະມາຊິກ</span>
          </Button>
        </Link>
      </div>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={onDark ? "h-9 w-9 text-white hover:bg-white/15 hover:text-white" : "h-9 w-9"}
          aria-label="user"
        >
          <User className="h-[18px] w-[18px]" strokeWidth={1.85} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold">{session.name ?? session.email}</span>
          <span className="text-xs text-muted-foreground">
            {session.role === "admin"
              ? "ຜູ້ດູແລລະບົບ"
              : session.role === "pending"
                ? "ລໍຖ້າອະນຸມັດ (ເບິ່ງໄດ້ຢ່າງດຽວ)"
                : "ສະມາຊິກ"}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {session.role === "admin" && (
          <DropdownMenuItem asChild>
            <Link to="/admin">
              <ShieldCheck className="h-4 w-4 mr-2" /> ຈັດການຜູ້ໃຊ້
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={logout} className="text-destructive">
          <LogOut className="h-4 w-4 mr-2" /> ອອກຈາກລະບົບ
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ---------- Main exported shell ----------
export function AppShell({ children }: { children: React.ReactNode }) {
  const [searchOpen, setSearchOpen] = useState(false);

  // Bind ⌘K / Ctrl+K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Static build: the shell was pre-rendered at "/", so match "/" until start-up.
  const routerPath = useRouterState({ select: (s) => s.location.pathname });
  const [started, setStarted] = useState(!__STATIC_SPA__);
  useEffect(() => setStarted(true), []);
  const path = started ? routerPath : "/";

  if (path === "/" || path === "/dashboard") {
    return (
      <SidebarProvider>
        <div className="relative w-full bg-background">
          <HomeTopNav onOpenSearch={() => setSearchOpen(true)} />
          <main id="main-content">{children}</main>
          <AppFooter />
        </div>
        <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
      </SidebarProvider>
    );
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="bg-background">
        <Header onOpenSearch={() => setSearchOpen(true)} />
        <main id="main-content" className="flex-1 pb-8">
          {children}
        </main>
        <AppFooter />
      </SidebarInset>
      <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </SidebarProvider>
  );
}

// Homepage navigation: white text laid over the hero photo (see routes/dashboard.tsx).
const homeNavLinks = [
  { title: "ໜ້າຫຼັກ", to: "/dashboard" },
  { title: "ສະມາຊິກ", to: "/members" },
  { title: "ຄະນະນຳ", to: "/leadership" },
  { title: "ຜູ້ອາວຸໂສ", to: "/elders" },
  { title: "ກິດຈະກຳ", to: "/activities" },
  { title: "ຂ່າວສານ", to: "/news" },
  { title: "ການເງິນ", to: "/finance" },
  { title: "ກອງທຶນ", to: "/fund-contributors" },
] as const;

function HomeTopNav({ onOpenSearch }: { onOpenSearch: () => void }) {
  const { theme, toggle } = useTheme();
  return (
    <header className="absolute inset-x-0 top-0 z-30 border-b border-white/25 text-white print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-4 md:px-8">
        <Link to="/dashboard" className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-white">
            <TreePine className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="leading-tight">
            <span className="block text-lg font-bold">Kwv Tij Hmoob Xyooj</span>
            <span className="block text-xs text-white/85">ລະບົບຄຸ້ມຄອງຕະກູນ</span>
          </span>
        </Link>
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenSearch}
            aria-label="ຄົ້ນຫາ"
            className="h-9 w-9 text-white hover:bg-white/15 hover:text-white"
          >
            <Search className="h-[18px] w-[18px]" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggle}
            aria-label="theme"
            className="h-9 w-9 text-white hover:bg-white/15 hover:text-white"
          >
            {theme === "dark" ? (
              <Sun className="h-[18px] w-[18px]" />
            ) : (
              <Moon className="h-[18px] w-[18px]" />
            )}
          </Button>
          <SessionControl onDark />
        </div>
        <nav
          aria-label="ເມນູຫຼັກ"
          className="-mx-1 flex w-full gap-1 overflow-x-auto text-[15px] lg:justify-end"
        >
          {homeNavLinks.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="shrink-0 rounded px-2.5 py-1.5 font-medium text-white/90 hover:bg-white/15 hover:text-white"
              activeProps={{ className: "bg-white/15 text-white" }}
            >
              {l.title}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

// Site footer: contact details and the same page groups as the sidebar.
// shortcut: contact lines are placeholders; move them to settings/env when the clan has real ones.
const footerLinks = [
  {
    label: "ຕະກູນ",
    items: [
      { title: "ສະມາຊິກ", to: "/members" },
      { title: "ຄະນະນຳ", to: "/leadership" },
      { title: "ຜູ້ອາວຸໂສ", to: "/elders" },
    ],
  },
  {
    label: "ກິດຈະກຳ",
    items: [
      { title: "ກິດຈະກຳ", to: "/activities" },
      { title: "ຂ່າວສານ", to: "/news" },
    ],
  },
  {
    label: "ຄັງເງິນ ແລະ ກອງທຶນ",
    items: [
      { title: "ການເງິນ", to: "/finance" },
      { title: "ຜູ້ເຂົ້າຮ່ວມກອງທຶນ", to: "/fund-contributors" },
      { title: "ຕິດຕາມການບໍລິຈາກ", to: "/donation-tracking" },
    ],
  },
] as const;

function AppFooter() {
  return (
    <footer className="bg-primary text-primary-foreground print:hidden">
      <div className="mx-auto grid max-w-7xl gap-8 px-6 py-10 sm:px-8 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-3 text-sm">
          <div>
            <div className="text-base font-bold">Kwv Tij Hmoob Xyooj</div>
            <div className="text-primary-foreground/85">ລະບົບຄຸ້ມຄອງຕະກູນ</div>
          </div>
          <p className="flex items-center gap-2">
            <Phone className="h-4 w-4 shrink-0" aria-hidden="true" /> [ເບີໂທ]
          </p>
          <p className="flex items-center gap-2">
            <Mail className="h-4 w-4 shrink-0" aria-hidden="true" /> [ອີເມວ]
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" /> [ທີ່ຢູ່ຂອງຕະກູນ]
          </p>
        </div>
        <nav aria-label="ລິ້ງທ້າຍໜ້າ" className="grid grid-cols-2 gap-6 text-sm sm:grid-cols-3">
          {footerLinks.map((g) => (
            <div key={g.label} className="space-y-2.5">
              <div className="font-bold">{g.label}</div>
              {g.items.map((i) => (
                <Link
                  key={i.to}
                  to={i.to}
                  className="block text-primary-foreground/90 hover:text-primary-foreground hover:underline"
                >
                  {i.title}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </div>
      <div className="bg-black/15 px-6 py-4 text-xs text-primary-foreground/90 sm:px-8">
        © {new Date().getFullYear()} Kwv Tij Hmoob Xyooj · ລະບົບຄຸ້ມຄອງຕະກູນ
      </div>
    </footer>
  );
}
