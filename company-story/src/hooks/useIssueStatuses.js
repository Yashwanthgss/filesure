import { useCallback, useEffect, useState } from "react";

export const ISSUE_STATUS_OPTIONS = [
  { value: "open", label: "Open" },
  { value: "under-review", label: "In review" },
  { value: "resolved", label: "Resolved" },
  { value: "dismissed", label: "Dismissed" }
];

const STORAGE_KEY = "filesure-issue-statuses-v2";
const VALID_STATUSES = new Set(ISSUE_STATUS_OPTIONS.map(option => option.value));

function sanitizeStatuses(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(([id, status]) =>
      typeof id === "string" && id.length > 0 && VALID_STATUSES.has(status)
    )
  );
}

function readStatuses() {
  if (typeof window === "undefined") return {};
  try {
    const current = window.localStorage.getItem(STORAGE_KEY);
    if (current) return sanitizeStatuses(JSON.parse(current));

    // Migrate statuses saved by the previous dashboard version.
    const legacy = JSON.parse(window.localStorage.getItem("filesure-issue-statuses") || "{}");
    if (!legacy || typeof legacy !== "object" || Array.isArray(legacy)) return {};
    const migrated = Object.fromEntries(Object.entries(legacy).map(([id, status]) => [
      id,
      status === "not-opened" ? "open" : status === "accepted-risk" ? "dismissed" : status
    ]));
    return sanitizeStatuses(migrated);
  } catch {
    return {};
  }
}

export default function useIssueStatuses() {
  const [statuses, setStatuses] = useState(readStatuses);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(statuses));
    } catch {
      // Statuses remain available for the current session when storage is blocked.
    }
  }, [statuses]);

  useEffect(() => {
    const sync = event => {
      if (event.key === STORAGE_KEY) setStatuses(readStatuses());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const setIssueStatus = useCallback((id, status) => {
    if (typeof id !== "string" || !id || !VALID_STATUSES.has(status)) return;
    setStatuses(current => ({ ...current, [id]: status }));
  }, []);

  const getIssueStatus = useCallback(id => statuses[id] || "open", [statuses]);

  return { statuses, setIssueStatus, getIssueStatus };
}
