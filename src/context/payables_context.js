import React, { createContext, useReducer, useContext, useEffect, useCallback, useRef } from "react";
import { useUserContext } from "./user_context";
import { API_BASE_URL } from "../utils/apiConfig";
import { getChitCompanyMembershipId } from "../utils/chitMembership";
import { useCompanyLiveEvents } from "./companyLiveEvents_context";
import { chitPathNeeds, subscribeChitRoute } from "../utils/chitFetchPriority";

const PayablesContext = createContext();
const FOCUS_REFETCH_MIN_MS = 20000;

const initialState = {
  payables: [],
  isLoading: false,
  hasLoaded: false,
  error: null,
};

function payablesReducer(state, action) {
  switch (action.type) {
    case "FETCH_START":
      return { ...state, isLoading: true, error: null };
    case "FETCH_SUCCESS":
      return { ...state, isLoading: false, hasLoaded: true, payables: action.payload };
    case "FETCH_ERROR":
      return { ...state, isLoading: false, error: action.payload };
    default:
      return state;
  }
}

export const PayablesProvider = ({ children }) => {
  const { user } = useUserContext();
  const [state, dispatch] = useReducer(payablesReducer, initialState);
  const lastLoadedAtRef = useRef(0);
  const hasLoadedRef = useRef(false);

  const fetchPayables = useCallback(async (options = {}) => {
    if (!user?.results?.token) return;

    const membershipId = getChitCompanyMembershipId(user);
    if (!membershipId) {
      dispatch({ type: "FETCH_ERROR", payload: "Membership ID not found" });
      return;
    }

    if (!options.silent) {
      dispatch({ type: "FETCH_START" });
    }
    try {
      const res = await fetch(`${API_BASE_URL}/payables`, {
        headers: {
          Authorization: `Bearer ${user.results.token}`,
        },
      });
      if (!res.ok) throw new Error("Failed to fetch payables");
      const data = await res.json();
      lastLoadedAtRef.current = Date.now();
      hasLoadedRef.current = true;
      dispatch({ type: "FETCH_SUCCESS", payload: data.results.payablesResult || [] });
    } catch (error) {
      if (!options.silent) {
        dispatch({ type: "FETCH_ERROR", payload: error.message });
      }
    }
  }, [user]);

  const fetchPayablesRef = useRef(fetchPayables);
  fetchPayablesRef.current = fetchPayables;

  useCompanyLiveEvents((event) => {
    if (!chitPathNeeds().payables) return;
    if (
      event?.action === "focus-refetch"
      && Date.now() - lastLoadedAtRef.current < FOCUS_REFETCH_MIN_MS
    ) {
      return;
    }
    fetchPayablesRef.current?.({ silent: true });
  }, Boolean(user?.results?.token));

  useEffect(() => {
    if (!user?.results?.token) return undefined;
    const loadIfNeeded = () => {
      if (chitPathNeeds().payables && !hasLoadedRef.current) {
        fetchPayables();
      }
    };
    loadIfNeeded();
    return subscribeChitRoute(loadIfNeeded);
  }, [user, fetchPayables]);

  return (
    <PayablesContext.Provider
      value={{
        payables: state.payables,
        isLoading: state.isLoading,
        error: state.error,
        fetchPayables
      }}
    >
      {children}
    </PayablesContext.Provider>
  );
};

export const usePayablesContext = () => {
  return useContext(PayablesContext);
};

export const useOptionalPayablesContext = () => useContext(PayablesContext) || null;
