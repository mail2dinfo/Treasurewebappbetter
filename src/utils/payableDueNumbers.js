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

const storedDueNumber = (row) => {
  const dueNumber = Number(row?.due_number);
  return Number.isFinite(dueNumber) && dueNumber > 0 ? dueNumber : 0;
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
    const stored = storedDueNumber(row);
    if (stored) return { ...row, due_number: stored };
    const groupId = groupKeyOf(row);
    const date = toDateKey(row?.auct_date);
    const dueNumber = rankByGroupDate.get(`${groupId}|${date}`);
    return dueNumber ? { ...row, due_number: dueNumber } : row;
  });
};

export const withPayableDueNumbers = (rows = []) => withPayableDueNumbersByDate(rows);

export const nextPayableDueNumber = (rows = []) => {
  const maxDue = (rows || []).reduce(
    (max, row) => Math.max(max, storedDueNumber(row)),
    0
  );
  return maxDue + 1;
};

export const dueNumberForPayableDate = (rows = [], auctDate) => {
  const date = toDateKey(auctDate);
  if (!date) return 0;
  const match = (rows || []).find(
    (row) => toDateKey(row?.auct_date) === date && storedDueNumber(row)
  );
  return match ? storedDueNumber(match) : 0;
};

export const formatPayableDueNo = (item) => {
  const dueNumber = storedDueNumber(item);
  return dueNumber ? String(dueNumber) : '—';
};
