import React, { createContext, useReducer, useContext, useEffect, useCallback, useRef } from "react";
import { useUserContext } from "./user_context"; // Your user context hook
import { API_BASE_URL, readApiResponse } from "../utils/apiConfig"; // Your API base URL config
import { getChitCompanyMembershipId } from "../utils/chitMembership";
import { useCompanyLiveEvents } from "./companyLiveEvents_context";
import { chitPathNeeds, subscribeChitRoute } from "../utils/chitFetchPriority";

const LedgerAccountContext = createContext();

const initialState = {
  ledgerAccounts: [],
  isLoading: false,
  error: null,
};

function ledgerAccountReducer(state, action) {
  switch (action.type) {
    case "FETCH_START":
      return { ...state, isLoading: true, error: null };
    case "FETCH_SUCCESS":
      return {
        ...state,
        isLoading: false,
        ledgerAccounts: Array.isArray(action.payload) ? action.payload : state.ledgerAccounts,
      };
    case "FETCH_ERROR":
      return { ...state, isLoading: false, error: action.payload };
    case "ADD_SUCCESS":
      return { ...state, ledgerAccounts: [...state.ledgerAccounts, action.payload] };
    case "UPDATE_SUCCESS":
      return {
        ...state,
        ledgerAccounts: state.ledgerAccounts.map((acc) =>
          acc.id === action.payload.id ? { ...acc, ...action.payload } : acc
        ),
      };
    case "DELETE_SUCCESS":
      return {
        ...state,
        ledgerAccounts: state.ledgerAccounts.filter((acc) => acc.id !== action.payload),
      };
    case "RESET_ACCOUNTS":
      return initialState;
    default:
      return state;
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const normalizeLedgerAccounts = (results) => {
  if (Array.isArray(results)) return results.filter((account) => account && account.id);
  if (Array.isArray(results?.accounts)) return results.accounts.filter((account) => account && account.id);
  if (results && typeof results === "object" && results.id) return [results];
  return null;
};

export const LedgerAccountProvider = ({ children }) => {
  const { user } = useUserContext();
  const [state, dispatch] = useReducer(ledgerAccountReducer, initialState);
  const fetchGenRef = useRef(0);
  const accountsRef = useRef([]);
  accountsRef.current = Array.isArray(state.ledgerAccounts) ? state.ledgerAccounts : [];

  const resetLedgerAccounts = () => {
    fetchGenRef.current += 1;
    dispatch({ type: "RESET_ACCOUNTS" });
  };

  const requestLedgerAccounts = async (membershipId, token) => {
    const res = await fetch(`${API_BASE_URL}/ledger/accounts/${membershipId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await readApiResponse(res);
    const accounts = normalizeLedgerAccounts(data.results);
    if (!accounts) {
      throw new Error("Invalid ledger accounts response");
    }
    return accounts;
  };

  const fetchLedgerAccounts = useCallback(async (options = {}) => {
    if (!user?.results?.token) return { success: false };

    const membershipId = getChitCompanyMembershipId(user);
    if (!membershipId) {
      dispatch({ type: "FETCH_ERROR", payload: "Membership ID not found" });
      return { success: false };
    }

    const gen = ++fetchGenRef.current;
    if (!options.silent) {
      dispatch({ type: "FETCH_START" });
    }

    const loadOnce = () => requestLedgerAccounts(membershipId, user.results.token);

    try {
      let accounts = await loadOnce();
      if (accounts.length === 0 && accountsRef.current.length > 0) {
        await wait(350);
        accounts = await loadOnce();
      }
      if (gen !== fetchGenRef.current && accounts.length === 0 && accountsRef.current.length > 0) {
        return { success: true, stale: true, results: accountsRef.current };
      }
      dispatch({ type: "FETCH_SUCCESS", payload: accounts });
      hasLoadedRef.current = true;
      return { success: true, results: accounts };
    } catch (error) {
      try {
        await wait(400);
        const accounts = await loadOnce();
        if (accounts.length === 0 && accountsRef.current.length > 0) {
          throw error;
        }
        if (gen !== fetchGenRef.current && accounts.length === 0 && accountsRef.current.length > 0) {
          return { success: true, stale: true, results: accountsRef.current };
        }
        dispatch({ type: "FETCH_SUCCESS", payload: accounts });
        hasLoadedRef.current = true;
        return { success: true, results: accounts };
      } catch (retryError) {
        if (gen !== fetchGenRef.current) {
          return { success: false, stale: true, message: retryError.message };
        }
        if (!options.silent) {
          dispatch({ type: "FETCH_ERROR", payload: retryError.message || error.message });
        }
        return { success: false, message: retryError.message || error.message };
      }
    }
  }, [user]);

  const fetchLedgerAccountsRef = useRef(fetchLedgerAccounts);
  fetchLedgerAccountsRef.current = fetchLedgerAccounts;
  const hasLoadedRef = useRef(false);

  useCompanyLiveEvents(() => {
    if (!chitPathNeeds().ledgerAccounts) return;
    fetchLedgerAccountsRef.current?.({ silent: true });
  }, Boolean(user?.results?.token));

  useEffect(() => {
    if (!user?.results?.token) return undefined;
    const loadIfNeeded = () => {
      const path = window.location.pathname;
      if (path.includes("/chit-fund/") && chitPathNeeds(path).ledgerAccounts) {
        fetchLedgerAccounts({ silent: hasLoadedRef.current });
      }
    };
    loadIfNeeded();
    return subscribeChitRoute(loadIfNeeded);
  }, [user, fetchLedgerAccounts]);

  const addLedgerAccount = async (newAccount) => {
    if (!user?.results?.token) return { success: false, message: "User not authenticated" };
    
    try {
      const res = await fetch(`${API_BASE_URL}/ledger/accounts`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.results.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(newAccount),
      });
  
      const result = await res.json();
  
      if (!res.ok) {
        return { success: false, message: result.message || "Failed to add ledger account" };
      }
  
      await fetchLedgerAccounts();
      return { success: true, message: result.message || "Ledger account added successfully" };
  
    } catch (error) {
      console.error("Add ledger account error:", error);
      return { success: false, message: error.message || "Unknown error occurred" };
    }
  };
  
  const updateLedgerAccount = async (accountId, payload) => {
    if (!user?.results?.token) {
      return { success: false, message: "User not authenticated" };
    }

    try {
      const res = await fetch(`${API_BASE_URL}/ledger/accounts/${accountId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${user.results.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await readApiResponse(res);
      const updatedAccount = result.results || null;
      if (updatedAccount?.id) {
        dispatch({ type: "UPDATE_SUCCESS", payload: updatedAccount });
      }
      await fetchLedgerAccounts();
      return { success: true, message: result.message || "Ledger account updated successfully" };
    } catch (error) {
      console.error("Update ledger account error:", error);
      return { success: false, message: error.message || "Unknown error occurred" };
    }
  };

  const refreshLedgerAccounts = async () => {
    if (!user?.results?.token) {
      return { success: false, message: "User not authenticated" };
    }

    const membershipId = getChitCompanyMembershipId(user);
    if (!membershipId) {
      return { success: false, message: "Membership ID not found" };
    }

    try {
      const res = await fetch(`${API_BASE_URL}/ledger/accounts/${membershipId}/refresh`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.results.token}`,
        },
      });
      const data = await readApiResponse(res);
      const accounts = normalizeLedgerAccounts(data.results);
      if (!accounts) {
        throw new Error("Invalid ledger accounts response");
      }
      dispatch({ type: "FETCH_SUCCESS", payload: accounts });
      hasLoadedRef.current = true;
      return { success: true, results: accounts, message: data.message };
    } catch (error) {
      return { success: false, message: error.message || "Unable to refresh account summary" };
    }
  };

  const deleteLedgerAccount = async (accountId) => {
    if (!user?.results?.token) {
      return { success: false, message: "User not authenticated" };
    }

    try {
      const res = await fetch(`${API_BASE_URL}/ledger/accounts/${accountId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${user.results.token}`,
        },
      });

      const result = await readApiResponse(res);
      dispatch({ type: "DELETE_SUCCESS", payload: accountId });
      await fetchLedgerAccounts();
      return { success: true, message: result.message || "Ledger account deleted successfully" };
    } catch (error) {
      console.error("Delete ledger account error:", error);
      return { success: false, message: error.message || "Unknown error occurred" };
    }
  };

  return (
    <LedgerAccountContext.Provider
      value={{
        ledgerAccounts: state.ledgerAccounts,
        isLoading: state.isLoading,
        error: state.error,
        fetchLedgerAccounts,
        refreshLedgerAccounts,
        addLedgerAccount,
        updateLedgerAccount,
        deleteLedgerAccount,
        resetLedgerAccounts,
      }}
    >
      {children}
    </LedgerAccountContext.Provider>
  );
};

export const useLedgerAccountContext = () => {
  return useContext(LedgerAccountContext);
};
