
import { useEffect, useState } from "react";

export default function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem("filesure-theme");
      return saved === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;

    try {
      localStorage.setItem("filesure-theme", theme);
    } catch {
      // Theme still works for this session.
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(current =>
      current === "dark" ? "light" : "dark"
    );
  };

  return { theme, toggleTheme };
}
