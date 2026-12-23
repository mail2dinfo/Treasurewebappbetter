import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useUserContext } from './user_context';
import { API_BASE_URL, readApiResponse } from '../utils/apiConfig';
import { isChitHighlightsHomePath, subscribeChitRoute } from '../utils/chitFetchPriority';
import { useCompanyLiveEvents } from './companyLiveEvents_context';

const ChitHomeContext = createContext(null);

export const ChitHomeProvider = ({ children }) => {
  const { user } = useUserContext();
  const token = user?.results?.token;
  const [summary, setSummary] = useState(null);
  const [groupsPayload, setGroupsPayload] = useState(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const inflightRef = useRef(null);
  const hasLoadedRef = useRef(false);
  const staleRef = useRef(false);
  const lastLoadedAtRef = useRef(0);

  const fetchHomeBootstrap = useCallback(async (options = {}) => {
    if (!token) return null;
    if (inflightRef.current && !options.force) return inflightRef.current;

    const request = (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/chit-fund/home-bootstrap`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.status === 404) {
          setUnavailable(true);
          setHasLoaded(true);
          hasLoadedRef.current = true;
          return null;
        }
        if (!response.ok) {
          throw new Error('Failed to load home summary');
        }
        const data = await readApiResponse(response);
        const results = data?.results || {};
        setSummary({
          subscriberCount: Number(results.subscriberCount || 0),
          receivableDue: Number(results.receivableDue || 0),
          payableDue: Number(results.payableDue || 0),
          ledgerBalance: Number(results.ledgerBalance || 0),
        });
        setGroupsPayload({
          groups: results.groups || [],
          earnedPremium: results.earnedPremium || [],
        });
        setUnavailable(false);
        setHasLoaded(true);
        hasLoadedRef.current = true;
        staleRef.current = false;
        lastLoadedAtRef.current = Date.now();
        return results;
      } catch (error) {
        if (!options.silent) {
          console.error('Home bootstrap failed:', error);
        }
        setUnavailable(true);
        setHasLoaded(true);
        hasLoadedRef.current = true;
        return null;
      } finally {
        inflightRef.current = null;
      }
    })();

    inflightRef.current = request;
    return request;
  }, [token]);

  const fetchHomeBootstrapRef = useRef(fetchHomeBootstrap);
  fetchHomeBootstrapRef.current = fetchHomeBootstrap;

  useCompanyLiveEvents((event) => {
    if (!isChitHighlightsHomePath()) {
      staleRef.current = true;
      return;
    }
    if (
      event?.action === "focus-refetch"
      && Date.now() - lastLoadedAtRef.current < 20000
    ) {
      return;
    }
    fetchHomeBootstrapRef.current?.({ silent: true, force: true });
  }, Boolean(token));

  useEffect(() => {
    if (!token) {
      setSummary(null);
      setGroupsPayload(null);
      setHasLoaded(false);
      setUnavailable(false);
      hasLoadedRef.current = false;
      staleRef.current = false;
      lastLoadedAtRef.current = 0;
      return undefined;
    }

    const loadIfNeeded = () => {
      if (!isChitHighlightsHomePath()) return;
      if (!hasLoadedRef.current || staleRef.current) {
        fetchHomeBootstrap({ silent: true, force: staleRef.current });
      }
    };

    loadIfNeeded();
    return subscribeChitRoute(loadIfNeeded);
  }, [token, fetchHomeBootstrap]);

  const value = useMemo(() => ({
    summary,
    groupsPayload,
    hasLoaded,
    unavailable,
    fetchHomeBootstrap,
  }), [summary, groupsPayload, hasLoaded, unavailable, fetchHomeBootstrap]);

  return (
    <ChitHomeContext.Provider value={value}>
      {children}
    </ChitHomeContext.Provider>
  );
};

export const useChitHomeContext = () => useContext(ChitHomeContext);
