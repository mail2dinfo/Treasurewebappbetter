const toDateKey = (value) => {
  if (!value) return '';
  const raw = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const groupKeyOf = (row) => String(row?.group_id || row?.group_name || '');

export const payableDueNumbersNeedDateRank = (rows = []) => {
  const seen = new Map();
  for (const row of rows) {
    const date = toDateKey(row?.auct_date);
    const key = `${groupKeyOf(row)}|${date}`;
    const dueNumber = Number(row?.due_number);
    if (!date || !Number.isFinite(dueNumber) || dueNumber <= 0) return true;
    if (seen.has(key) && seen.get(key) !== dueNumber) return true;
    seen.set(key, dueNumber);
  }
  return false;
};

export const withPayableDueNumbersByDate = (rows = []) => {
  const datesByGroup = new Map();
  rows.forEach((row) => {
    const groupId = groupKeyOf(row);
    const date = toDateKey(row?.auct_date);
    if (!groupId || !date) return;
    if (!datesByGroup.has(groupId)) datesByGroup.set(groupId, new Set());
    datesByGroup.get(groupId).add(date);
  });

  const rankByGroupDate = new Map();
  datesByGroup.forEach((dates, groupId) => {
    [...dates].sort().forEach((date, index) => {
      rankByGroupDate.set(`${groupId}|${date}`, index + 1);
    });
  });

  return rows.map((row) => {
    const groupId = groupKeyOf(row);
    const date = toDateKey(row?.auct_date);
    const dueNumber = rankByGroupDate.get(`${groupId}|${date}`);
    return dueNumber ? { ...row, due_number: dueNumber } : row;
  });
};

export const withPayableDueNumbers = (rows = []) => (
  payableDueNumbersNeedDateRank(rows) ? withPayableDueNumbersByDate(rows) : rows
);
