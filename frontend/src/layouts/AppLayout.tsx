import React, { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Bot,
  Download,
  History,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  MessageSquareWarning,
  Moon,
  Presentation,
  Settings,
  Sun,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useInstall } from "../context/InstallContext";
import { useTheme } from "../context/ThemeContext";
import { CyberBackground } from "../components/CyberBackground";
import { ShieldLogo } from "../components/ShieldLogo";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Command Center", icon: LayoutDashboard },
  { to: "/lab/message", label: "Message Intelligence", icon: MessageSquareWarning },
  { to: "/lab/url", label: "URL Threat Lab", icon: Link2 },
  { to: "/assistant", label: "Pord AI", icon: Bot },
  { to: "/analytics", label: "Threat Analytics", icon: BarChart3 },
  { to: "/history", label: "Scan History", icon: History },
  { to: "/presentation", label: "Presentation Mode", icon: Presentation },
  { to: "/settings", label: "Settings", icon: Settings },
];

export const AppLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const { setInstallModalOpen } = useInstall();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/auth");
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="mb-6 flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-[#287BFF]/10"
        >
          <ShieldLogo size={38} animated />
          <div>
            <div className="font-display text-base font-bold tracking-wider">
              SHIELD<span className="text-[#00E5FF]">X</span> AI
            </div>
            <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#9BAAC5]">
              SOC Intelligence
            </div>
          </div>
        </Link>

        <nav className="space-y-1.5" aria-label="Primary Sidebar Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "border border-[#00E5FF]/40 bg-gradient-to-r from-[#287BFF]/25 via-[#00E5FF]/15 to-transparent text-[#F4F7FF] shadow-cyber-glow"
                      : "border border-transparent text-[#9BAAC5] hover:border-[#287BFF]/25 hover:bg-[#111C33]/70 hover:text-[#F4F7FF]"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0 text-[#00E5FF] transition-transform group-hover:scale-110" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 space-y-3 border-t border-[#287BFF]/20 pt-4">
        <div className="glass-panel rounded-xl p-3">
          <div className="flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-[#16D9A0]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#16D9A0]">
              Session Active
            </span>
          </div>
          <p className="mt-1 truncate text-xs font-semibold">{user?.full_name}</p>
          <p className="truncate text-[11px] text-[#9BAAC5]">
            {user?.email} • <span className="uppercase">{user?.role}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            setInstallModalOpen(true);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#00E5FF]/40 bg-[#00E5FF]/12 px-3 py-2 text-xs font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/22"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Install &amp; Run AI</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#287BFF]/25 bg-[#111C33]/60 px-3 py-2 text-xs font-medium text-[#9BAAC5] transition hover:border-[#00E5FF]/45 hover:text-[#F4F7FF]"
            aria-label="Toggle color theme"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5 text-[#FFB547]" /> : <Moon className="h-3.5 w-3.5 text-[#287BFF]" />}
            <span>{theme === "dark" ? "Light" : "Dark"}</span>
          </button>
          <button
            onClick={handleLogout}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#FF4567]/30 bg-[#FF4567]/10 px-3 py-2 text-xs font-medium text-[#FF4567] transition hover:bg-[#FF4567]/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden">
      <CyberBackground intensity="subtle" />

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-[#287BFF]/20 bg-[#0B1225]/90 backdrop-blur-xl lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#287BFF]/20 bg-[#0B1225]/90 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Link to="/" className="flex items-center gap-2.5">
          <ShieldLogo size={32} />
          <span className="font-display text-sm font-bold tracking-wider">
            SHIELD<span className="text-[#00E5FF]">X</span> AI
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setInstallModalOpen(true)}
            className="rounded-lg border border-[#00E5FF]/35 bg-[#00E5FF]/10 p-2 text-[#00E5FF]"
            aria-label="Install and Run AI"
            title="Install & Run AI"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            onClick={toggleTheme}
            className="rounded-lg border border-[#287BFF]/25 p-2 text-[#9BAAC5]"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun className="h-4 w-4 text-[#FFB547]" /> : <Moon className="h-4 w-4 text-[#287BFF]" />}
          </button>
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-[#287BFF]/30 bg-[#111C33] p-2 text-[#F4F7FF]"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative h-full w-72 border-r border-[#287BFF]/30 bg-[#0B1225]">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-[#9BAAC5] hover:text-white"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="relative z-10 min-h-screen lg:pl-64">
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
};
