import React, { useEffect, useMemo, useState } from "react";
import { FiDownload, FiPlus } from "react-icons/fi";
import LedgerTable from "../components/LedgerTable";
import AddEntryModal from "../components/AddEntryModal";
import FilterBar from "../components/FilterBar";
import LedgerHeader from "../components/LedgerHeader";
import AddAccountModal from "../components/AddAccountModal";
import "../style/ledger.css";
import { downloadReactPdf } from "../utils/lazyPdf";
import { API_BASE_URL } from "../utils/apiConfig";
import { getChitCompanyMembershipId } from "../utils/chitMembership";
import {
  buildRunningAccountSummaries,
  resolveEntryAccountSummary,
} from "../utils/ledgerEntrySummary";
import { downloadLedgerExcel } from "../utils/ledgerExcelExport";
import { useLedgerAccountContext } from "../context/ledgerAccount_context";
import { useLedgerEntryContext } from "../context/ledgerEntry_context";
import { useLedgerCategoryContext } from "../context/ledgerCategory_context";
import { useUserContext } from "../context/user_context";
import { useGroupsDetailsContext } from "../context/groups_context";

const csvEscape = (value) => {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
};

const formatExportAmount = (value) =>
  value == null || value === "" ? "" : Number(value || 0).toLocaleString("en-IN");

const normalizeHistoryPayload = (data) => {
  const payload = data?.results;
  if (Array.isArray(payload)) {
    return {
      entries: payload,
      totalPages: Number(data?.totalPages) || 1,
    };
  }
  if (payload && typeof payload === "object") {
    return {
      entries: Array.isArray(payload.results) ? payload.results : [],
      totalPages: Math.max(1, Number(payload.totalPages) || Number(data?.totalPages) || 1),
    };
  }
  return { entries: [], totalPages: 1 };
};

const formatMoney = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;

