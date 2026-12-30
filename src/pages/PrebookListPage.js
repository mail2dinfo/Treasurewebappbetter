import { useEffect, useMemo, useState } from 'react';
import { useHistory, useLocation } from 'react-router-dom';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { FiArrowLeft, FiDownload, FiSearch } from 'react-icons/fi';
import { useUserContext } from '../context/user_context';
import { API_BASE_URL } from '../utils/apiConfig';
import { getChitBasePath } from '../utils/chitBasePath';
import Loading from '../components/Loading';

const PAGE_SIZE_OPTIONS = [10, 20, 50];
const STATUS_CARDS = [
  { key: 'PREBOOKED', label: 'Prebooked' },
  { key: 'RESERVED', label: 'Reserved' },
  { key: 'NOT_AVAILABLE', label: 'Not available' },
];

const toISODate = (value) => {
  if (!value) return '';
  const raw = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const toMonthKey = (value) => toISODate(value).slice(0, 7);

const formatDisplayMonth = (value) => {
  const iso = toISODate(value);
  if (!iso) return '—';
  const [year, month] = iso.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
  });
};

const statusLabel = (status) => {
  const key = String(status || '').toUpperCase();
  if (key === 'PREBOOKED') return 'Prebooked';
  if (key === 'RESERVED') return 'Reserved';
  if (key === 'NOT_AVAILABLE') return 'Not available';
  return status || '—';
};

