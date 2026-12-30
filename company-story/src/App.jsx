
import { useState } from "react";

import Sidebar from "./components/layout/Sidebar";
import Topbar from "./components/layout/Topbar";
import useTheme from "./hooks/useTheme";

import Overview from "./pages/Overview";
import Financials from "./pages/Financials";
import CompanyStory from "./pages/CompanyStory";
import DataQuality from "./pages/DataQuality";
import FilingExplorer from "./pages/FilingExplorer";
import BusinessInsights from "./pages/BusinessInsights";
import useCompanyData from "./hooks/useCompanyData";

const pages = {
  overview: Overview,
  financials: Financials,
  story: CompanyStory,
  quality: DataQuality,
  insights: BusinessInsights,
  filings: FilingExplorer
};

export default function App() {
  const [activePage, setActivePage] = useState("overview");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data, loading, error } = useCompanyData();
  const { theme, toggleTheme } = useTheme();

  const ActivePage = pages[activePage];

  const openMobileNav = () => {
  setCollapsed(false);
  setMobileOpen(true);
  };

  return (
    <div className={`app-shell ${theme}`}>
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className={`main-wrapper ${collapsed ? "expanded" : ""}`}>
        <Topbar
          activePage={activePage}
          theme={theme}
          toggleTheme={toggleTheme}
          setMobileOpen={openMobileNav}
        />

        <main className="main-content">
                <ActivePage
        companyData={data}
        loading={loading}
        error={error}
        onNavigate={setActivePage}
      />
        </main>

        <footer className="app-footer">
          <span>FileSure Intelligence</span>
          <span>Demonstration dataset · synthetic sample records</span>
        </footer>
      </div>
    </div>
  );
}