const LedgerPage = () => {
  const { ledgerAccounts, fetchLedgerAccounts, refreshLedgerAccounts, deleteLedgerAccount } = useLedgerAccountContext();
  const { ledgerEntries, fetchLedgerEntries, setPage, totalCount } = useLedgerEntryContext();
  const { categories } = useLedgerCategoryContext();
  const { user } = useUserContext();
  const groupsContext = useGroupsDetailsContext();
  const groups = groupsContext?.state?.groups || [];

  const accounts = Array.isArray(ledgerAccounts) ? ledgerAccounts : [];
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [entries, setEntries] = useState([]);

  const [showModal, setShowModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [isRefreshingSummary, setIsRefreshingSummary] = useState(false);
  const [historyEntries, setHistoryEntries] = useState([]);
  const [historyReady, setHistoryReady] = useState(false);

  const [filters, setFilters] = useState({
    startDate: "",
    endDate: "",
    category: "",
    entryType: "",
    groupName: "",
    accountId: "",
  });

  useEffect(() => {
    groupsContext?.fetchAllGroups?.();
    fetchLedgerAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (Array.isArray(ledgerEntries)) {
      setEntries(ledgerEntries);
      return;
    }
    if (ledgerEntries?.results && Array.isArray(ledgerEntries.results)) {
      setEntries(ledgerEntries.results);
    }
  }, [ledgerEntries]);

  useEffect(() => {
    setPage(1);
    fetchLedgerEntries(filters, { page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  useEffect(() => {
    let cancelled = false;

    const loadHistoryEntries = async () => {
      if (!user?.results?.token) {
        setHistoryEntries([]);
        setHistoryReady(false);
        return;
      }

      const membershipId = getChitCompanyMembershipId(user);
      if (!membershipId) {
        setHistoryEntries([]);
        setHistoryReady(false);
        return;
      }

      try {
        const allEntries = [];
        let page = 1;
        let totalPages = 1;

        do {
          const res = await fetch(
            `${API_BASE_URL}/ledger/entry/${membershipId}?page=${page}&limit=1000`,
            {
              headers: {
                Authorization: `Bearer ${user.results.token}`,
              },
            }
          );
          if (!res.ok) throw new Error("Failed to fetch ledger history");
          const data = await res.json();
          const normalized = normalizeHistoryPayload(data);
          allEntries.push(...normalized.entries);
          totalPages = normalized.totalPages;
          page += 1;
        } while (page <= totalPages);

        if (!cancelled) {
          setHistoryEntries(allEntries);
          setHistoryReady(true);
        }
      } catch (error) {
        if (!cancelled) {
          setHistoryEntries([]);
          setHistoryReady(false);
        }
      }
    };

    loadHistoryEntries();
    return () => {
      cancelled = true;
    };
  }, [user, totalCount, ledgerEntries]);

  const entrySummaries = useMemo(
    () => (historyReady ? buildRunningAccountSummaries(historyEntries, accounts) : new Map()),
    [historyReady, historyEntries, accounts]
  );

  const handleAccountModalSuccess = async () => {
    await fetchLedgerAccounts();
    setShowAccountModal(false);
    setEditingAccount(null);
  };

  const handleEditAccount = (account) => {
    setEditingAccount(account);
    setShowAccountModal(true);
  };

  const handleDeleteAccount = async (account) => {
    return deleteLedgerAccount(account.id);
  };

  const handleRefreshSummary = async () => {
    setIsRefreshingSummary(true);
    try {
      const result = await refreshLedgerAccounts();
      if (result?.success) {
        await fetchLedgerEntries(filters, { page: 1 });
      }
      return result;
    } finally {
      setIsRefreshingSummary(false);
    }
  };

  const handleCloseAccountModal = () => {
    setShowAccountModal(false);
    setEditingAccount(null);
  };

  const handleDownloadCSV = () => {
    const entriesArray = entries?.results ?? entries;

    if (!Array.isArray(entriesArray)) {
      console.error("entries is not an array:", entriesArray);
      return;
    }

    const summaryStatus = (opening, current) => {
      if (current > opening) return "Profit";
      if (current < opening) return "Loss";
      return "Break-even";
    };

    const summaryRows = accounts.map((account) => {
      const opening = Number(account.opening_balance || 0);
      const current = Number(account.current_balance || 0);
      return [
        account.account_name || "",
        opening,
        current,
        Math.abs(opening - current),
        summaryStatus(opening, current),
      ];
    });
    if (summaryRows.length) {
      const totalOpening = accounts.reduce((sum, account) => sum + Number(account.opening_balance || 0), 0);
      const totalCurrent = accounts.reduce((sum, account) => sum + Number(account.current_balance || 0), 0);
      summaryRows.push([
        "Total",
        totalOpening,
        totalCurrent,
        Math.abs(totalOpening - totalCurrent),
        "",
      ]);
    }

    const headers = [
      "Date",
      "Bill no.",
      "Account",
      "Description",
      "Amount",
      "Type",
      "Category",
      "Entries",
      "Opening",
      "Summary Credit",
      "Summary Debit",
      "Current",
      "Diff",
      "Status",
    ];

    const rows = entriesArray.map((entry) => {
      const summary = resolveEntryAccountSummary(entry, accounts, entrySummaries);
      return [
        entry.transacted_date ?? "",
        entry.receipt_id || entry.payment_id || "",
        entry.account?.account_name ?? "",
        entry.description ?? "",
        entry.amount ?? "",
        entry.entry_type ?? "",
        entry.category ?? "",
        summary.entries_label,
        summary.opening_balance,
        summary.credits ?? "",
        summary.debits ?? "",
        summary.current_balance,
        summary.diff,
        summary.status,
      ];
    });

    const csvContent = [
      ["Account summary"],
      ["Opening vs current balance for each cash or bank account."],
      ["Account name", "Opening", "Current", "Diff", "Status"],
      ...summaryRows,
      [],
      ["Ledger entries"],
      headers,
      ...rows,
    ]
      .map((line) => line.map(csvEscape).join(","))
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ledger.csv";
    a.click();
  };

  const formatPdfDate = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return `${String(date.getDate()).padStart(2, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${date.getFullYear()}`;
  };

  const entriesArray = Array.isArray(entries?.results)
    ? entries.results
    : Array.isArray(entries)
      ? entries
      : [];

  const accountSummaryStatus = (opening, current) => {
    if (current > opening) return "Profit";
    if (current < opening) return "Loss";
    return "Break-even";
  };

  const summaryPdfHeaders = [
    { title: "Account name", value: "account", flex: 1.4 },
    { title: "Opening", value: "opening", flex: 1, align: "right" },
    { title: "Current", value: "current", flex: 1, align: "right" },
    { title: "Diff", value: "diff", flex: 1, align: "right" },
    { title: "Status", value: "status", flex: 1 },
  ];

  const summaryPdfRows = useMemo(() => {
    const rows = accounts.map((account) => {
      const opening = Number(account.opening_balance || 0);
      const current = Number(account.current_balance || 0);
      return {
        account: account.account_name || "",
        opening: formatExportAmount(opening),
        current: formatExportAmount(current),
        diff: formatExportAmount(Math.abs(opening - current)),
        status: accountSummaryStatus(opening, current),
      };
    });
    if (rows.length) {
      const totalOpening = accounts.reduce((sum, account) => sum + Number(account.opening_balance || 0), 0);
      const totalCurrent = accounts.reduce((sum, account) => sum + Number(account.current_balance || 0), 0);
      rows.push({
        account: "Total",
        opening: formatExportAmount(totalOpening),
        current: formatExportAmount(totalCurrent),
        diff: formatExportAmount(Math.abs(totalOpening - totalCurrent)),
        status: "—",
      });
    }
    return rows;
  }, [accounts]);

  const downloadAccountSummaryPdf = async () => {
    if (!summaryPdfRows.length) return;
    const { default: Mypdf } = await import("../components/PDF/Mypdf");
    await downloadReactPdf(
      <Mypdf
        tableData={summaryPdfRows}
        tableHeaders={summaryPdfHeaders}
        heading="Account summary"
        companyData={user?.results?.userCompany || []}
      />,
      `Ledger_Account_Summary_${new Date().toISOString().slice(0, 10)}.pdf`
    );
  };

  const downloadLedgerExcelFile = () => {
    downloadLedgerExcel({
      accounts,
      entries: entriesArray,
      entrySummaries,
      resolveEntryAccountSummary,
      filename: `Ledger_${new Date().toISOString().slice(0, 10)}.xls`,
    });
  };

  const pdfHeaders = [
    { title: "Date", value: "date", flex: 1.1 },
    { title: "Bill no.", value: "bill_no", flex: 0.8 },
    { title: "Account", value: "account", flex: 0.9 },
    { title: "Category", value: "category", flex: 0.9 },
    { title: "CR Amount", value: "credit", flex: 0.9, align: "right" },
    { title: "DB Amount", value: "debit", flex: 0.9, align: "right" },
    { title: "Description", value: "description", flex: 1.3 },
    { title: "Entries", value: "entries", flex: 0.8 },
    { title: "Opening", value: "opening", flex: 0.9, align: "right" },
    { title: "Sum CR", value: "summary_credit", flex: 0.9, align: "right" },
    { title: "Sum DB", value: "summary_debit", flex: 0.9, align: "right" },
    { title: "Current", value: "current", flex: 0.9, align: "right" },
    { title: "Diff", value: "diff", flex: 0.8, align: "right" },
    { title: "Status", value: "status", flex: 0.9 },
  ];

  const pdfRows = useMemo(() => {
    const rows = entriesArray.map((entry) => {
      const summary = resolveEntryAccountSummary(entry, accounts, entrySummaries);
      return {
        date: formatPdfDate(entry.transacted_date),
        bill_no: entry.receipt_id || entry.payment_id || "",
        account: entry.account?.account_name || "",
        category: entry.category || "",
        credit: entry.entry_type === "CREDIT"
          ? Number(entry.amount || 0).toLocaleString("en-IN")
          : "",
        debit: entry.entry_type === "DEBIT"
          ? Number(entry.amount || 0).toLocaleString("en-IN")
          : "",
        description: entry.description || "",
        entries: summary.entries_label,
        opening: formatExportAmount(summary.opening_balance),
        summary_credit: formatExportAmount(summary.credits),
        summary_debit: formatExportAmount(summary.debits),
        current: formatExportAmount(summary.current_balance),
        diff: formatExportAmount(summary.diff),
        status: summary.status,
      };
    });
    if (rows.length) {
      const totalCredit = entriesArray
        .filter((entry) => entry.entry_type === "CREDIT")
        .reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
      const totalDebit = entriesArray
        .filter((entry) => entry.entry_type === "DEBIT")
        .reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
      rows.push({
        date: "TOTAL",
        bill_no: "",
        account: "",
        category: `${entriesArray.length} entries`,
        credit: totalCredit.toLocaleString("en-IN"),
        debit: totalDebit.toLocaleString("en-IN"),
        description: "",
        entries: "",
        opening: "",
        summary_credit: "",
        summary_debit: "",
        current: "",
        diff: "",
        status: "",
      });
    }
    return rows;
  }, [entriesArray, accounts, entrySummaries]);

  const totals = useMemo(() => {
    const opening = accounts.reduce((sum, acc) => sum + Number(acc.opening_balance || 0), 0);
    const current = accounts.reduce((sum, acc) => sum + Number(acc.current_balance || 0), 0);
    return { opening, current, movement: current - opening };
  }, [accounts]);

  const openAddAccount = () => {
    setEditingAccount(null);
    setShowAccountModal(true);
  };

  return (
    <div className={`ledger-page ${showModal || showAccountModal ? "blurred" : ""}`}>
      <div className="ledger-page-inner">
        <div className="ledger-page-header">
          <div>
            <h1>Ledger</h1>
            <p>Accounts, balances, and every credit or debit entry.</p>
          </div>
          <div className="ledger-page-header-actions">
            <button type="button" className="ledger-btn ledger-btn-secondary" onClick={openAddAccount}>
              <FiPlus /> Add account
            </button>
            <button type="button" className="ledger-btn ledger-btn-primary" onClick={() => setShowModal(true)}>
              <FiPlus /> Add entry
            </button>
          </div>
        </div>

        <div className="ledger-kpi-grid">
          <div className="ledger-kpi-card">
            <p className="ledger-kpi-label">Accounts</p>
            <p className="ledger-kpi-value">{accounts.length}</p>
          </div>
          <div className="ledger-kpi-card">
            <p className="ledger-kpi-label">Opening</p>
            <p className="ledger-kpi-value">{formatMoney(totals.opening)}</p>
          </div>
          <div className="ledger-kpi-card">
            <p className="ledger-kpi-label">Current</p>
            <p className="ledger-kpi-value">{formatMoney(totals.current)}</p>
          </div>
          <div className="ledger-kpi-card">
            <p className="ledger-kpi-label">Net change</p>
            <p className={`ledger-kpi-value ${totals.movement >= 0 ? "is-up" : "is-down"}`}>
              {totals.movement === 0
                ? formatMoney(0)
                : `${totals.movement > 0 ? "Increased" : "Decreased"} ${formatMoney(Math.abs(totals.movement))}`}
            </p>
          </div>
        </div>

        <LedgerHeader
          accounts={accounts}
          selectedAccount={selectedAccount}
          onAccountChange={setSelectedAccount}
          onAddClick={openAddAccount}
          onEditAccount={handleEditAccount}
          onDeleteAccount={handleDeleteAccount}
          onRefresh={handleRefreshSummary}
          isRefreshing={isRefreshingSummary}
          onDownloadPdf={downloadAccountSummaryPdf}
          onDownloadExcel={downloadLedgerExcelFile}
        />

        <section className="ledger-panel ledger-panel-entries">
          <div className="ledger-panel-head">
            <div>
              <h2>Entries</h2>
              <p>
                {totalCount > 0 ? `${totalCount} recorded` : "Filter and export ledger activity"}
              </p>
            </div>
            <div className="ledger-panel-actions">
              <button type="button" className="ledger-btn ledger-btn-primary" onClick={() => setShowModal(true)}>
                <FiPlus /> Add entry
              </button>
              <button type="button" className="ledger-btn ledger-btn-ghost" onClick={handleDownloadCSV}>
                <FiDownload /> CSV
              </button>
              <button type="button" className="ledger-btn ledger-btn-ghost" onClick={downloadLedgerExcelFile}>
                <FiDownload /> Excel
              </button>
              {(pdfRows.length > 0 || summaryPdfRows.length > 0) && (
                <button
                  type="button"
                  className="ledger-btn ledger-btn-ghost"
                  onClick={async () => {
                    const { default: Mypdf } = await import("../components/PDF/Mypdf");
                    await downloadReactPdf(
                      <Mypdf
                        heading="Ledger"
                        companyData={user?.results?.userCompany || []}
                        orientation="landscape"
                        sections={[
                          {
                            heading: "Account summary",
                            tableHeaders: summaryPdfHeaders,
                            tableData: summaryPdfRows,
                          },
                          {
                            heading: "Ledger Entries",
                            tableHeaders: pdfHeaders,
                            tableData: pdfRows,
                          },
                        ]}
                      />,
                      `Ledger_${new Date().toISOString().slice(0, 10)}.pdf`
                    );
                  }}
                >
                  <FiDownload /> PDF
                </button>
              )}
            </div>
          </div>
          <div className="ledger-panel-filters">
            <FilterBar
              filters={filters}
              setFilters={setFilters}
              categories={categories}
              groups={groups}
              accounts={accounts}
            />
          </div>
          <div className="ledger-panel-body">
            <LedgerTable
              entries={entries}
              accounts={accounts}
              entrySummaries={entrySummaries}
            />
          </div>
        </section>
      </div>

      {showModal && (
        <AddEntryModal
          onClose={() => setShowModal(false)}
          accounts={accounts}
        />
      )}

      {showAccountModal && (
        <AddAccountModal
          onClose={handleCloseAccountModal}
          onSuccess={handleAccountModalSuccess}
          account={editingAccount}
        />
      )}
    </div>
  );
};

export default LedgerPage;
