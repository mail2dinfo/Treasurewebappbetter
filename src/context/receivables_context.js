import React, { createContext, useReducer, useContext, useEffect, useCallback, useRef } from "react";
import { useUserContext } from "./user_context";
import { API_BASE_URL } from "../utils/apiConfig";
import { getChitCompanyMembershipId } from "../utils/chitMembership";
import { useCompanyLiveEvents } from "./companyLiveEvents_context";
import { chitPathNeeds, subscribeChitRoute } from "../utils/chitFetchPriority";

const ReceivablesContext = createContext();
const FOCUS_REFETCH_MIN_MS = 20000;

const initialState = {
  receivables: [],
  isLoading: true,
  hasLoaded: false,
  error: null,
};

const slimReceivableRow = (row) => {
  if (!row || typeof row !== "object") return row;
  if (!row.user_image_base64format) return row;
  if (row.user_image_from_s3 || row.user_image) {
    const { user_image_base64format, ...rest } = row;
    return rest;
  }
  return row;
};

function receivablesReducer(state, action) {
  switch (action.type) {
    case "FETCH_START":
      return { ...state, isLoading: true, error: null };
    case "FETCH_SUCCESS":
      return {
        ...state,
        isLoading: false,
        hasLoaded: true,
        receivables: action.payload,
      };
    case "FETCH_ERROR":
      return { ...state, isLoading: false, hasLoaded: true, error: action.payload };
    case "PATCH_RECEIVABLE":
      return {
        ...state,
        receivables: (state.receivables || []).map((row) =>
          String(row.id) === String(action.payload?.id) ? { ...row, ...action.payload } : row
        ),
      };
    default:
      return state;
  }
}

export const ReceivablesProvider = ({ children }) => {
  const { user, isAuthReady } = useUserContext();
  const token = user?.results?.token;
  const membershipId = getChitCompanyMembershipId(user);
  const [state, dispatch] = useReducer(receivablesReducer, initialState);
  const inflightRef = useRef(null);
  const lastLoadedAtRef = useRef(0);

  const fetchReceivables = useCallback(async (options = {}) => {
    if (!token) {
      dispatch({ type: "FETCH_ERROR", payload: "Not signed in" });
      return;
    }

    if (!membershipId) {
      dispatch({ type: "FETCH_ERROR", payload: "Membership ID not found" });
      return;
    }

    if (inflightRef.current) {
      return inflightRef.current;
    }

    if (!options.silent) {
      dispatch({ type: "FETCH_START" });
    }

    const request = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/receivables`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) throw new Error("Failed to fetch receivables");
        const data = await res.json();
        const rows = (data.results.receivablesResult || []).map(slimReceivableRow);
        lastLoadedAtRef.current = Date.now();
        dispatch({ type: "FETCH_SUCCESS", payload: rows });
      } catch (error) {
        if (!options.silent) {
          dispatch({ type: "FETCH_ERROR", payload: error.message });
        }
      } finally {
        inflightRef.current = null;
      }
    })();

    inflightRef.current = request;
    return request;
  }, [token, membershipId]);

  const fetchReceivablesRef = useRef(fetchReceivables);
  fetchReceivablesRef.current = fetchReceivables;

  useCompanyLiveEvents((event) => {
    if (!chitPathNeeds().receivables) {
      return;
    }
    if (
      event?.action === "focus-refetch"
      && Date.now() - lastLoadedAtRef.current < FOCUS_REFETCH_MIN_MS
    ) {
      return;
    }
    fetchReceivablesRef.current?.({ silent: true });
  }, Boolean(token));

  useEffect(() => {
    lastLoadedAtRef.current = 0;
    if (!isAuthReady) return undefined;
    if (!token) {
      const restoringSession = Boolean(localStorage.getItem("user") && localStorage.getItem("token"));
      if (restoringSession) return undefined;
      dispatch({ type: "FETCH_ERROR", payload: "Not signed in" });
      return undefined;
    }

    const loadIfNeeded = () => {
      if (chitPathNeeds().receivables && !lastLoadedAtRef.current) {
        fetchReceivables();
      }
    };

    loadIfNeeded();
    return subscribeChitRoute(loadIfNeeded);
  }, [isAuthReady, token, membershipId, fetchReceivables]);

  return (
    <ReceivablesContext.Provider
      value={{
        receivables: state.receivables,
        isLoading: state.isLoading,
        hasLoaded: state.hasLoaded,
        error: state.error,
        fetchReceivables,
        patchReceivable: (nextRow) => {
          if (!nextRow?.id) return;
          dispatch({ type: "PATCH_RECEIVABLE", payload: nextRow });
        },
      }}
    >
      {children}
    </ReceivablesContext.Provider>
  );
};

export const useReceivablesContext = () => {
  return useContext(ReceivablesContext);
};

export const useOptionalReceivablesContext = () => useContext(ReceivablesContext) || null;
