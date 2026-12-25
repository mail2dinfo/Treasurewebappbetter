import React, { useState, useEffect, useCallback } from 'react';
import { YourDue } from '../components';
import { useParams } from 'react-router-dom';
import { API_BASE_URL } from '../utils/apiConfig';
import { useUserContext } from '../context/user_context';
import { useGroupDetailsContext } from '../context/group_context';
import Loading from '../components/Loading';

const toAmount = (value) => {
  if (value === '' || value === null || value === undefined) return 0;
  const num = Number(value);
  return Number.isNaN(num) ? 0 : num;
};

const UserDue = () => {
  const { groupId } = useParams();
  const { user, isLoading, setIsLoading } = useUserContext();
  const { data: groupDetailsData, fetchGroups } = useGroupDetailsContext();
  const [data, setData] = useState([]);
  const [GroupWiseOverallUserDuedata, setGroupWiseOverallUserDuedata] = useState({
    group_id: '',
    total_supposed_to_pay: 0,
    total_paid_amount: 0,
    total_outstanding_balance: 0,
  });

  const fetchYourDueData = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setIsLoading(true);
      const apiUrl = `${API_BASE_URL}/groups/${groupId}/your-due`;

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${user?.results?.token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) throw new Error('Failed to fetch groups');

      const fetchedData = await response.json();
      setData(fetchedData);

      const firstGroup = fetchedData.results.groupWiseResult[0];
      if (firstGroup) {
        setGroupWiseOverallUserDuedata({
          group_id: firstGroup.group_id || '',
          total_supposed_to_pay: toAmount(firstGroup.total_supposed_to_pay),
          total_paid_amount: toAmount(firstGroup.total_paid_amount),
          total_outstanding_balance: toAmount(firstGroup.total_outstanding_balance),
        });
      } else {
        setGroupWiseOverallUserDuedata({
          group_id: '',
          total_supposed_to_pay: 0,
          total_paid_amount: 0,
          total_outstanding_balance: 0,
        });
      }
    } catch (error) {
      console.error('Error fetching groups:', error);
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [groupId, setIsLoading, user?.results?.token]);

  useEffect(() => {
    if (groupId) {
      fetchGroups(groupId);
    }
    fetchYourDueData();
  }, [groupId, fetchGroups, fetchYourDueData]);

  if (isLoading) {
    return (
      <>
        <Loading />
        <div className="placeholder" style={{ height: '50vh' }}></div>
      </>
    );
  }

  return (
    <YourDue
      data={data}
      GroupWiseOverallUserDuedata={GroupWiseOverallUserDuedata}
      groupDetailsData={groupDetailsData}
      onPaymentRolledBack={() => fetchYourDueData({ silent: true })}
    />
  );
};

export default UserDue;
