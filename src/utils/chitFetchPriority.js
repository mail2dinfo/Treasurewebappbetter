const pathOf = (pathname) => String(pathname || "");

export const isChitHomePath = (pathname = typeof window !== "undefined" ? window.location.pathname : "") => {
  const path = pathOf(pathname);
  return (
    /\/chit-fund\/(user|admin|manager|accountant)\/?$/.test(path)
    || /\/chit-fund\/(user|admin|manager|accountant)\/home\/?$/.test(path)
    || /\/chit-fund\/(user|admin|manager|accountant)\/groups\/?$/.test(path)
  );
};

export const chitPathNeeds = (pathname = typeof window !== "undefined" ? window.location.pathname : "") => {
  const path = pathOf(pathname);
  const home = isChitHomePath(path);

  return {
    receivables: home || path.includes("/receivables") || path.includes("/dashboard"),
    payables: home || path.includes("/payables") || path.includes("/dashboard"),
    subscribers:
      path.includes("/chit-fund/")
      && (
        home
        || path.includes("/subscriber")
        || path.includes("/addcompany")
        || path.includes("/addgroupsubscriber")
      ),
    ledgerAccounts:
      home
      || path.includes("/ledger")
      || path.includes("/receivables")
      || path.includes("/payables"),
    ledgerEntries: home || path.includes("/ledger"),
    ledgerCategories: path.includes("/ledger"),
    products: path.includes("/products"),
    employees: path.includes("/employees") || path.includes("/adminsettings"),
    aobs:
      home
      || path.includes("/receivables")
      || path.includes("/payables")
      || path.includes("/subscriber")
      || path.includes("/aob")
      || path.includes("/addcompany")
      || path.includes("/addgroupsubscriber"),
  };
};

export const subscribeChitRoute = (onChange) => {
  if (typeof window === "undefined") return () => {};
  const handler = () => onChange(window.location.pathname);
  window.addEventListener("popstate", handler);
  window.addEventListener("chit-route", handler);
  return () => {
    window.removeEventListener("popstate", handler);
    window.removeEventListener("chit-route", handler);
  };
};
