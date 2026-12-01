import { useState, useEffect } from "react";
import { Menu, X, Bell, RefreshCw, LogOut, Search, ShieldCheck, Sun, Moon } from "lucide-react";
import { NotificationFeed } from "./NotificationFeed";

export function AppShell({
  navigation = [],
  activeTab,
  setActiveTab,
  user = {},
  role = "Student",
  onLogout,
  onRefresh,
  refreshDisabled = false,
  notices = [],
  portalName = "Portal",
  variant = "default",
  children
}) {
  const isRedesigned = variant === "student";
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
    <div className={`app-shell${isRedesigned ? " app-shell-redesigned" : ""}`}>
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
            aria-label="Close navigation"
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
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={18} />
                <span className="nav-item-label">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-info-card">
            <div
              className="sidebar-info-label"
              style={!isRedesigned ? { fontWeight: 600, color: "var(--sidebar-text)", marginBottom: 2 } : undefined}
            >
              Academic Year
            </div>
            <div>{isRedesigned ? user.academicYear || "Not provided" : "2026–2027 Active"}</div>
            {isRedesigned && <span className="sidebar-info-role">{role}</span>}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-content-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="topbar-icon-btn mobile-menu-toggle"
              style={isRedesigned ? undefined : { display: "none" }}
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Open navigation"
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
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
              aria-pressed={isDark}
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {onRefresh && (
              <button
                type="button"
                className="topbar-icon-btn"
                onClick={onRefresh}
                title="Refresh Data"
                disabled={refreshDisabled}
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
                aria-label={`Notifications${notices.length ? `, ${notices.length} new` : ""}`}
                aria-expanded={showNotifications}
              >
                <Bell size={18} />
                {notices.length > 0 && (
                  isRedesigned ? (
                    <span className="notification-count">
                      {notices.length > 99 ? "99+" : notices.length}
                    </span>
                  ) : (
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
                  )
                )}
              </button>

              {showNotifications && (
                isRedesigned ? (
                  <div className="notification-popover">
                    <h4 className="notification-popover-title">Notifications</h4>
                    <div className="notification-popover-feed">
                      <NotificationFeed items={notices.slice(0, 5)} />
                    </div>
                  </div>
                ) : (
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
                        {notices.slice(0, 5).map((notice, index) => (
                          <div key={index} style={{ padding: 10, background: "var(--surface-2)", borderRadius: 8, fontSize: 13 }}>
                            <div style={{ fontWeight: 600, color: "var(--text)" }}>{notice.title}</div>
                            <div style={{ color: "var(--muted)", fontSize: 12, marginTop: 2 }}>{notice.body || notice.content}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              )}
            </div>

            <div className="user-profile-badge">
              <div className="user-avatar">{initials}</div>
              <div className={`user-meta${isRedesigned ? "" : " user-meta-hidden"}`}>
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
      {isRedesigned && mobileOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        />
      )}
    </div>
  );
}
