import React, { useState, useEffect } from 'react';
import { useHistory } from 'react-router-dom';
import { useDailyCollectionContext } from '../../context/dailyCollection/DailyCollectionContext';
import { useDcSubscriberContext } from '../../context/dailyCollection/DcSubscriberContext';
import DailyCollectionHighlights from '../../components/dailyCollection/DailyCollectionHighlights';
import { DC_BASE_PATH } from '../../components/dailyCollection/dailyCollectionMenuItems';
import { API_BASE_URL } from '../../utils/apiConfig';
import { useUserContext } from '../../context/user_context';
import '../../style/home.css';
import Loading from '../../components/Loading';

const emptyStats = {
    totalCompanies: 0,
    totalProducts: 0,
    totalSubscribers: 0,
    totalLoans: 0,
    activeLoans: 0,
    totalDisbursed: 0,
    totalCollected: 0,
    totalOutstanding: 0,
};

const DashboardPage = () => {
    const history = useHistory();
    const { user } = useUserContext();
    const {
        companies,
        products,
        loans,
        fetchCompanies,
        fetchProducts,
        fetchLoans,
    } = useDailyCollectionContext();
    const { subscribers, fetchSubscribers } = useDcSubscriberContext();
    const [imageError, setImageError] = useState(false);
    const [pageLoading, setPageLoading] = useState(true);
    const [stats, setStats] = useState(emptyStats);
    const [dashboardCompany, setDashboardCompany] = useState(undefined);

    useEffect(() => {
        let cancelled = false;
        const loadDashboardData = async () => {
            setPageLoading(true);
            try {
                const membershipId = user?.results?.userAccounts?.[0]?.parent_membership_id;
                const token = user?.results?.token;
                const dashboardBody = token && membershipId
                    ? await fetch(`${API_BASE_URL}/dc/dashboard?parent_membership_id=${membershipId}`, {
                        headers: { Authorization: `Bearer ${token}` },
                    }).then((res) => res.json())
                    : {};
                const data = dashboardBody?.results || dashboardBody?.data || dashboardBody || {};
                if (data.totalSubscribers == null) {
                    await Promise.all([
                        fetchCompanies(),
                        fetchProducts(),
                        fetchLoans(),
                        fetchSubscribers(),
                    ]);
                    if (!cancelled) setDashboardCompany(undefined);
                    return;
                }
                if (!cancelled) {
                    setStats({
                        totalCompanies: Number(data.totalCompanies || 0),
                        totalProducts: Number(data.totalProducts || 0),
                        totalSubscribers: Number(data.totalSubscribers || 0),
                        totalLoans: Number(data.totalLoans || 0),
                        activeLoans: Number(data.activeLoans || 0),
                        totalDisbursed: Number(data.totalDisbursed || 0),
                        totalCollected: Number(data.totalCollected || 0),
                        totalOutstanding: Number(data.pendingAmount || 0),
                    });
                    if (Object.prototype.hasOwnProperty.call(data, 'company')) {
                        setDashboardCompany(data.company || null);
                    } else {
                        setDashboardCompany(undefined);
                        await fetchCompanies();
                    }
                }
            } catch (error) {
                console.error('Error loading daily collection dashboard:', error);
                if (!cancelled) {
                    setDashboardCompany(undefined);
                    await fetchCompanies();
                }
            } finally {
                if (!cancelled) setPageLoading(false);
            }
        };
        loadDashboardData();
        return () => {
            cancelled = true;
        };
    }, [fetchCompanies, fetchProducts, fetchLoans, fetchSubscribers, user?.results?.token, user?.results?.userAccounts]);

    useEffect(() => {
        if (pageLoading) return;
        if (stats.totalSubscribers || stats.totalLoans) return;
        const loanList = loans || [];
        if (!loanList.length && !(subscribers || []).length && !(products || []).length) return;
        const activeLoans = loanList.filter((loan) => loan.status === 'ACTIVE');
        const totalDisbursed = loanList.reduce((sum, loan) => sum + (parseFloat(loan.principal_amount) || 0), 0);
        const totalOutstanding = activeLoans.reduce((sum, loan) => sum + (parseFloat(loan.closing_balance) || 0), 0);
        const totalCollected = loanList.reduce((sum, loan) => {
            const principal = parseFloat(loan.principal_amount) || 0;
            const closing = parseFloat(loan.closing_balance) || 0;
            return sum + Math.max(principal - closing, 0);
        }, 0);
        setStats({
            totalCompanies: companies?.length || 0,
            totalProducts: products?.length || 0,
            totalSubscribers: subscribers?.length || 0,
            totalLoans: loanList.length,
            activeLoans: activeLoans.length,
            totalDisbursed,
            totalCollected,
            totalOutstanding,
        });
    }, [pageLoading, stats.totalSubscribers, stats.totalLoans, companies, products, loans, subscribers]);

    const primaryCompany = dashboardCompany !== undefined ? dashboardCompany : (companies?.[0] || null);

    useEffect(() => {
        setImageError(false);
    }, [primaryCompany?.id, primaryCompany?.company_logo]);

    if (pageLoading) {
        return (
            <div className="flex min-h-[50vh] items-center justify-center">
                <Loading />
            </div>
        );
    }

    return (
        <div className="home-page">
            <div className="list-container max-w-6xl mx-auto px-4 py-6">
                <div className="bg-white rounded-xl shadow-md p-4 sm:p-6 mb-6">
                    <div className="flex flex-col lg:flex-row gap-6">
                        <div className="lg:w-72 shrink-0">
                            {!primaryCompany ? (
                                <div className="border border-gray-200 rounded-xl p-5 text-center">
                                    <p className="text-lg font-semibold text-gray-900">Hello, Welcome</p>
                                    <p className="text-sm text-gray-500 mt-1">
                                        Set up your daily collection company to get started
                                    </p>
                                    <button
                                        type="button"
                                        className="mt-4 bg-custom-red text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700"
                                        onClick={() => history.push(`${DC_BASE_PATH}/company`)}
                                    >
                                        Setup Company
                                    </button>
                                </div>
                            ) : (
                                <div className="border border-gray-200 rounded-xl p-5">
                                    <div className="flex items-start gap-3">
                                        <img
                                            src={
                                                imageError
                                                    ? '/logo192.png'
                                                    : primaryCompany.company_logo_s3_image
                                                        || primaryCompany.company_logo
                                                        || '/logo192.png'
                                            }
                                            alt={primaryCompany.company_name || 'Company'}
                                            className="w-14 h-14 rounded-full object-cover border border-gray-200"
                                            onError={() => setImageError(true)}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <h4 className="font-semibold text-gray-900 truncate">
                                                {primaryCompany.company_name}
                                            </h4>
                                            <p className="text-xs text-gray-500">Daily Collection</p>
                                            <button
                                                type="button"
                                                className="mt-2 text-sm text-custom-red font-medium hover:underline"
                                                onClick={() => history.push(`${DC_BASE_PATH}/company`)}
                                            >
                                                Edit Company
                                            </button>
                                        </div>
                                    </div>
                                    {(primaryCompany.address || primaryCompany.contact_no || primaryCompany.email) && (
                                        <div className="mt-4 space-y-1 text-sm text-gray-600">
                                            {primaryCompany.address && <p>{primaryCompany.address}</p>}
                                            {primaryCompany.contact_no && <p>{primaryCompany.contact_no}</p>}
                                            {primaryCompany.email && <p>{primaryCompany.email}</p>}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="flex-1 min-w-0">
                            <DailyCollectionHighlights stats={stats} basePath={DC_BASE_PATH} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DashboardPage;
