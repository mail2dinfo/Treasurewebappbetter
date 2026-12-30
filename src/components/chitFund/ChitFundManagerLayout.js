import React, { Suspense, lazy } from 'react';
import { Switch, Route, Redirect } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Loading from '../Loading';

// Chit Fund Manager Contexts (Limited access for manager role)
import { SubscriberProvider } from '../../context/subscriber/SubscriberContext';
import { GroupsDetailsProvider } from '../../context/groups_context';
import { GroupDetailsProvider } from '../../context/group_context';
import { CompanySubscriberProvider } from '../../context/companysubscriber_context';
import { DashboardProvider } from '../../context/dashboard_context';
import { AobProvider } from '../../context/aob_context';
import { ReceivablesProvider } from '../../context/receivables_context';
import { PayablesProvider } from '../../context/payables_context';
import { CompanyLiveEventsProvider } from '../../context/companyLiveEvents_context';
import { LedgerEntryProvider } from '../../context/ledgerEntry_context';
import { LedgerCategoryProvider } from '../../context/ledgerCategory_context';
import { ProductProvider } from '../../context/product_context';
import { CollectorAreaProvider } from '../../context/collectorArea_context';
import ChitFundRouteSync from './ChitFundRouteSync';
import { ChitHomeProvider } from '../../context/chitHome_context';

import ChitFundManagerNavbar from './ChitFundManagerNavbar';
import { usePlatformAccess } from '../../context/platformAccess_context';
import { CHIT_NAV_ANY } from '../../utils/chitPermissionCatalog';

const ChitFundManagerHome = lazy(() => import('./ChitFundManagerHome'));
const GroupsPage = lazy(() => import('../../pages/GroupsPage'));
const AdaptiveGroupsPage = lazy(() => import('../../pages/AdaptiveGroupsPage'));
const FlexibleGroupsPage = lazy(() => import('../../pages/FlexibleGroupsPage'));
const FlexiblePrebookingPage = lazy(() => import('../../pages/FlexiblePrebookingPage'));
const PrebookListPage = lazy(() => import('../../pages/PrebookListPage'));
const DashboardPage = lazy(() => import('../../pages/DashboardPage'));
const Subscribers = lazy(() => import('../Subscribers'));
const GroupStepForm = lazy(() => import('../../pages/MultiStepGroupCreation_New/MultiStepForm'));
const SubscriberStepForm = lazy(() => import('../../pages/MultiStepCustomerCreation/SubscriberStepForm'));
const AuctionsPage = lazy(() => import('../../pages/AuctionsPage'));
const Winner = lazy(() => import('../Winner'));
const Receivables = lazy(() => import('../../pages/Receivables'));
const Payables = lazy(() => import('../../pages/Payables'));
const AddSub = lazy(() => import('../../pages/AddSub'));
const AddSubcriber = lazy(() => import('../../pages/AddSubcriber'));
const UserDue = lazy(() => import('../../pages/UserDue'));
const CustomerDue = lazy(() => import('../../pages/CustomerDue'));
const AddAob = lazy(() => import('../AddAob'));
const PlatformEmployeesPage = lazy(() => import('../../pages/PlatformEmployeesPage'));
const ChitFundManagerReports = lazy(() => import('../../pages/chitFund/ChitFundManagerReports'));
const SubscriberProfile = lazy(() => import('../../pages/SubscriberProfile'));
const SubscriberPasswordUpdate = lazy(() => import('../../pages/SubscriberPasswordUpdate'));
const ProductsPage = lazy(() => import('../../pages/ProductsPage'));
const Ledger = lazy(() => import('../../pages/Ledger'));
const ManageSubscriberGroups = lazy(() => import('../ManageSubscriberGroups'));

