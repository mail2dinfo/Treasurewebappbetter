import { useCallback, useEffect, useMemo, useState } from 'react';
import { useHistory, useLocation, useParams } from 'react-router-dom';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { FiArrowLeft, FiPlus, FiTrash2, FiX } from 'react-icons/fi';
import { useUserContext } from '../context/user_context';
import { API_BASE_URL } from '../utils/apiConfig';
import { getChitBasePath } from '../utils/chitBasePath';
import Loading from '../components/Loading';
import { dueNumberForPayableDate } from '../utils/payableDueNumbers';

const todayISO = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const toISODate = (value) => {
  if (!value) return '';
  const raw = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const formatDisplayDate = (isoDate) => {
  const iso = toISODate(isoDate);
  if (!iso) return '—';
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
};

const formatMoney = (value) =>
  `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const statusLabel = (status) => {
  const key = String(status || '').toUpperCase();
  if (key === 'PREBOOKED') return 'Prebooked';
  if (key === 'RESERVED') return 'Reserved';
  if (key === 'NOT_AVAILABLE') return 'Not available';
  return 'Open';
};

const statusClass = (status) => {
  const key = String(status || '').toUpperCase();
  if (key === 'PREBOOKED') return 'bg-amber-100 text-amber-800';
  if (key === 'RESERVED') return 'bg-blue-100 text-blue-800';
  if (key === 'NOT_AVAILABLE') return 'bg-red-100 text-red-700';
  return 'bg-green-100 text-green-800';
};

const subscriberLabel = (s) => {
  const name = s.name || s.firstname || s.phone || 'Subscriber';
  const ticket = s.accountshare_id ? `Ticket ${s.accountshare_id}` : 'Ticket —';
  return `${name} · ${ticket}`;
};

const PrebookModal = ({
  open,
  dueNumber,
  members,
  usedSubscriberIds,
  existingEntries,
  saving,
  onClose,
  onSubmit,
}) => {
  const [auctDate, setAuctDate] = useState(todayISO());
  const [groupSubscriberId, setGroupSubscriberId] = useState('');
  const [prizeAmount, setPrizeAmount] = useState('');
  const [confirming, setConfirming] = useState(false);

  const availableMembers = (members || []).filter(
    (member) => !usedSubscriberIds.has(String(member.group_subscriber_id))
  );

  useEffect(() => {
    if (!open) return;
    setAuctDate(todayISO());
    setGroupSubscriberId('');
    setPrizeAmount('');
    setConfirming(false);
  }, [open, dueNumber]);

  if (!open) return null;

  const selected = availableMembers.find(
    (member) => String(member.group_subscriber_id) === String(groupSubscriberId)
  );
  const prizeNum = Number(prizeAmount) || 0;
  const sameDateDue = dueNumberForPayableDate(existingEntries, auctDate);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!auctDate) return toast.error('Enter date');
    if (!groupSubscriberId) return toast.error('Choose subscriber');
    if (prizeNum <= 0) return toast.error('Enter prize amount');
    setConfirming(true);
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[95vh] overflow-y-auto shadow-2xl">
        <div className="bg-gradient-to-r from-red-600 to-red-700 px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">
            {confirming ? 'Confirm prebooking' : `Prebook Due ${dueNumber}`}
          </h2>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white p-2">
            <FiX className="w-5 h-5" />
          </button>
        </div>
        {confirming ? (
          <div className="p-6 space-y-4">
            <p className="text-sm text-gray-600">Save this prebooking for the subscriber below.</p>
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-gray-500">Date</span><span className="font-semibold">{formatDisplayDate(auctDate)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Due number</span><span className="font-semibold">{dueNumber}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Subscriber</span><span className="font-semibold">{selected?.name || selected?.firstname}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Phone</span><span className="font-semibold">{selected?.phone || '—'}</span></div>
              <div className="flex justify-between border-t pt-2"><span className="text-gray-500">Prize amount</span><span className="font-extrabold text-red-800">{formatMoney(prizeNum)}</span></div>
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setConfirming(false)} className="flex-1 px-4 py-3 bg-gray-100 rounded-lg">Back</button>
              <button
                type="button"
                disabled={saving}
                onClick={() => onSubmit({
                  auct_date: auctDate,
                  group_subscriber_id: groupSubscriberId,
                  customer_amount: prizeNum,
                  due_number: dueNumber,
                })}
                className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save prebooking'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
              <input
                type="date"
                value={auctDate}
                onChange={(e) => setAuctDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                required
              />
              {sameDateDue ? (
                <p className="text-xs text-gray-500 mt-1">This date already uses Due {sameDateDue} on another booking.</p>
              ) : null}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Subscriber *</label>
              {availableMembers.length ? (
                <select
                  value={groupSubscriberId}
                  onChange={(e) => setGroupSubscriberId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
                  required
                >
                  <option value="">Choose subscriber</option>
                  {availableMembers.map((member) => (
                    <option key={member.group_subscriber_id} value={member.group_subscriber_id}>
                      {subscriberLabel(member)}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  All subscribers already have a prebooking or prize.
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Prize amount *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={prizeAmount}
                onChange={(e) => setPrizeAmount(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                required
              />
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={onClose} className="flex-1 px-4 py-3 bg-gray-100 rounded-lg">Cancel</button>
              <button
                type="submit"
                disabled={saving || !availableMembers.length}
                className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg disabled:opacity-50"
              >
                Continue
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

const FlexiblePrebookingPage = () => {
  const { groupId } = useParams();
  const history = useHistory();
  const location = useLocation();
  const { user } = useUserContext();
  const basePath = getChitBasePath(location.pathname);
  const [board, setBoard] = useState(null);
  const [groupName, setGroupName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [prebookDue, setPrebookDue] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const authHeaders = {
    Authorization: `Bearer ${user?.results?.token}`,
    'Content-Type': 'application/json',
  };

  const loadBoard = useCallback(async () => {
    if (!groupId || !user?.results?.token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/flexible-groups/${groupId}/prebookings`, {
        headers: { Authorization: `Bearer ${user.results.token}` },
      });
      const body = await res.json();
      if (!res.ok || body.error) throw new Error(body.message || 'Failed to load prebookings');
      setBoard(body.results || body);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [groupId, user?.results?.token]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  useEffect(() => {
    if (!groupId || !user?.results?.token) return undefined;
    let cancelled = false;
    const loadGroupName = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/users/groups/${groupId}`, {
          headers: { Authorization: `Bearer ${user.results.token}` },
        });
        const body = await res.json();
        if (!cancelled && res.ok && !body.error) {
          setGroupName(body?.results?.groupName || '');
        }
      } catch (error) {
        console.error(error);
      }
    };
    loadGroupName();
    return () => {
      cancelled = true;
    };
  }, [groupId, user?.results?.token]);

  const usedSubscriberIds = useMemo(() => {
    const ids = new Set();
    (board?.prebookings || []).forEach((row) => {
      if (row.group_subscriber_id) ids.add(String(row.group_subscriber_id));
    });
    (board?.payables || []).forEach((row) => {
      if (row.group_subscriber_id) ids.add(String(row.group_subscriber_id));
    });
    return ids;
  }, [board]);

  const existingEntries = useMemo(
    () => (board?.prebookings || []).map((row) => ({
      ...row,
      due_number: row.due_number,
      auct_date: row.auct_date,
    })),
    [board]
  );

  const savePrebooking = async (payload) => {
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE_URL}/flexible-groups/${groupId}/prebookings`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok || body.error) throw new Error(body.message || 'Failed to save prebooking');
      toast.success(body.message || 'Prebooking saved');
      setPrebookDue(null);
      await loadBoard();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const removePrebooking = async (entry) => {
    if (!entry?.id) return;
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE_URL}/flexible-groups/${groupId}/prebookings/${entry.id}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      const body = await res.json();
      if (!res.ok || body.error) throw new Error(body.message || 'Failed to remove prebooking');
      toast.success(body.message || 'Prebooking removed');
      await loadBoard();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmPrebooking = async () => {
    if (!confirmTarget?.id) return;
    setSaving(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/flexible-groups/${groupId}/prebookings/${confirmTarget.id}/confirm`,
        { method: 'POST', headers: authHeaders }
      );
      const body = await res.json();
      if (!res.ok || body.error) throw new Error(body.message || 'Failed to confirm prebooking');
      toast.success(body.message || 'Payable added');
      setConfirmTarget(null);
      await loadBoard();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading && !board) {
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
          onClick={() => history.push(`${basePath}/flexible-groups/${groupId}`)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-red-700"
        >
          <FiArrowLeft /> Back to group
        </button>

        <div className="bg-white border border-red-100 rounded-2xl shadow-lg overflow-hidden">
          <div className="bg-gradient-to-r from-red-600 to-red-700 px-4 py-3">
            <h1 className="text-lg font-bold text-white">Prebooking</h1>
            <p className="text-sm font-semibold text-white mt-1">
              Group Name : {groupName || '—'}
            </p>
            <p className="text-xs text-red-100">
              {board?.slot_count || 0} dues. Prebook, confirm, then collect payment. The same due can have more than one subscriber.
            </p>
          </div>
          <div className="p-4 space-y-3">
            {(board?.dues || []).map((due) => (
              <div key={due.due_number} className="rounded-xl border border-gray-200 overflow-hidden">
                <div className="flex items-center justify-between gap-3 bg-gray-50 px-4 py-3">
                  <div>
                    <p className="font-bold text-gray-900">Due {due.due_number}</p>
                    <p className="text-xs text-gray-500">
                      {due.entries?.length ? `${due.entries.length} subscriber${due.entries.length === 1 ? '' : 's'}` : 'Open'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrebookDue(due.due_number)}
                    className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-lg text-sm font-semibold"
                  >
                    <FiPlus size={14} />
                    Prebook
                  </button>
                </div>
                {due.entries?.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-gray-500">
                          <th className="px-4 py-2">Date</th>
                          <th className="px-4 py-2">Subscriber</th>
                          <th className="px-4 py-2">Phone</th>
                          <th className="px-4 py-2">Prize</th>
                          <th className="px-4 py-2">Status</th>
                          <th className="px-4 py-2 text-right"> </th>
                        </tr>
                      </thead>
                      <tbody>
                        {due.entries.map((entry) => (
                          <tr key={`${due.due_number}-${entry.group_subscriber_id}`} className="border-t border-gray-100">
                            <td className="px-4 py-2">{formatDisplayDate(entry.auct_date)}</td>
                            <td className="px-4 py-2 font-semibold">{entry.name}</td>
                            <td className="px-4 py-2">{entry.phone || '—'}</td>
                            <td className="px-4 py-2 font-semibold text-red-700">{formatMoney(entry.prize_amount)}</td>
                            <td className="px-4 py-2">
                              <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${statusClass(entry.status)}`}>
                                {statusLabel(entry.status)}
                              </span>
                            </td>
                            <td className="px-4 py-2 text-right whitespace-nowrap">
                              {entry.status === 'PREBOOKED' && entry.id && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmTarget(entry)}
                                    className="mr-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 px-2 py-1 rounded-lg"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => removePrebooking(entry)}
                                    className="inline-flex items-center gap-1 text-red-600 hover:bg-red-50 px-2 py-1 rounded-lg text-xs font-semibold"
                                  >
                                    <FiTrash2 /> Remove
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="px-4 py-3 text-sm text-gray-500">Open. Ready to prebook.</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <PrebookModal
        open={!!prebookDue}
        dueNumber={prebookDue}
        members={board?.members || []}
        usedSubscriberIds={usedSubscriberIds}
        existingEntries={existingEntries}
        saving={saving}
        onClose={() => setPrebookDue(null)}
        onSubmit={savePrebooking}
      />

      {confirmTarget && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl">
            <div className="bg-gradient-to-r from-red-600 to-red-700 px-6 py-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Confirm payable</h2>
              <button type="button" onClick={() => setConfirmTarget(null)} className="text-white/80 hover:text-white p-2">
                <FiX className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-gray-600">
                Confirm this prebooking to create the payable. It will wait for payment.
              </p>
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-gray-500">Date</span><span className="font-semibold">{formatDisplayDate(confirmTarget.auct_date)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Due number</span><span className="font-semibold">{confirmTarget.due_number}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Subscriber</span><span className="font-semibold">{confirmTarget.name}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Phone</span><span className="font-semibold">{confirmTarget.phone || '—'}</span></div>
                <div className="flex justify-between border-t pt-2"><span className="text-gray-500">Prize amount</span><span className="font-extrabold text-red-800">{formatMoney(confirmTarget.prize_amount)}</span></div>
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setConfirmTarget(null)} className="flex-1 px-4 py-3 bg-gray-100 rounded-lg">Back</button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={confirmPrebooking}
                  className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg disabled:opacity-50"
                >
                  {saving ? 'Processing…' : 'Confirm'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ToastContainer position="top-right" autoClose={3000} />
    </div>
  );
};

export default FlexiblePrebookingPage;
