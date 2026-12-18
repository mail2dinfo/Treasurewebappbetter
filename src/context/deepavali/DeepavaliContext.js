import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { API_BASE_URL } from '../../utils/apiConfig';
import { useUserContext } from '../user_context';
import { usePlatformAccess } from '../platformAccess_context';
import { useCollectorReceivablesStream } from '../../components/collector/useCollectorReceivablesStream';
import { useDpCollectionsStream } from '../../components/deepavaliChits/useDpCollectionsStream';

const DeepavaliContext = createContext(null);

const unwrap = (payload) => payload?.results ?? payload ?? null;

const keysForPath = (pathname = '') => {
    const path = String(pathname).replace(/\/+$/, '');
    if (/\/groups\/[^/]+/.test(path)) {
        return ['groups', 'subscribers', 'receivables', 'receipts', 'payables', 'accounts', 'company'];
    }
    if (path.endsWith('/groups')) return ['groups'];
    if (path.endsWith('/receivables') || path.endsWith('/collections')) return ['receivables', 'groups', 'accounts'];
    if (path.endsWith('/subscribers')) return ['subscribers'];
    if (path.endsWith('/payables')) return ['payables', 'accounts'];
    if (path.endsWith('/ledger')) return ['company', 'accounts', 'entries', 'categories'];
    if (path.endsWith('/reports')) return ['reports'];
    if (path.endsWith('/employees') || path.endsWith('/adminsettings')) return ['employees', 'roles', 'categories'];
    return ['company', 'dashboard'];
};