const ChitFundManagerLayout = () => {
    const platform = usePlatformAccess();
    const enforceAccess = platform?.isAvailable
        && !platform.isOwner
        && platform.activeContext?.appCode === 'CHIT_FUND'
        && platform.activeContext?.roleCode === 'MANAGER';
    const canAccess = (featureKey) => !enforceAccess || platform.hasPermission(featureKey);
    const canAccessAny = (featureKeys) => !enforceAccess || platform.hasAnyPermission(featureKeys);
    const firstAllowedPath = [
        [CHIT_NAV_ANY.home, '/chit-fund/manager/home'],
        [CHIT_NAV_ANY.groups, '/chit-fund/manager/groups'],
        [CHIT_NAV_ANY.subscribers, '/chit-fund/manager/subscribers'],
        [CHIT_NAV_ANY.receivables, '/chit-fund/manager/receivables'],
        [CHIT_NAV_ANY.payables, '/chit-fund/manager/payables'],
        [CHIT_NAV_ANY.ledger, '/chit-fund/manager/ledger'],
        [CHIT_NAV_ANY.areas, '/chit-fund/manager/areas'],
        [CHIT_NAV_ANY.products, '/chit-fund/manager/products'],
        [CHIT_NAV_ANY.employees, '/chit-fund/manager/employees'],
        [CHIT_NAV_ANY.reportAreaWise, '/chit-fund/manager/reports/area-wise'],
        [CHIT_NAV_ANY.reportSubscriberOutstanding, '/chit-fund/manager/reports/subscriber-outstanding'],
        [['chit_subscriber_group_display'], '/chit-fund/manager/subscriber-groups'],
    ].find(([featureKeys]) => canAccessAny(featureKeys))?.[1] || '/app-selection';
    const guardedRoute = (Component, featureKeys, routeProps) => (
        (Array.isArray(featureKeys) ? canAccessAny(featureKeys) : canAccess(featureKeys))
            ? <Component {...routeProps} />
            : <Redirect to={firstAllowedPath} />
    );

    return (
        <SubscriberProvider>
            <GroupsDetailsProvider>
                <GroupDetailsProvider>
                    <CompanySubscriberProvider>
                        <DashboardProvider>
                            <CompanyLiveEventsProvider>
                                <LedgerEntryProvider>
                                    <LedgerCategoryProvider>
                                    <AobProvider>
                                        <CollectorAreaProvider>
                                            <ChitHomeProvider>
                                            <ReceivablesProvider>
                                                <PayablesProvider>
                                                    <ProductProvider>
                                        <div className="min-h-screen bg-gray-50">
                                            <ChitFundRouteSync />
                                            <ChitFundManagerNavbar />

                                            <div>
                                                <Suspense fallback={<Loading label="Loading..." />}>
                                                <Switch>
                                                    <Route exact path="/chit-fund/manager" render={(props) => guardedRoute(ChitFundManagerHome, CHIT_NAV_ANY.home, props)} />
                                                    <Route exact path="/chit-fund/manager/home" render={(props) => guardedRoute(ChitFundManagerHome, CHIT_NAV_ANY.home, props)} />
                                                    <Route exact path="/chit-fund/manager/dashboard" render={(props) => guardedRoute(DashboardPage, CHIT_NAV_ANY.home, props)} />
                                                    <Route exact path="/chit-fund/manager/startagroup" render={(props) => guardedRoute(GroupStepForm, 'chit_group_start', props)} />
                                                    <Route exact path="/chit-fund/manager/add-subscriber" render={(props) => guardedRoute(SubscriberStepForm, 'chit_subscriber_add', props)} />
                                                    <Route exact path="/chit-fund/manager/addgroupsubscriber/:groupId" render={(props) => guardedRoute(AddSub, 'chit_subscriber_add', props)} />
                                                    <Route exact path="/chit-fund/manager/addgroupsubscriber/:groupId/addnew" render={(props) => guardedRoute(AddSubcriber, 'chit_subscriber_add', props)} />
                                                    <Route exact path="/chit-fund/manager/addgroupsubscriber/:groupId/addcompanysubcriber" render={(props) => (
                                                        canAccess('chit_subscriber_add')
                                                            ? <Subscribers {...props} canAddSubscriber={false} />
                                                            : <Redirect to={firstAllowedPath} />
                                                    )} />
                                                    <Route exact path="/chit-fund/manager/subscribers" render={(props) => (
                                                        canAccessAny(CHIT_NAV_ANY.subscribers)
                                                            ? <Subscribers {...props} addSubscriberPath="/chit-fund/manager/add-subscriber" canAddSubscriber={canAccess('chit_subscriber_add')} />
                                                            : <Redirect to={firstAllowedPath} />
                                                    )} />
                                                    <Route exact path="/chit-fund/manager/subscriber/:id/update-password" render={(props) => guardedRoute(SubscriberPasswordUpdate, 'chit_subscriber_change_password', props)} />
                                                    <Route exact path="/chit-fund/manager/subscriber/:id" render={(props) => guardedRoute(SubscriberProfile, 'chit_subscriber_view', props)} />
                                                    <Route exact path="/chit-fund/manager/adaptive-groups/:groupId" render={(props) => guardedRoute(AdaptiveGroupsPage, CHIT_NAV_ANY.groups, props)} />
                                                    <Route exact path="/chit-fund/manager/prebook-list" render={(props) => guardedRoute(PrebookListPage, CHIT_NAV_ANY.groups, props)} />
                                                    <Route exact path="/chit-fund/manager/flexible-groups/:groupId/prebooking" render={(props) => guardedRoute(FlexiblePrebookingPage, CHIT_NAV_ANY.groups, props)} />
                                                    <Route exact path="/chit-fund/manager/flexible-groups/:groupId" render={(props) => guardedRoute(FlexibleGroupsPage, CHIT_NAV_ANY.groups, props)} />
                                                    <Route exact path="/chit-fund/manager/groups/:groupId/auctions/winner/:reserve/winner" render={(props) => guardedRoute(Winner, 'chit_auction_manage', props)} />
                                                    <Route path="/chit-fund/manager/groups/:groupId/auctions" render={(props) => guardedRoute(AuctionsPage, 'chit_auction_manage', props)} />
                                                    <Route exact path="/chit-fund/manager/groups/:groupId/your-due" render={(props) => guardedRoute(UserDue, CHIT_NAV_ANY.receivables, props)} />
                                                    <Route exact path="/chit-fund/manager/groups/:groupId/customer-due" render={(props) => guardedRoute(CustomerDue, CHIT_NAV_ANY.receivables, props)} />
                                                    <Route exact path="/chit-fund/manager/groups/:groupId" render={(props) => guardedRoute(GroupsPage, CHIT_NAV_ANY.groups, props)} />
                                                    <Route exact path="/chit-fund/manager/groups" render={() => (
                                                        canAccessAny(CHIT_NAV_ANY.groups)
                                                            ? <ChitFundManagerHome showDashboard={false} />
                                                            : <Redirect to={firstAllowedPath} />
                                                    )} />
                                                    <Route exact path="/chit-fund/manager/receivables" render={(props) => guardedRoute(Receivables, CHIT_NAV_ANY.receivables, props)} />
                                                    <Route exact path="/chit-fund/manager/payables" render={(props) => guardedRoute(Payables, CHIT_NAV_ANY.payables, props)} />
                                                    <Route exact path="/chit-fund/manager/ledger" render={(props) => guardedRoute(Ledger, CHIT_NAV_ANY.ledger, props)} />
                                                    <Route exact path="/chit-fund/manager/areas" render={(props) => guardedRoute(AddAob, CHIT_NAV_ANY.areas, props)} />
                                                    <Route exact path="/chit-fund/manager/products" render={(props) => guardedRoute(ProductsPage, CHIT_NAV_ANY.products, props)} />
                                                    <Route exact path="/chit-fund/manager/employees" render={() => (
                                                        canAccessAny(CHIT_NAV_ANY.employees)
                                                            ? (
                                                                <PlatformEmployeesPage
                                                                    appScope="CHIT_FUND"
                                                                    managerMode
                                                                    embedded
                                                                    backPath="/chit-fund/manager/home"
                                                                    pageTitle="Chit Fund Employees"
                                                                />
                                                            )
                                                            : <Redirect to={firstAllowedPath} />
                                                    )} />
                                                    <Route exact path="/chit-fund/manager/subscriber-groups" render={() => (
                                                        canAccess('chit_subscriber_group_display')
                                                            ? (
                                                                <div className="max-w-3xl mx-auto px-4 py-6">
                                                                    <h1 className="text-xl font-semibold text-gray-800 mb-1">Manage subscriber groups</h1>
                                                                    <p className="text-sm text-gray-500 mb-4">Choose which group details subscribers can see</p>
                                                                    <ManageSubscriberGroups />
                                                                </div>
                                                            )
                                                            : <Redirect to={firstAllowedPath} />
                                                    )} />
                                                    <Route exact path="/chit-fund/manager/reports/area-wise" render={() => (
                                                        canAccessAny(CHIT_NAV_ANY.reportAreaWise)
                                                            ? <ChitFundManagerReports reportType="area" />
                                                            : <Redirect to={firstAllowedPath} />
                                                    )} />
                                                    <Route exact path="/chit-fund/manager/reports/subscriber-outstanding" render={() => (
                                                        canAccessAny(CHIT_NAV_ANY.reportSubscriberOutstanding)
                                                            ? <ChitFundManagerReports reportType="subscriber" />
                                                            : <Redirect to={firstAllowedPath} />
                                                    )} />
                                                    <Redirect to={firstAllowedPath} />
                                                </Switch>
                                                </Suspense>
                                            </div>

                                            <ToastContainer
                                                position="top-right"
                                                autoClose={3000}
                                                hideProgressBar={false}
                                                newestOnTop={false}
                                                closeOnClick
                                                rtl={false}
                                                pauseOnFocusLoss
                                                draggable
                                                pauseOnHover
                                            />
                                        </div>
                                                    </ProductProvider>
                                                </PayablesProvider>
                                            </ReceivablesProvider>
                                            </ChitHomeProvider>
                                        </CollectorAreaProvider>
                                    </AobProvider>
                                    </LedgerCategoryProvider>
                                </LedgerEntryProvider>
                            </CompanyLiveEventsProvider>
                        </DashboardProvider>
                    </CompanySubscriberProvider>
                </GroupDetailsProvider>
            </GroupsDetailsProvider>
        </SubscriberProvider>
    );
};

export default ChitFundManagerLayout;













