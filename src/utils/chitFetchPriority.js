export const isChitReceivablesPath = (pathname = typeof window !== "undefined" ? window.location.pathname : "") =>
  /\/chit-fund\/(user|admin|manager|accountant)\/receivables\/?$/.test(pathname);

export const scheduleChitSecondaryFetch = (fn, delayMs = 1200) => {
  if (!isChitReceivablesPath()) {
    fn();
    return () => {};
  }

  const timer = setTimeout(fn, delayMs);
  return () => clearTimeout(timer);
};
