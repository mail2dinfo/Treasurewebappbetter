const roundMoney = (value) => Math.round((Number(value) || 0) * 100) / 100;

const entryAccountId = (entry) => String(entry?.ledger_account_id || entry?.account?.id || "");

const compareLedgerEntries = (left, right) => {
  const leftDate = String(left?.transacted_date || "");
  const rightDate = String(right?.transacted_date || "");
  if (leftDate !== rightDate) return leftDate < rightDate ? -1 : 1;

  const leftCreated = String(left?.created_at || left?.createdAt || "");
  const rightCreated = String(right?.created_at || right?.createdAt || "");
  if (leftCreated !== rightCreated) return leftCreated < rightCreated ? -1 : 1;

  const leftId = String(left?.id || "");
  const rightId = String(right?.id || "");
  if (leftId === rightId) return 0;
  return leftId < rightId ? -1 : 1;
};

export const buildRunningAccountSummaries = (entries, accounts = []) => {
  const accountById = new Map(
    (accounts || []).map((account) => [String(account.id), account])
  );
  const entriesByAccount = new Map();

  (entries || []).forEach((entry) => {
    const accountId = entryAccountId(entry);
    if (!accountId) return;
    if (!entriesByAccount.has(accountId)) entriesByAccount.set(accountId, []);
    entriesByAccount.get(accountId).push(entry);
  });

  const summaries = new Map();

  entriesByAccount.forEach((accountEntries, accountId) => {
    const account = accountById.get(accountId) || accountEntries[0]?.account || {};
    const opening = roundMoney(
      account.opening_balance ?? accountEntries[0]?.account?.opening_balance ?? 0
    );
    const sorted = [...accountEntries].sort(compareLedgerEntries);
    let credits = 0;
    let debits = 0;
    let running = opening;

    sorted.forEach((entry, index) => {
      const amount = roundMoney(entry.amount);
      if (String(entry.entry_type || "").toUpperCase() === "DEBIT") {
        debits = roundMoney(debits + amount);
        running = roundMoney(running - amount);
      } else {
        credits = roundMoney(credits + amount);
        running = roundMoney(running + amount);
      }

      summaries.set(String(entry.id), {
        account_name: account.account_name || entry.account?.account_name || "",
        opening_balance: opening,
        credits,
        debits,
        current_balance: running,
        diff: roundMoney(Math.abs(opening - running)),
        entry_count: index + 1,
        account_entry_count: sorted.length,
      });
    });
  });

  return summaries;
};

export const summaryStatus = (opening, current) => {
  if (current > opening) return "Profit";
  if (current < opening) return "Loss";
  return "Break-even";
};

export const summaryEntriesLabel = (summary) => {
  if (!summary?.entry_count) return "";
  return summary.account_entry_count
    ? `${summary.entry_count} of ${summary.account_entry_count}`
    : String(summary.entry_count);
};

export const resolveEntryAccountSummary = (entry, accounts = [], entrySummaries) => {
  const accountId = entryAccountId(entry);
  const account = (accounts || []).find((item) => String(item.id) === accountId) || null;
  const computed = entrySummaries?.get?.(String(entry?.id)) || summaryFromApiEntry(entry);
  const opening = roundMoney(
    computed?.opening_balance
    ?? entry?.account?.opening_balance
    ?? account?.opening_balance
    ?? 0
  );
  const current = roundMoney(
    computed?.current_balance
    ?? entry?.balance_after
    ?? 0
  );

  return {
    account_name: computed?.account_name || entry?.account?.account_name || account?.account_name || "",
    opening_balance: opening,
    credits: computed?.credits,
    debits: computed?.debits,
    current_balance: current,
    diff: roundMoney(computed?.diff ?? Math.abs(opening - current)),
    entry_count: computed?.entry_count,
    account_entry_count: computed?.account_entry_count,
    entries_label: summaryEntriesLabel(computed),
    status: summaryStatus(opening, current),
  };
};

export const summaryFromApiEntry = (entry) => {
  if (!entry?.account_summary && entry?.balance_after == null) return null;
  const opening = roundMoney(
    entry?.account_summary?.opening_balance ?? entry?.account?.opening_balance ?? 0
  );
  const current = roundMoney(
    entry?.account_summary?.current_balance ?? entry?.balance_after ?? 0
  );
  return {
    account_name: entry?.account_summary?.account_name || entry?.account?.account_name || "",
    opening_balance: opening,
    credits: entry?.account_summary?.credits,
    debits: entry?.account_summary?.debits,
    current_balance: current,
    diff: roundMoney(
      entry?.account_summary?.diff ?? Math.abs(opening - current)
    ),
    entry_count: entry?.account_summary?.entry_count,
    account_entry_count: entry?.account_summary?.account_entry_count,
  };
};
