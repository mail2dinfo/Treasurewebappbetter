const xmlEscape = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const excelCell = (value, type = "String") => {
  if (type === "Number" && value !== "" && value != null && !Number.isNaN(Number(value))) {
    return `<Cell><Data ss:Type="Number">${Number(value)}</Data></Cell>`;
  }
  return `<Cell><Data ss:Type="String">${xmlEscape(value)}</Data></Cell>`;
};

const excelRow = (values, types = []) =>
  `<Row>${values.map((value, index) => excelCell(value, types[index] || "String")).join("")}</Row>`;

const worksheetXml = (name, headers, rows, types = []) => `
  <Worksheet ss:Name="${xmlEscape(name)}">
    <Table>
      ${excelRow(headers)}
      ${rows.map((row) => excelRow(row, types)).join("")}
    </Table>
  </Worksheet>`;

export const downloadLedgerExcel = ({
  accounts = [],
  entries = [],
  entrySummaries,
  resolveEntryAccountSummary,
  filename = "ledger.xls",
} = {}) => {
  const summaryStatus = (opening, current) => {
    if (current > opening) return "Profit";
    if (current < opening) return "Loss";
    return "Break-even";
  };

  const summaryRows = (accounts || []).map((account) => {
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

  const totalOpening = summaryRows.reduce((sum, row) => sum + Number(row[1] || 0), 0);
  const totalCurrent = summaryRows.reduce((sum, row) => sum + Number(row[2] || 0), 0);
  if (summaryRows.length) {
    summaryRows.push(["Total", totalOpening, totalCurrent, Math.abs(totalOpening - totalCurrent), ""]);
  }

  const entryRows = (entries || []).map((entry) => {
    const summary = resolveEntryAccountSummary
      ? resolveEntryAccountSummary(entry, accounts, entrySummaries)
      : {};
    return [
      entry.transacted_date || "",
      entry.receipt_id || entry.payment_id || "",
      entry.account?.account_name || "",
      entry.description || "",
      Number(entry.amount || 0),
      entry.entry_type || "",
      entry.category || "",
      summary.entries_label || "",
      summary.opening_balance ?? "",
      summary.credits ?? "",
      summary.debits ?? "",
      summary.current_balance ?? "",
      summary.diff ?? "",
      summary.status || "",
    ];
  });

  const workbook = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  ${worksheetXml(
    "Account summary",
    ["Account name", "Opening", "Current", "Diff", "Status"],
    summaryRows,
    ["String", "Number", "Number", "Number", "String"]
  )}
  ${worksheetXml(
    "Ledger entries",
    [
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
    ],
    entryRows,
    [
      "String",
      "String",
      "String",
      "String",
      "Number",
      "String",
      "String",
      "String",
      "Number",
      "Number",
      "Number",
      "Number",
      "Number",
      "String",
    ]
  )}
</Workbook>`;

  const blob = new Blob([workbook], { type: "application/vnd.ms-excel" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
