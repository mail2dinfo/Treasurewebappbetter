import { createContext, useContext, useReducer, useCallback, useEffect } from 'react';
import { API_BASE_URL } from '../utils/apiConfig';
import { useUserContext } from './user_context';
import { chitPathNeeds, subscribeChitRoute } from '../utils/chitFetchPriority';

// 1. Create Context
const CompanySubscriberContext = createContext(null);

// 2. Context Hook
export const useCompanySubscriberContext = () => {
  const context = useContext(CompanySubscriberContext);

  if (!context) {
    console.error('useCompanySubscriberContext: Context is undefined! This means the component is not wrapped in CompanySubscriberProvider');
    throw new Error('useCompanySubscriberContext must be used within a CompanySubscriberProvider');
  }

  return context;
};

// 3. Initial State
const initialState = {
  companySubscribers: [],
  isLoading: false,
  error: null,
};

// 4. Enhanced Reducer
const reducer = (state, action) => {
  switch (action.type) {
    case 'FETCH_START':
      return { ...state, isLoading: true, error: null };
    case 'FETCH_SUCCESS':
      return {
        ...state,
        isLoading: false,
        companySubscribers: action.payload,
        error: null,
      };
    case 'FETCH_ERROR':
      return { ...state, isLoading: false, error: action.payload };
    case 'ADD_COMPANY_SUBSCRIBER':
      return {
        ...state,
        companySubscribers: [action.payload, ...state.companySubscribers],
      };
    case 'REMOVE_COMPANY_SUBSCRIBER':
      return {
        ...state,
        companySubscribers: state.companySubscribers.filter(
          (subscriber) => subscriber.id !== action.payload
        ),
      };
    default:
      return state;
  }
};

// 5. Provider Component
export const CompanySubscriberProvider = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { user } = useUserContext();

  const fetchCompanySubscribers = useCallback(async () => {
    if (!user?.results?.token) return;

    dispatch({ type: 'FETCH_START' });

    try {
      const res = await fetch(`${API_BASE_URL}/subscribers/all`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${user.results.token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!res.ok) throw new Error('Failed to fetch company subscribers');
      const data = await res.json();
      const uniqueSubscribers = [];
      const seenIds = new Set();
      (data?.results || []).forEach((row) => {
        const id = String(row?.id || row?.subscriber_user_id || row?.subscriberId || '');
        if (!id || seenIds.has(id)) return;
        seenIds.add(id);
        uniqueSubscribers.push(row);
      });
      dispatch({ type: 'FETCH_SUCCESS', payload: uniqueSubscribers });
    } catch (err) {
      console.error('Error fetching company subscribers:', err.message);
      dispatch({ type: 'FETCH_ERROR', payload: err.message });
    }
  }, [user]);

  useEffect(() => {
    if (!user?.results?.token) return undefined;
    const loadIfNeeded = () => {
      if (chitPathNeeds().subscribers && state.companySubscribers.length === 0) {
        fetchCompanySubscribers();
      }
    };
    loadIfNeeded();
    return subscribeChitRoute(loadIfNeeded);
  }, [user, fetchCompanySubscribers, state.companySubscribers.length]);


  const contextValue = {
    companySubscribers: state.companySubscribers,
    isLoading: state.isLoading,
    error: state.error,
    fetchCompanySubscribers,
    dispatch,
  };

  return (
    <CompanySubscriberContext.Provider value={contextValue}>
      {children}
    </CompanySubscriberContext.Provider>
  );
};
