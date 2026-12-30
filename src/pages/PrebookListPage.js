import { useEffect, useMemo, useState } from 'react';
import { useHistory, useLocation } from 'react-router-dom';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { FiArrowLeft, FiSearch } from 'react-icons/fi';
import { useUserContext } from '../context/user_context';
import { API_BASE_URL } from '../utils/apiConfig';
import { getChitBasePath } from '../utils/chitBasePath';
import Loading from '../components/Loading';

const PAGE_SIZE_OPTIONS = [10, 20, 50];

const toISODate = (value) => {
  if (!value) return '';
  const raw = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const formatDisplayDate = (value) => {
  const iso = toISODate(value);
  if (!iso) return '—';
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
};

const statusLabel = (status) => {
  const key = String(status || '').toUpperCase();
  if (key === 'PREBOOKED') return 'Prebooked';
  if (key === 'RESERVED') return 'Reserved';
  if (key === 'NOT_AVAILABLE') return 'Not available';
  return status || '—';
};

const PrebookListPage = () => {
  const history = useHistory();
  const location = useLocation();
  const { user } = useUserContext();
  const basePath = getChitBasePath(location.pathname);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [dueFilter, setDueFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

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
        setRows(body.results?.rows || body.rows || []);
      } catch (error) {
        toast.error(error.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user?.results?.token]);

  const groupOptions = useMemo(() => {
    const names = [...new Set(rows.map((row) => row.group_name).filter(Boolean))];
    return names.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true }));
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesQuery = !q || [
        row.group_name,
        row.name,
        row.phone,
        row.due_number,
        toISODate(row.auct_date),
      ].some((value) => String(value || '').toLowerCase().includes(q));
      const matchesGroup = !groupFilter || row.group_name === groupFilter;
      const matchesDue = !dueFilter || String(row.due_number) === String(dueFilter);
      const matchesDate = !dateFilter || toISODate(row.auct_date) === dateFilter;
      const matchesStatus = !statusFilter || String(row.status || '').toUpperCase() === statusFilter;
      return matchesQuery && matchesGroup && matchesDue && matchesDate && matchesStatus;
    });
  }, [rows, query, groupFilter, dueFilter, dateFilter, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [query, groupFilter, dueFilter, dateFilter, statusFilter, pageSize]);

  const totalItems = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = totalItems === 0 ? 0 : (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const pagedRows = filteredRows.slice(startIndex, endIndex);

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
          <div className="bg-gradient-to-r from-red-600 to-red-700 px-4 py-3">
            <h1 className="text-lg font-bold text-white">Prebook List</h1>
            <p className="text-xs text-red-100">Group name, due number, date, subscriber, and phone.</p>
          </div>

          <div className="p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
              <div className="relative xl:col-span-2">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search group, subscriber, or phone"
                  className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
              >
                <option value="">All groups</option>
                {groupOptions.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                value={dueFilter}
                onChange={(e) => setDueFilter(e.target.value)}
                placeholder="Due no"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
            </div>
            <div className="flex flex-wrap gap-3 items-center">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg bg-white"
              >
                <option value="">All statuses</option>
                <option value="PREBOOKED">Prebooked</option>
                <option value="RESERVED">Reserved</option>
                <option value="NOT_AVAILABLE">Not available</option>
              </select>
              {(query || groupFilter || dueFilter || dateFilter || statusFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setGroupFilter('');
                    setDueFilter('');
                    setDateFilter('');
                    setStatusFilter('');
                  }}
                  className="text-sm font-semibold text-red-700"
                >
                  Clear filters
                </button>
              )}
            </div>

            <div className="overflow-x-auto border border-gray-200 rounded-xl">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-red-50 text-red-800 text-left">
                    <th className="px-3 py-2">Group name</th>
                    <th className="px-3 py-2">Due no</th>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Subscriber name</th>
                    <th className="px-3 py-2">Phone number</th>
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
                      <td className="px-3 py-2">{formatDisplayDate(row.auct_date)}</td>
                      <td className="px-3 py-2">{row.name}</td>
                      <td className="px-3 py-2">{row.phone || '—'}</td>
                      <td className="px-3 py-2">{statusLabel(row.status)}</td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan="6" className="px-3 py-8 text-center text-gray-500">
                        No prebook entries match these filters.
                      </td>
                    </tr>
                  )}
                </tbody>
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