export const DeepavaliProvider = ({ children }) => {
    const { user } = useUserContext();
    const platform = usePlatformAccess();
    const location = useLocation();
    const token = user?.results?.token;
    const membershipId = platform?.activeContext?.parentMembershipId
        || user?.results?.userAccounts?.[0]?.parent_membership_id
        || localStorage.getItem('dp_parent_membership_id');

    useEffect(() => {
        if (membershipId) {
            localStorage.setItem('dp_parent_membership_id', String(membershipId));
        }
    }, [membershipId]);

    const [companies, setCompanies] = useState([]);
    const company = companies[0] || null;
    const [roles, setRoles] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [categories, setCategories] = useState([]);
    const [accounts, setAccounts] = useState([]);
    const [entries, setEntries] = useState([]);
    const [subscribers, setSubscribers] = useState([]);
    const [receivables, setReceivables] = useState([]);
    const [receipts, setReceipts] = useState([]);
    const [groups, setGroups] = useState([]);
    const [payables, setPayables] = useState([]);
    const [reports, setReports] = useState(null);
    const [dashboard, setDashboard] = useState(null);
    const [loaded, setLoaded] = useState({});
    const [error, setError] = useState(null);
    const inflightRef = useRef({});
    const bootedRef = useRef(false);
    const pathRef = useRef(location.pathname);
    pathRef.current = location.pathname;

    const headers = useMemo(() => ({
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
    }), [token]);

    const qs = membershipId ? `parent_membership_id=${membershipId}` : '';

    const request = useCallback(async (path, options = {}) => {
        if (!token || !membershipId) {
            throw new Error('Membership ID not found');
        }
        const method = options.method || 'GET';
        const hasQuery = path.includes('?');
        const url = method === 'GET'
            ? `${API_BASE_URL}${path}${hasQuery ? '&' : '?'}${qs}`
            : `${API_BASE_URL}${path}`;
        const body = method === 'GET'
            ? undefined
            : JSON.stringify({ parent_membership_id: membershipId, ...(options.body || {}) });
        const res = await fetch(url, { method, headers, body });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.error) {
            throw new Error(data.message || 'Request failed');
        }
        return unwrap(data);
    }, [headers, membershipId, qs, token]);

    const applySubscribers = useCallback((rows) => {
        setSubscribers((rows || []).filter((row) => (
            !row.deleted_at && String(row.status || 'ACTIVE').toUpperCase() !== 'INACTIVE'
        )));
    }, []);

    const applyCompanies = useCallback((companyRow) => {
        const companyList = Array.isArray(companyRow) ? companyRow : (companyRow ? [companyRow] : []);
        setCompanies(companyList.filter((row) => String(row.status || 'ACTIVE').toUpperCase() !== 'INACTIVE'));
    }, []);

    const pull = useCallback(async (path, apply, options) => {
        const data = await request(path, options);
        apply?.(data);
        return data;
    }, [request]);

    const markLoaded = useCallback((key) => {
        setLoaded((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
    }, []);

    const loaders = useMemo(() => ({
        company: () => pull('/dp/company', applyCompanies),
        dashboard: () => pull('/dp/dashboard', setDashboard),
        roles: () => pull('/dp/roles', (rows) => setRoles(rows || [])),
        employees: () => pull('/dp/employees', (rows) => setEmployees(rows || [])),
        categories: () => pull('/dp/ledger/categories', (rows) => setCategories(rows || [])),
        accounts: () => pull('/dp/ledger/accounts', (rows) => setAccounts(rows || [])),
        entries: () => pull('/dp/ledger/entries', (rows) => setEntries(rows || [])),
        subscribers: () => pull('/dp/subscribers', applySubscribers),
        receivables: () => pull('/dp/receivables', (rows) => setReceivables(rows || [])),
        receipts: () => pull('/dp/receipts', (rows) => setReceipts(rows || [])),
        groups: () => pull('/dp/groups', (rows) => setGroups(rows || [])),
        payables: () => pull('/dp/payables', (rows) => setPayables(rows || [])),
        reports: () => pull('/dp/reports', setReports),
    }), [applyCompanies, applySubscribers, pull]);

    const loadKey = useCallback((key) => {
        const loader = loaders[key];
        if (!loader) return Promise.resolve();
        if (inflightRef.current[key]) return inflightRef.current[key];
        const job = loader()
            .then(() => markLoaded(key))
            .finally(() => {
                delete inflightRef.current[key];
            });
        inflightRef.current[key] = job;
        return job;
    }, [loaders, markLoaded]);

    const reloadKeys = useCallback(async (keys) => {
        const unique = [...new Set(keys)];
        const results = await Promise.allSettled(unique.map(async (key) => {
            const loader = loaders[key];
            if (!loader) return;
            delete inflightRef.current[key];
            await loader();
            markLoaded(key);
        }));
        const failed = results.find((item) => item.status === 'rejected');
        if (failed) {
            setError(failed.reason?.message || 'Failed to load Deepavali Chits');
        }
    }, [loaders, markLoaded]);

    const refreshLive = useCallback(async () => {
        if (!token || !membershipId) return;
        await reloadKeys(keysForPath(pathRef.current));
    }, [membershipId, reloadKeys, token]);

    const refreshAll = useCallback(async () => {
        if (!token || !membershipId) return;
        setError(null);
        await reloadKeys(keysForPath(pathRef.current));
    }, [membershipId, reloadKeys, token]);

    useEffect(() => {
        if (!token || !membershipId) return undefined;
        if (!bootedRef.current) {
            bootedRef.current = true;
            request('/dp/bootstrap', { method: 'POST', body: {} }).catch(() => {});
        }
        let cancelled = false;
        Promise.allSettled(keysForPath(location.pathname).map(loadKey)).then((results) => {
            if (cancelled) return;
            const failed = results.find((item) => item.status === 'rejected');
            if (failed) setError(failed.reason?.message || 'Failed to load Deepavali Chits');
        });
        return () => {
            cancelled = true;
        };
    }, [loadKey, location.pathname, membershipId, request, token]);

    const neededKeys = keysForPath(location.pathname);
    const loading = neededKeys.some((key) => !loaded[key]);

    const refreshLiveRef = useRef(refreshLive);
    refreshLiveRef.current = refreshLive;

    useCollectorReceivablesStream({
        enabled: Boolean(token && membershipId),
        token,
        parentMembershipId: membershipId,
        onEvent: () => {
            refreshLiveRef.current?.();
        },
    });

    useDpCollectionsStream({
        enabled: Boolean(token && membershipId),
        token,
        parentMembershipId: membershipId,
        onEvent: () => {
            refreshLiveRef.current?.();
        },
    });

    useEffect(() => {
        const onVisible = () => {
            if (document.visibilityState === 'visible') {
                refreshLiveRef.current?.();
            }
        };
        document.addEventListener('visibilitychange', onVisible);
        return () => document.removeEventListener('visibilitychange', onVisible);
    }, []);

    const paymentMethods = useMemo(
        () => (accounts || []).filter((row) => String(row.status || 'ACTIVE').toUpperCase() === 'ACTIVE'),
        [accounts]
    );

    const saveCompany = useCallback(async (payload) => {
        const saved = await request('/dp/company', { method: 'POST', body: payload });
        setCompanies((prev) => {
            const rest = prev.filter((row) => row.id !== saved.id);
            return [saved, ...rest];
        });
        return saved;
    }, [request]);

    const deleteCompany = useCallback(async (rowOrId) => {
        const row = rowOrId && typeof rowOrId === 'object' ? rowOrId : null;
        const id = row?.id || rowOrId;
        if (!id) throw new Error('Company id is required');
        try {
            await request('/dp/company/delete', { method: 'POST', body: { id } });
        } catch (err) {
            if (!row?.company_name) throw err;
            await request('/dp/company', {
                method: 'POST',
                body: {
                    id,
                    company_name: row.company_name,
                    address: row.address || null,
                    phone: row.phone || null,
                    email: row.email || null,
                    gst_details: row.gst_details || null,
                    company_logo: row.company_logo || null,
                    status: 'INACTIVE',
                },
            });
        }
        setCompanies((prev) => prev.filter((item) => String(item.id) !== String(id)));
    }, [request]);

    const saveEmployee = useCallback(async (payload) => {
        const saved = await request('/dp/employees', { method: 'POST', body: payload });
        setEmployees((prev) => {
            const rest = prev.filter((row) => row.id !== saved.id);
            return [saved, ...rest].sort((a, b) => String(a.employee_name).localeCompare(String(b.employee_name)));
        });
        return saved;
    }, [request]);

    const disableEmployee = useCallback(async (id) => {
        const saved = await request('/dp/employees/disable', { method: 'POST', body: { id } });
        setEmployees((prev) => prev.map((row) => (row.id === id ? { ...row, status: 'INACTIVE' } : row)));
        return saved;
    }, [request]);

    const saveRole = useCallback(async (payload) => {
        const saved = await request('/dp/roles', { method: 'POST', body: payload });
        setRoles((prev) => {
            const rest = prev.filter((row) => row.id !== saved.id);
            return [...rest, saved].sort((a, b) => String(a.role_name).localeCompare(String(b.role_name)));
        });
        return saved;
    }, [request]);

    const saveCategory = useCallback(async (payload) => {
        const saved = await request('/dp/ledger/categories', { method: 'POST', body: payload });
        setCategories((prev) => {
            const rest = prev.filter((row) => row.id !== saved.id);
            return [...rest, saved].sort((a, b) => String(a.category_name).localeCompare(String(b.category_name)));
        });
        return saved;
    }, [request]);

    const deleteCategory = useCallback(async (id) => {
        await request('/dp/ledger/categories/delete', { method: 'POST', body: { id } });
        setCategories((prev) => prev.filter((row) => row.id !== id));
    }, [request]);

    const saveAccount = useCallback(async (payload) => {
        const saved = await request('/dp/ledger/accounts', { method: 'POST', body: payload });
        setAccounts((prev) => {
            const rest = prev.filter((row) => row.id !== saved.id);
            return [...rest, saved].sort((a, b) => String(a.account_name).localeCompare(String(b.account_name)));
        });
        return saved;
    }, [request]);

    const deleteAccount = useCallback(async (id) => {
        await request('/dp/ledger/accounts/delete', { method: 'POST', body: { id } });
        setAccounts((prev) => prev.filter((row) => row.id !== id));
    }, [request]);

    const fetchEntries = useCallback(async (filters = {}) => {
        if (!token || !membershipId) return [];
        const params = new URLSearchParams();
        if (filters.startDate) params.set('startDate', filters.startDate);
        if (filters.endDate) params.set('endDate', filters.endDate);
        if (filters.category) params.set('category', filters.category);
        if (filters.entryType) params.set('entryType', filters.entryType);
        if (filters.ledger_account_id) params.set('ledger_account_id', filters.ledger_account_id);
        const q = params.toString();
        const rows = await request(`/dp/ledger/entries${q ? `?${q}` : ''}`);
        setEntries(rows || []);
        return rows || [];
    }, [membershipId, request, token]);

    const saveEntry = useCallback(async (payload) => {
        const saved = await request('/dp/ledger/entries', { method: 'POST', body: payload });
        const accountRows = await request('/dp/ledger/accounts');
        setAccounts(accountRows || []);
        setEntries((prev) => [saved, ...prev.filter((row) => row.id !== saved.id)]);
        return saved;
    }, [request]);

    const saveSubscriber = useCallback(async (payload) => {
        const saved = await request('/dp/subscribers', { method: 'POST', body: payload });
        setSubscribers((prev) => {
            const rest = prev.filter((row) => row.id !== saved.id);
            if (String(saved.status || 'ACTIVE').toUpperCase() === 'INACTIVE' || saved.deleted_at) {
                return rest;
            }
            return [...rest, saved].sort((a, b) => String(a.subscriber_name).localeCompare(String(b.subscriber_name)));
        });
        return saved;
    }, [request]);

    const saveReceivable = useCallback(async (payload) => {
        const saved = await request('/dp/receivables', { method: 'POST', body: payload });
        setReceivables((prev) => [saved, ...prev]);
        return saved;
    }, [request]);

    const payReceivable = useCallback(async (payload) => {
        const saved = await request('/dp/collections/pay', { method: 'POST', body: payload });
        try {
            const [receivableRows, receiptRows, accountRows, dash] = await Promise.all([
                request('/dp/receivables'),
                request('/dp/receipts'),
                request('/dp/ledger/accounts'),
                request('/dp/dashboard'),
            ]);
            setReceivables(receivableRows || []);
            setReceipts(receiptRows || []);
            setAccounts(accountRows || []);
            setDashboard(dash);
        } catch (err) {
            console.error('Deepavali pay refresh', err);
        }
        return saved;
    }, [request]);

    const deleteReceipt = useCallback(async (id) => {
        await request('/dp/receipts/delete', { method: 'POST', body: { id } });
        await refreshAll();
    }, [refreshAll, request]);

    const deleteSubscriber = useCallback(async (rowOrId) => {
        const row = rowOrId && typeof rowOrId === 'object' ? rowOrId : null;
        const id = row?.id || rowOrId;
        if (!id) throw new Error('Subscriber id is required');
        try {
            await request('/dp/subscribers/delete', { method: 'POST', body: { id } });
        } catch (err) {
            if (!row?.subscriber_name) throw err;
            await request('/dp/subscribers', {
                method: 'POST',
                body: {
                    id,
                    subscriber_name: row.subscriber_name,
                    phone: row.phone || null,
                    address: row.address || null,
                    photo: row.photo || null,
                    status: 'INACTIVE',
                },
            });
        }
        setSubscribers((prev) => prev.filter((item) => String(item.id) !== String(id)));
    }, [request]);

    const saveGroup = useCallback(async (payload) => {
        const saved = await request('/dp/groups', { method: 'POST', body: payload });
        setGroups((prev) => {
            const rest = prev.filter((row) => row.id !== saved.id);
            if (String(saved.status || '').toUpperCase() === 'CLOSED') return rest;
            return [saved, ...rest];
        });
        return saved;
    }, [request]);

    const deleteGroup = useCallback(async (rowOrId) => {
        const row = rowOrId && typeof rowOrId === 'object' ? rowOrId : null;
        const id = row?.id || rowOrId;
        if (!id) throw new Error('Group id is required');
        await request('/dp/groups/delete', { method: 'POST', body: { id } });
        await refreshAll();
    }, [refreshAll, request]);

    const enrolSlot = useCallback(async (payload) => {
        const saved = await request('/dp/groups/enrol', { method: 'POST', body: payload });
        await refreshAll();
        return saved;
    }, [refreshAll, request]);

    const purgeEnrolment = useCallback(async (payload) => {
        const saved = await request('/dp/groups/purge-enrolment', { method: 'POST', body: payload });
        await refreshAll();
        return saved;
    }, [refreshAll, request]);

    const activateGroup = useCallback(async (id) => {
        const saved = await request('/dp/groups/activate', { method: 'POST', body: { id } });
        await refreshAll();
        return saved;
    }, [refreshAll, request]);

    const payPayable = useCallback(async (payload) => {
        const saved = await request('/dp/payables/pay', { method: 'POST', body: payload });
        await refreshAll();
        return saved;
    }, [refreshAll, request]);

    const settleSubscriber = useCallback(async (payload) => {
        const saved = await request('/dp/payables/settle-subscriber', { method: 'POST', body: payload });
        await refreshAll();
        return saved;
    }, [refreshAll, request]);

    const value = {
        membershipId,
        company,
        companies,
        roles,
        employees,
        categories,
        accounts,
        entries,
        subscribers,
        receivables,
        receipts,
        paymentMethods,
        groups,
        payables,
        reports,
        dashboard,
        loading,
        error,
        refreshAll,
        saveCompany,
        deleteCompany,
        saveEmployee,
        disableEmployee,
        saveRole,
        saveCategory,
        deleteCategory,
        saveAccount,
        deleteAccount,
        fetchEntries,
        saveEntry,
        saveSubscriber,
        deleteSubscriber,
        saveReceivable,
        payReceivable,
        deleteReceipt,
        saveGroup,
        deleteGroup,
        enrolSlot,
        purgeEnrolment,
        activateGroup,
        payPayable,
        settleSubscriber,
    };

    return (
        <DeepavaliContext.Provider value={value}>
            {children}
        </DeepavaliContext.Provider>
    );
};

export const useDeepavali = () => {
    const ctx = useContext(DeepavaliContext);
    if (!ctx) {
        throw new Error('useDeepavali must be used inside DeepavaliProvider');
    }
    return ctx;
};
