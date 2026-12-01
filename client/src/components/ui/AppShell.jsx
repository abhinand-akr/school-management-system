import { useState, useEffect } from "react";
import { Menu, X, Bell, RefreshCw, LogOut, Search, ShieldCheck, Sun, Moon } from "lucide-react";

export function AppShell({
  navigation = [],
  activeTab,
  setActiveTab,
  user = {},
  role = "Student",
  onLogout,
  onRefresh,
  notices = [],
  portalName = "Portal",
  children
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isDark, setIsDark] = useState(() => localStorage.getItem("school_theme") === "dark");

  useEffect(() => {
    if (isDark) {
      document.documentElement.setAttribute("data-theme", "dark");
      localStorage.setItem("school_theme", "dark");
    } else {
      document.documentElement.setAttribute("data-theme", "light");
      localStorage.setItem("school_theme", "light");
    }
  }, [isDark]);

  const userName = user.name || user.username || "User";
  const initials = userName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase() || "U";

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className={`sidebar ${mobileOpen ? "mobile-open" : ""}`}>
        <div className="sidebar-header">
          <div className="sidebar-brand-icon">S</div>
          <div className="sidebar-brand-text">
            <h1>School ERP</h1>
            <span>{portalName}</span>
          </div>
          <button
            type="button"
            className="topbar-icon-btn mobile-close"
            style={{ display: mobileOpen ? "flex" : "none", marginLeft: "auto" }}
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navigation.map((item) => {
            const label = typeof item === "string" ? item : item.label;
            const Icon = typeof item === "string" ? ShieldCheck : (item.icon || ShieldCheck);
            const isActive = activeTab === label;

            return (
              <button
                key={label}
                type="button"
                className={`nav-item ${isActive ? "active" : ""}`}
                onClick={() => {
                  setActiveTab(label);
                  setMobileOpen(false);
                }}
              >
                <Icon size={18} />
                <span style={{ flex: 1 }}>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-info-card">
            <div style={{ fontWeight: 600, color: "var(--sidebar-text)", marginBottom: 2 }}>Academic Year</div>
            <div>2026–2027 Active</div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-content-area">
        <header className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <button
              type="button"
              className="topbar-icon-btn mobile-menu-toggle"
              style={{ display: "none" }}
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              <Menu size={20} />
            </button>
            <div className="topbar-search">
              <Search size={16} color="var(--muted)" />
              <input type="text" placeholder="Search records, students, notices..." />
            </div>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="topbar-icon-btn"
              onClick={() => setIsDark(!isDark)}
              title={isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {onRefresh && (
              <button
                type="button"
                className="topbar-icon-btn"
                onClick={onRefresh}
                title="Refresh Data"
              >
                <RefreshCw size={18} />
              </button>
            )}

            <div style={{ position: "relative" }}>
              <button
                type="button"
                className="topbar-icon-btn"
                onClick={() => setShowNotifications(!showNotifications)}
                title="Notifications"
              >
                <Bell size={18} />
                {notices.length > 0 && (
                  <span
                    style={{
                      position: "absolute",
                      top: 6,
                      right: 6,
                      width: 8,
                      height: 8,
                      background: "var(--red)",
                      borderRadius: "50%",
                    }}
                  />
                )}
              </button>

              {showNotifications && (
                <div
                  style={{
                    position: "absolute",
                    right: 0,
                    top: 48,
                    width: 320,
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-card)",
                    boxShadow: "var(--shadow-card)",
                    padding: 16,
                    zIndex: 1000,
                  }}
                >
                  <h4 style={{ margin: "0 0 12px 0", fontSize: 15, fontWeight: 700, color: "var(--text)" }}>Notifications</h4>
                  {notices.length === 0 ? (
                    <p style={{ color: "var(--muted)", fontSize: 13, margin: 0 }}>No new notices.</p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 280, overflowY: "auto" }}>
                      {notices.slice(0, 5).map((n, idx) => (
                        <div key={idx} style={{ padding: 10, background: "var(--surface-2)", borderRadius: 8, fontSize: 13 }}>
                          <div style={{ fontWeight: 600, color: "var(--text)" }}>{n.title}</div>
                          <div style={{ color: "var(--muted)", fontSize: 12, marginTop: 2 }}>{n.body || n.content}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="user-profile-badge">
              <div className="user-avatar">{initials}</div>
              <div className="user-meta" style={{ display: "none" }}>
                <h4>{userName}</h4>
                <span>{role}</span>
              </div>
            </div>

            {onLogout && (
              <button
                type="button"
                className="topbar-icon-btn"
                onClick={onLogout}
                title="Logout"
                style={{ color: "var(--red)" }}
              >
                <LogOut size={18} />
              </button>
            )}
          </div>
        </header>

        <main className="content-body">
          {children}
        </main>
      </div>
    </div>
  );
}
