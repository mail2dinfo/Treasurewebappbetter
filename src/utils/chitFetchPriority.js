const pathOf = (pathname) => String(pathname || "");

export const isChitGroupsOnlyPath = (pathname = typeof window !== "undefined" ? window.location.pathname : "") => {
  const path = pathOf(pathname);
  return (
    /\/chit-fund\/(user|admin|manager|accountant)\/groups\/?$/.test(path)
    || /\/chit-fund\/accountant\/?$/.test(path)
    || /\/chit-fund\/accountant\/home\/?$/.test(path)
  );
};

export const isChitHomePath = (pathname = typeof window !== "undefined" ? window.location.pathname : "") => {
  const path = pathOf(pathname);
  return (
    /\/chit-fund\/(user|admin|manager|accountant)\/?$/.test(path)
    || /\/chit-fund\/(user|admin|manager|accountant)\/home\/?$/.test(path)
    || /\/chit-fund\/(user|admin|manager|accountant)\/groups\/?$/.test(path)
  );
};

export const isChitHighlightsHomePath = (pathname = typeof window !== "undefined" ? window.location.pathname : "") => {
  const path = pathOf(pathname);
  return isChitHomePath(path) && !isChitGroupsOnlyPath(path);
};

export const chitPathNeeds = (pathname = typeof window !== "undefined" ? window.location.pathname : "") => {
  const path = pathOf(pathname);

  return {
    receivables: path.includes("/receivables") || path.includes("/dashboard"),
    payables: path.includes("/payables") || path.includes("/dashboard"),
    subscribers:
      path.includes("/chit-fund/")
      && (
        path.includes("/subscriber")
        || path.includes("/addcompany")
        || path.includes("/addgroupsubscriber")
      ),
    ledgerAccounts:
      path.includes("/ledger")
      || path.includes("/receivables")
      || path.includes("/payables"),
    ledgerEntries: path.includes("/ledger"),
    ledgerCategories: path.includes("/ledger"),
    products: path.includes("/products"),
    employees: path.includes("/employees") || path.includes("/adminsettings"),
    aobs:
      path.includes("/receivables")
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
