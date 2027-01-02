import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { API_BASE_URL, readApiResponse } from '../utils/apiConfig';
import { useUserContext } from '../context/user_context';

const toMoney = (value) => Math.max(0, Number(value || 0));

const formatCurrency = (value) => `₹${toMoney(value).toLocaleString('en-IN')}`;

const employeeRowsFrom = (payload) => {
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.results?.employees)) return payload.results.employees;
  return [];
};

const hasHighlightTotals = (collector) =>
  collector
  && Object.prototype.hasOwnProperty.call(collector, 'collected')
  && Object.prototype.hasOwnProperty.call(collector, 'pending')
  && (
    Object.prototype.hasOwnProperty.call(collector, 'totalAmount')
    || Object.prototype.hasOwnProperty.call(collector, 'total')
  )
  && Number(collector.collected) >= 0
  && Number(collector.pending) >= 0;

const normalizeCollector = (collector) => ({
  id: collector.id,
  name: collector.name || 'Collector',
  total: toMoney(collector.totalAmount ?? collector.total),
  collected: toMoney(collector.collected),
  pending: toMoney(collector.pending ?? collector.amount),
  subscriberCount: Number(collector.subscriberCount || 0),
});

const fetchCollectorReceivableSummary = async (token, collector) => {
  const response = await fetch(`${API_BASE_URL}/collector-area/${collector.id}/receivables`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await readApiResponse(response);
  const summary = data?.results?.summary || {};
  const pendingRows = (data?.results?.receivables || []).filter(
    (row) => Number(row.rbdue || 0) > 0
  );
  const pendingFromRows = pendingRows.reduce((sum, row) => sum + Number(row.rbdue || 0), 0);
  return {
    id: collector.id,
    name: collector.name || 'Collector',
    total: toMoney(summary.totalAmount),
    collected: toMoney(summary.collected),
    pending: pendingRows.length ? pendingFromRows : toMoney(summary.pending),
    subscriberCount: pendingRows.length,
  };
};

const loadCollectorsFromEmployees = async (token) => {
  const employeesResponse = await fetch(`${API_BASE_URL}/employee/all`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const employeeData = await readApiResponse(employeesResponse);
  const collectors = employeeRowsFrom(employeeData).filter(
    (employee) => String(employee.role || '').toUpperCase() === 'COLLECTOR'
  );
  return Promise.all(collectors.map((collector) => fetchCollectorReceivableSummary(token, collector)));
};

const CollectorHighlights = () => {
  const { user } = useUserContext();
  const token = user?.results?.token;
  const [collectors, setCollectors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const loadHighlights = async () => {
      if (!token) {
        setCollectors([]);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError('');

      try {
        let rows = [];
        try {
          const summaryResponse = await fetch(
            `${API_BASE_URL}/collector-area/company-receivable-summary`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (summaryResponse.ok) {
            const summaryData = await readApiResponse(summaryResponse);
            const summaryCollectors = summaryData?.results?.collectors || [];
            if (summaryCollectors.length === 0 || summaryCollectors.every(hasHighlightTotals)) {
              rows = summaryCollectors.map(normalizeCollector);
            } else {
              rows = await Promise.all(
                summaryCollectors.map(async (collector) => {
                  try {
                    return await fetchCollectorReceivableSummary(token, collector);
                  } catch (collectorError) {
                    return normalizeCollector(collector);
                  }
                })
              );
            }
          }
        } catch (summaryError) {
          rows = [];
        }

        if (!rows.length) {
          rows = await loadCollectorsFromEmployees(token);
        }

        if (!cancelled) {
          setCollectors(rows.sort((left, right) => right.pending - left.pending || right.collected - left.collected));
        }
      } catch (loadError) {
        if (!cancelled) {
          setCollectors([]);
          setError(loadError.message || 'Unable to load collector highlights');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadHighlights();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const grandTotal = collectors.reduce((sum, collector) => sum + collector.total, 0);
  const totalCollected = collectors.reduce((sum, collector) => sum + collector.collected, 0);
  const totalPending = collectors.reduce((sum, collector) => sum + collector.pending, 0);

  return (
    <div className="bg-gradient-to-r from-emerald-50 to-orange-50 rounded-xl p-6 mb-6 border border-emerald-100 pr-16 sm:pr-20">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-800">Collector Highlights</h3>
          <p className="text-sm text-gray-600">Total, collected, and pending amount for each collector</p>
        </div>
        <Users size={20} className="text-custom-red shrink-0" />
      </div>

      {isLoading ? (
        <p className="text-sm text-gray-500 text-center py-4">Loading collector collections…</p>
      ) : error ? (
        <p className="text-sm text-red-600 text-center py-4">{error}</p>
      ) : collectors.length === 0 ? (
        <p className="text-sm text-gray-500 text-center py-4">No collectors assigned yet.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
            <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
              <div className="text-2xl font-bold text-gray-900">{formatCurrency(grandTotal)}</div>
              <div className="text-sm text-gray-600">Total</div>
            </div>
            <div className="bg-white rounded-lg border border-green-100 p-4 text-center">
              <div className="text-2xl font-bold text-green-600">{formatCurrency(totalCollected)}</div>
              <div className="text-sm text-gray-600">Total Collected</div>
            </div>
            <div className="bg-white rounded-lg border border-orange-100 p-4 text-center">
              <div className="text-2xl font-bold text-orange-600">{formatCurrency(totalPending)}</div>
              <div className="text-sm text-gray-600">Total Pending</div>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="hidden sm:grid grid-cols-4 gap-3 px-4 py-2 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <span>Collector</span>
              <span className="text-right">Total</span>
              <span className="text-right">Collected</span>
              <span className="text-right">Pending</span>
            </div>
            <div className="divide-y divide-gray-100">
              {collectors.map((collector) => (
                <div key={collector.id} className="px-4 py-3 grid grid-cols-1 sm:grid-cols-4 gap-2 sm:gap-3 sm:items-center">
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 truncate">{collector.name}</p>
                    <p className="text-xs text-gray-500">
                      {collector.subscriberCount} pending due{collector.subscriberCount === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div className="flex sm:block justify-between sm:text-right">
                    <span className="sm:hidden text-sm text-gray-500">Total</span>
                    <span className="font-bold text-gray-900">{formatCurrency(collector.total)}</span>
                  </div>
                  <div className="flex sm:block justify-between sm:text-right">
                    <span className="sm:hidden text-sm text-gray-500">Collected</span>
                    <span className="font-bold text-green-600">{formatCurrency(collector.collected)}</span>
                  </div>
                  <div className="flex sm:block justify-between sm:text-right">
                    <span className="sm:hidden text-sm text-gray-500">Pending</span>
                    <span className="font-bold text-orange-600">{formatCurrency(collector.pending)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default CollectorHighlights;
