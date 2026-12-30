
import { Menu, UserCircle } from "lucide-react";
import ThemeToggle from "../common/ThemeToggle";

const pageNames = {
  overview: "Overview",
  financials: "Financial Analytics",
  story: "Company Story",
  quality: "Data Quality",
  insights: "Business Insights",
  filings: "Filing Explorer"
};

export default function Topbar({
  activePage,
  theme,
  toggleTheme,
  setMobileOpen
}) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          className="mobile-menu-button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation"
        >
          <Menu size={22} />
        </button>

        <div className="breadcrumb">
          <span>Workspace</span>
          <span className="breadcrumb-divider">/</span>
          <strong>{pageNames[activePage]}</strong>
        </div>
      </div>

      <div className="topbar-actions">
        <ThemeToggle
          theme={theme}
          toggleTheme={toggleTheme}
        />


        <div className="profile">
          <div className="profile-avatar">
            <UserCircle size={23} />
          </div>

          <div className="profile-details">
            <strong>Workspace</strong>
            <span>Administrator</span>
          </div>
        </div>
      </div>
    </header>
  );
}