const formatMoney = (value) =>
  `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const rowAmount = (row) => Number(row?.prize_amount ?? row?.payable_amount ?? row?.amount ?? 0) || 0;

const PrebookListPage = () => {
  const history = useHistory();
  const location = useLocation();
  const { user } = useUserContext();
  const basePath = getChitBasePath(location.pathname);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [groupNames, setGroupNames] = useState([]);
  const [dueFilter, setDueFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [pdfDownloading, setPdfDownloading] = useState(false);

  useEffect(() => {
    const load = async () => {
      if (!user?.results?.token) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE_URL}/flexible-prebookings`, {
          headers: { Authorization: `Bearer ${user.results.token}` },
        });
        const body = await res.json();
        if (!res.ok || body.error) throw new Error(body.message || 'Failed to load prebook list');
        const nextRows = body.results?.rows || body.rows || [];
        setRows(nextRows);

        const names = new Set(nextRows.map((row) => row.group_name).filter(Boolean));
        try {
          const groupsRes = await fetch(`${API_BASE_URL}/users/groups`, {
            headers: { Authorization: `Bearer ${user.results.token}` },
          });
          const groupsBody = await groupsRes.json();
          (groupsBody.results?.groups || []).forEach((group) => {
            if (String(group.type || '').toUpperCase() === 'FLEXIBLE' && group.group_name) {
              names.add(group.group_name);
            }
          });
        } catch (groupError) {
          console.error(groupError);
        }
        setGroupNames([...names].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true })));
      } catch (error) {
        toast.error(error.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user?.results?.token]);

  const rowsForStatusTotals = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesQuery = !q || String(row.group_name || '').toLowerCase().includes(q);
      const matchesGroup = !groupFilter || row.group_name === groupFilter;
      const matchesDue = !dueFilter || String(row.due_number) === String(dueFilter);
      const matchesMonth = !monthFilter || toMonthKey(row.auct_date) === monthFilter;
      return matchesQuery && matchesGroup && matchesDue && matchesMonth;
    });
  }, [rows, query, groupFilter, dueFilter, monthFilter]);

  const filteredRows = useMemo(() => {
    return rowsForStatusTotals.filter((row) => (
      !statusFilter || String(row.status || '').toUpperCase() === statusFilter
    ));
  }, [rowsForStatusTotals, statusFilter]);

  const statusTotals = useMemo(() => {
    const totals = { PREBOOKED: 0, RESERVED: 0, NOT_AVAILABLE: 0, ALL: 0 };
    rowsForStatusTotals.forEach((row) => {
      const amount = rowAmount(row);
      const key = String(row.status || '').toUpperCase();
      if (totals[key] != null) totals[key] += amount;
      totals.ALL += amount;
    });
    return totals;
  }, [rowsForStatusTotals]);

  useEffect(() => {
    setPage(1);
  }, [query, groupFilter, dueFilter, monthFilter, statusFilter, pageSize]);

  const totalItems = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = totalItems === 0 ? 0 : (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const pagedRows = filteredRows.slice(startIndex, endIndex);
  const filteredTotal = filteredRows.reduce((sum, row) => sum + rowAmount(row), 0);

  const handleDownloadPdf = async () => {
    if (!filteredRows.length || pdfDownloading) return;
    setPdfDownloading(true);
    try {
      const pdfRows = filteredRows.map((row) => ({
        group_name: row.group_name || '—',
        due_number: row.due_number || '—',
        month: formatDisplayMonth(row.auct_date),
        name: row.name || '—',
        phone: row.phone || '—',
        amount: Number(rowAmount(row)).toLocaleString('en-IN', { maximumFractionDigits: 2 }),
        status: statusLabel(row.status),
      }));
      pdfRows.push({
        group_name: 'Total',
        due_number: '',
        month: '',
        name: '',
        phone: `${filteredRows.length} records`,
        amount: Number(filteredTotal).toLocaleString('en-IN', { maximumFractionDigits: 2 }),
        status: '',
      });
      const [{ pdf }, { default: Mypdf }] = await Promise.all([
        import('@react-pdf/renderer'),
        import('../components/PDF/Mypdf'),
      ]);
      const blob = await pdf(
        <Mypdf
          tableData={pdfRows}
          tableHeaders={[
            { title: 'Group name', value: 'group_name' },
            { title: 'Due no', value: 'due_number' },
            { title: 'Month', value: 'month' },
            { title: 'Subscriber', value: 'name' },
            { title: 'Phone', value: 'phone' },
            { title: 'Amount', value: 'amount' },
            { title: 'Status', value: 'status' },
          ]}
          heading="Prebook List"
          companyData={user?.results?.userCompany || []}
          groupName={groupFilter}
        />
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `PrebookList_${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error('Prebook List PDF download failed:', error);
      toast.error(error?.message || 'Could not download PDF. Please try again.');
    } finally {
      setPdfDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <Loading />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-3 md:p-6">
      <div className="max-w-6xl mx-auto space-y-4">
        <button
          type="button"
          onClick={() => history.push(`${basePath}/groups`)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-red-700"
        >
          <FiArrowLeft /> Back to groups
        </button>

        <div className="bg-white border border-red-100 rounded-2xl shadow-lg overflow-hidden">
          <div className="bg-gradient-to-r from-red-600 to-red-700 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-bold text-white">Prebook List</h1>
              <p className="text-xs text-red-100">Group name, due number, month, subscriber, phone, and amount.</p>
            </div>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={!filteredRows.length || pdfDownloading}
              className="inline-flex items-center gap-2 px-3 py-2 bg-white text-red-700 rounded-lg hover:bg-red-50 transition-colors font-semibold disabled:opacity-50"
              title="Download PDF"
            >
              <FiDownload className="w-4 h-4" />
              {pdfDownloading ? 'Preparing…' : 'Download PDF'}
            </button>
          </div>

          <div className="p-4 space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {STATUS_CARDS.map((card) => (
                <div key={card.key} className="rounded-xl border border-red-100 bg-red-50 px-3 py-2">
                  <div className="text-xs font-semibold text-red-700">{card.label}</div>
                  <div className="text-base font-bold text-gray-900">{formatMoney(statusTotals[card.key])}</div>
                </div>
              ))}
              <div className="rounded-xl border border-red-200 bg-white px-3 py-2">
                <div className="text-xs font-semibold text-gray-600">Total</div>
                <div className="text-base font-bold text-red-700">{formatMoney(statusTotals.ALL)}</div>
              </div>
            </div>

            <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1">
              <div className="relative w-40 shrink-0">
                <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 w-3.5 h-3.5" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Group name"
                  className="w-full pl-8 pr-2 py-1.5 text-sm border border-gray-300 rounded-lg"
                />
              </div>
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className="w-44 shrink-0 px-2 py-1.5 text-sm border border-gray-300 rounded-lg bg-white"
              >
                <option value="">All groups</option>
                {groupNames.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                value={dueFilter}
                onChange={(e) => setDueFilter(e.target.value)}
                placeholder="Due no"
                className="w-24 shrink-0 px-2 py-1.5 text-sm border border-gray-300 rounded-lg"
              />
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="w-40 shrink-0 px-2 py-1.5 text-sm border border-gray-300 rounded-lg"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-36 shrink-0 px-2 py-1.5 text-sm border border-gray-300 rounded-lg bg-white"
              >
                <option value="">All statuses</option>
                <option value="PREBOOKED">Prebooked</option>
                <option value="RESERVED">Reserved</option>
                <option value="NOT_AVAILABLE">Not available</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setGroupFilter('');
                  setDueFilter('');
                  setMonthFilter('');
                  setStatusFilter('');
                }}
                className="shrink-0 px-3 py-1.5 text-sm font-semibold text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
              >
                Clear filters
              </button>
            </div>

            <div className="overflow-x-auto border border-gray-200 rounded-xl">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-red-50 text-red-800 text-left">
                    <th className="px-3 py-2">Group name</th>
                    <th className="px-3 py-2">Due no</th>
                    <th className="px-3 py-2">Month</th>
                    <th className="px-3 py-2">Subscriber name</th>
                    <th className="px-3 py-2">Phone number</th>
                    <th className="px-3 py-2">Amount</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.length ? pagedRows.map((row) => (
                    <tr
                      key={`${row.group_id}-${row.group_subscriber_id}-${row.due_number}`}
                      className="border-t border-gray-100 hover:bg-gray-50 cursor-pointer"
                      onClick={() => history.push(`${basePath}/flexible-groups/${row.group_id}/prebooking`)}
                    >
                      <td className="px-3 py-2 font-semibold text-gray-900">{row.group_name}</td>
                      <td className="px-3 py-2">{row.due_number}</td>
                      <td className="px-3 py-2">{formatDisplayMonth(row.auct_date)}</td>
                      <td className="px-3 py-2">{row.name}</td>
                      <td className="px-3 py-2">{row.phone || '—'}</td>
                      <td className="px-3 py-2 font-semibold text-red-700">{formatMoney(rowAmount(row))}</td>
                      <td className="px-3 py-2">{statusLabel(row.status)}</td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan="7" className="px-3 py-8 text-center text-gray-500">
                        No prebook entries match these filters.
                      </td>
                    </tr>
                  )}
                </tbody>
                {pagedRows.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-red-100 bg-red-50">
                      <td colSpan="5" className="px-3 py-2 font-semibold text-gray-800">Total</td>
                      <td className="px-3 py-2 font-bold text-red-700">{formatMoney(filteredTotal)}</td>
                      <td className="px-3 py-2" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm text-gray-600">
                <span>
                  Showing <span className="font-semibold text-gray-900">{totalItems === 0 ? 0 : startIndex + 1}</span> to{' '}
                  <span className="font-semibold text-gray-900">{endIndex}</span> of{' '}
                  <span className="font-semibold text-gray-900">{totalItems}</span>
                </span>
                <div className="flex items-center gap-2">
                  <label htmlFor="prebook-page-size" className="text-sm text-gray-600">Per page</label>
                  <select
                    id="prebook-page-size"
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                  >
                    {PAGE_SIZE_OPTIONS.map((size) => (
                      <option key={size} value={size}>{size}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="min-w-[40px] h-10 px-3 rounded-lg text-sm font-semibold bg-gray-100 text-gray-700 disabled:text-gray-400"
                >
                  Prev
                </button>
                <span className="px-3 text-sm font-semibold text-gray-800">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="min-w-[40px] h-10 px-3 rounded-lg text-sm font-semibold bg-gray-100 text-gray-700 disabled:text-gray-400"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <ToastContainer position="top-right" autoClose={3000} />
    </div>
  );
};

export default PrebookListPage;
