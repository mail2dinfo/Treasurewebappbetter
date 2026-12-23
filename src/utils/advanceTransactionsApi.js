import { API_BASE_URL } from './apiConfig';

export const fetchAdvanceTransactions = async ({ token, groupId, groupSubscriberId }) => {
  if (!token || !groupId || !groupSubscriberId) return null;

  const params = new URLSearchParams({
    groupId: String(groupId),
    groupSubscriberId: String(groupSubscriberId),
  });

  const response = await fetch(
    `${API_BASE_URL}/receivables/advance-transactions?${params.toString()}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (response.status === 404) return null;
  if (!response.ok) return null;

  const data = await response.json();
  return data?.results?.advance_transactions || [];
};
