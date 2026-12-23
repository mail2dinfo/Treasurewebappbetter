const pathOf = (pathname) => String(pathname || "");

export const dcPathNeeds = (pathname = typeof window !== "undefined" ? window.location.pathname : "") => {
  const path = pathOf(pathname);
  const dashboard = /\/daily-collection\/(user)?\/?$/.test(path)
    || path.includes("/daily-collection/user/home")
    || path.includes("/daily-collection/user/dashboard")
    || path.includes("/daily-collection/home")
    || path.includes("/daily-collection/collector/dashboard");

  return {
    companies:
      dashboard
      || path.includes("/companies")
      || path.includes("/company")
      || path.includes("/collections")
      || path.includes("/reports")
      || path.includes("/loans"),
    products: dashboard || path.includes("/products") || path.includes("/loans"),
    loans: path.includes("/loans"),
    subscribers:
      path.includes("/subscribers")
      || path.includes("/customers")
      || path.includes("/loans"),
    ledgerAccounts:
      path.includes("/ledger")
      || path.includes("/collections")
      || path.includes("/day-book")
      || path.includes("/loans"),
    receivables: path.includes("/collections"),
    dayBook: path.includes("/day-book"),
    reports: path.includes("/reports"),
  };
};

export const subscribeDcRoute = (onChange) => {
  if (typeof window === "undefined") return () => {};
  const handler = () => onChange(window.location.pathname);
  window.addEventListener("popstate", handler);
  window.addEventListener("dc-route", handler);
  return () => {
    window.removeEventListener("popstate", handler);
    window.removeEventListener("dc-route", handler);
  };
};
