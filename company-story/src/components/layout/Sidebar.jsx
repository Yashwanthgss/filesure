
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  BookOpen,
  ShieldAlert,
  Lightbulb,
  Files,
  ChevronLeft,
  ChevronRight,
  Building2,
  X
} from "lucide-react";

const navigation = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "financials", label: "Financial Analytics", icon: ChartNoAxesCombined },
  { id: "story", label: "Company Story", icon: BookOpen },
  { id: "quality", label: "Data Quality", icon: ShieldAlert },
  { id: "insights", label: "Business Insights", icon: Lightbulb },
  { id: "filings", label: "Filing Explorer", icon: Files }
];

export default function Sidebar({
  activePage,
  setActivePage,
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen
}) {
  return (
    <>
      {mobileOpen && (
        <div
          className="mobile-overlay"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`sidebar
          ${collapsed ? "sidebar-collapsed" : ""}
          ${mobileOpen ? "sidebar-mobile-open" : ""}
        `}
      >
        
<div className="sidebar-brand">
  <div className="brand-icon">
    <Building2 size={23} />
  </div>

  {!collapsed && (
    <div className="brand-details">
      <h2>Tarangini</h2>
      <span>Packaging Private Limited</span>
    </div>
  )}

  <button
    className="sidebar-toggle"
    onClick={() => setCollapsed(!collapsed)}
    aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
  >
    {collapsed
      ? <ChevronRight size={19} />
      : <ChevronLeft size={19} />
    }
  </button>

  <button
    className="mobile-close"
    onClick={() => setMobileOpen(false)}
    aria-label="Close navigation"
  >
    <X size={20} />
  </button>
</div>


        <div className="nav-section">
          {!collapsed && (
            <p className="nav-heading">WORKSPACE</p>
          )}

          <nav className="nav-list">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = activePage === item.id;

              return (
                <button
                  key={item.id}
                  className={`nav-item ${active ? "active" : ""}`}
                  onClick={() => {
                    setActivePage(item.id);
                    setMobileOpen(false);
                  }}
                  title={collapsed ? item.label : ""}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon size={19} strokeWidth={1.8} />

                  {!collapsed && (
                    <span>{item.label}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        
      </aside>
    </>
  );
}
