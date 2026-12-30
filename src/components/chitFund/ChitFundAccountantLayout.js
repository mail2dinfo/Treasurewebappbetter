import React, { Suspense, lazy } from 'react';
import { Switch, Route } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Loading from '../Loading';

import { SubscriberProvider } from '../../context/subscriber/SubscriberContext';
import { AobProvider } from '../../context/aob_context';
import { GroupsDetailsProvider } from '../../context/groups_context';
import { GroupDetailsProvider } from '../../context/group_context';
import { CompanySubscriberProvider } from '../../context/companysubscriber_context';
import { CompanyLiveEventsProvider } from '../../context/companyLiveEvents_context';
import { LedgerEntryProvider } from '../../context/ledgerEntry_context';
import { LedgerCategoryProvider } from '../../context/ledgerCategory_context';
import { ReceivablesProvider } from '../../context/receivables_context';
import { PayablesProvider } from '../../context/payables_context';
import { DashboardProvider } from '../../context/dashboard_context';

import ChitFundAccountantNavbar from './ChitFundAccountantNavbar';
import ChitFundRouteSync from './ChitFundRouteSync';

const HomePage = lazy(() => import('../../pages/HomePage'));
const DashboardPage = lazy(() => import('../../pages/DashboardPage'));
const Ledger = lazy(() => import('../../pages/Ledger'));
const Receivables = lazy(() => import('../../pages/Receivables'));
const Payables = lazy(() => import('../../pages/Payables'));
const GroupsPage = lazy(() => import('../../pages/GroupsPage'));
const AdaptiveGroupsPage = lazy(() => import('../../pages/AdaptiveGroupsPage'));
const FlexibleGroupsPage = lazy(() => import('../../pages/FlexibleGroupsPage'));
const FlexiblePrebookingPage = lazy(() => import('../../pages/FlexiblePrebookingPage'));
const PrebookListPage = lazy(() => import('../../pages/PrebookListPage'));
const AuctionsPage = lazy(() => import('../../pages/AuctionsPage'));
const Winner = lazy(() => import('../Winner'));
const UserDue = lazy(() => import('../../pages/UserDue'));
const CustomerDue = lazy(() => import('../../pages/CustomerDue'));

const accountantHome = (props) => (
    <HomePage
        {...props}
        basePath="/chit-fund/accountant"
        groupsOnly
        canCreateGroup={false}
        canDeleteGroup={false}
        canAddSubscriber={false}
        alwaysShowCreateGroup={false}
    />
);

const ChitFundAccountantLayout = () => {
    return (
        <SubscriberProvider>
            <AobProvider>
                <GroupsDetailsProvider>
                    <GroupDetailsProvider>
                        <CompanySubscriberProvider>
                            <CompanyLiveEventsProvider>
                                    <LedgerEntryProvider>
                                        <LedgerCategoryProvider>
                                            <ReceivablesProvider>
                                                <PayablesProvider>
                                                    <DashboardProvider>
                                                        <div className="min-h-screen bg-gray-50">
                                                            <ChitFundRouteSync />
                                                            <ChitFundAccountantNavbar />
                                                            <Suspense fallback={<Loading label="Loading..." />}>
                                                            <Switch>
                                                                <Route path="/chit-fund/accountant" exact render={accountantHome} />
                                                                <Route path="/chit-fund/accountant/home" render={accountantHome} />
                                                                <Route path="/chit-fund/accountant/dashboard" component={DashboardPage} />
                                                                <Route path="/chit-fund/accountant/ledger" component={Ledger} />
                                                                <Route path="/chit-fund/accountant/receivables" component={Receivables} />
                                                                <Route path="/chit-fund/accountant/payables" component={Payables} />
                                                                <Route path="/chit-fund/accountant/adaptive-groups/:groupId" component={AdaptiveGroupsPage} />
                                                                <Route exact path="/chit-fund/accountant/prebook-list" component={PrebookListPage} />
                                                                <Route exact path="/chit-fund/accountant/flexible-groups/:groupId/prebooking" component={FlexiblePrebookingPage} />
                                                                <Route exact path="/chit-fund/accountant/flexible-groups/:groupId" component={FlexibleGroupsPage} />
                                                                <Route path="/chit-fund/accountant/groups/:groupId/auctions/winner/:reserve/winner" component={Winner} />
                                                                <Route path="/chit-fund/accountant/groups/:groupId/auctions" component={AuctionsPage} />
                                                                <Route path="/chit-fund/accountant/groups/:groupId/auctions/*" component={AuctionsPage} />
                                                                <Route path="/chit-fund/accountant/groups/:groupId/your-due" component={UserDue} />
                                                                <Route path="/chit-fund/accountant/groups/:groupId/customer-due" component={CustomerDue} />
                                                                <Route path="/chit-fund/accountant/groups/:groupId" component={GroupsPage} />
                                                            </Switch>
                                                            </Suspense>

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
                                                    </DashboardProvider>
                                                </PayablesProvider>
                                            </ReceivablesProvider>
                                        </LedgerCategoryProvider>
                                    </LedgerEntryProvider>
                            </CompanyLiveEventsProvider>
                        </CompanySubscriberProvider>
                    </GroupDetailsProvider>
                </GroupsDetailsProvider>
            </AobProvider>
        </SubscriberProvider>
    );
};

export default ChitFundAccountantLayout;
