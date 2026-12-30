import React, { Suspense, lazy } from 'react';
import { Switch, Route } from 'react-router-dom';
import Loading from '../Loading';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Chit Fund User Contexts (Full access for business owner)
import { SubscriberProvider } from '../../context/subscriber/SubscriberContext';
import { EmployeeProvider } from '../../context/employee_context';
import { AobProvider } from '../../context/aob_context';
import { CollectorAreaProvider } from '../../context/collectorArea_context';
import { DashboardProvider } from '../../context/dashboard_context';
import { GroupsDetailsProvider } from '../../context/groups_context';
import { GroupDetailsProvider } from '../../context/group_context';
import { CompanySubscriberProvider } from '../../context/companysubscriber_context';
import { CompanyLiveEventsProvider } from '../../context/companyLiveEvents_context';
import { LedgerEntryProvider } from '../../context/ledgerEntry_context';
import { LedgerCategoryProvider } from '../../context/ledgerCategory_context';
import { ReceivablesProvider } from '../../context/receivables_context';
import { PayablesProvider } from '../../context/payables_context';
import { ProductProvider } from '../../context/product_context';
import { BillingProvider } from '../../context/billing_context';
import { ChitHomeProvider } from '../../context/chitHome_context';
import BillingAppGuards from '../BillingAppGuards';
import ChitFundRouteSync from './ChitFundRouteSync';

// Chit Fund User Components
import Navbar from '../Navbar';
import Sidebar from '../Sidebar';
import ChitFundAppMenuBar from './ChitFundAppMenuBar';
import { CHIT_BASE_PATH } from './chitFundMenuItems';

const HomePage = lazy(() => import('../../pages/HomePage'));
const Company = lazy(() => import('../Company'));
const GroupsPage = lazy(() => import('../../pages/GroupsPage'));
const AdaptiveGroupsPage = lazy(() => import('../../pages/AdaptiveGroupsPage'));
const FlexibleGroupsPage = lazy(() => import('../../pages/FlexibleGroupsPage'));
const FlexiblePrebookingPage = lazy(() => import('../../pages/FlexiblePrebookingPage'));
const PrebookListPage = lazy(() => import('../../pages/PrebookListPage'));
const SingleEmployeePage = lazy(() => import('../../pages/SingleEmployeePage'));
const AddAob = lazy(() => import('../AddAob'));
const DashboardPage = lazy(() => import('../../pages/DashboardPage'));
const Ledger = lazy(() => import('../../pages/Ledger'));
const Receivables = lazy(() => import('../../pages/Receivables'));
const Payables = lazy(() => import('../../pages/Payables'));
const ProductsPage = lazy(() => import('../../pages/ProductsPage'));
const MyBillingPage = lazy(() => import('../../pages/MyBillingPage'));
const Subscribers = lazy(() => import('../Subscribers'));
const GroupStepForm = lazy(() => import('../../pages/MultiStepGroupCreation_New/MultiStepForm'));
const SubscriberStepForm = lazy(() => import('../../pages/MultiStepCustomerCreation/SubscriberStepForm'));
const Help = lazy(() => import('../../pages/Help'));
const Faq = lazy(() => import('../../pages/Faq'));
const AdminSettings = lazy(() => import('../AdminSettings'));
const PersonalSettings = lazy(() => import('../PersonalSettings'));
const AddSub = lazy(() => import('../../pages/AddSub'));
const AddSubcriber = lazy(() => import('../../pages/AddSubcriber'));
const AuctionsPage = lazy(() => import('../../pages/AuctionsPage'));
const Winner = lazy(() => import('../Winner'));
const SubscriberProfile = lazy(() => import('../../pages/SubscriberProfile'));
const SubscriberPasswordUpdate = lazy(() => import('../../pages/SubscriberPasswordUpdate'));
const UserDue = lazy(() => import('../../pages/UserDue'));
const CustomerDue = lazy(() => import('../../pages/CustomerDue'));

const ChitFundUserLayout = () => {
    return (
        <SubscriberProvider>
            <EmployeeProvider>
                <AobProvider>
                    <CollectorAreaProvider>
                        <DashboardProvider>
                            <GroupsDetailsProvider>
                                <GroupDetailsProvider>
                                    <CompanySubscriberProvider>
                                        <CompanyLiveEventsProvider>
                                            <LedgerEntryProvider>
                                                <LedgerCategoryProvider>
                                                    <PayablesProvider>
                                                        <ProductProvider>
                                                            <BillingProvider appCode="CHIT_FUND" billingPath="/chit-fund/user/billing">
                                                                <ChitHomeProvider>
                                                                <ReceivablesProvider>
                                                                <BillingAppGuards>
                                                                <div className="min-h-screen bg-gray-50">
                                                                    <ChitFundRouteSync />
                                                                    <Navbar />
                                                                    {/* Spacer for fixed top navbar (h-20) */}
                                                                    <div className="h-20" aria-hidden="true" />
                                                                    <ChitFundAppMenuBar basePath={CHIT_BASE_PATH} />
                                                                    <Sidebar />
                                                                    <main className="main-content" style={{
                                                                        paddingTop: '0',
                                                                        minHeight: 'calc(100vh - 130px)',
                                                                        paddingLeft: '0',
                                                                        paddingRight: '0',
                                                                        paddingBottom: '0'
                                                                    }}>
                                                                        <Suspense fallback={<Loading label="Loading..." />}>
                                                                        <Switch>
                                                                            {/* Chit Fund User Routes (Full Business Owner Access) */}
                                                                            <Route path="/chit-fund/user" exact component={HomePage} />
                                                                            <Route path="/chit-fund/user/home" component={HomePage} />
                                                                            <Route path="/chit-fund/user/companies" component={Company} />
                                                                            <Route path="/chit-fund/user/subscribers" component={Subscribers} />
                                                                            <Route path="/chit-fund/user/subscriber/:id/update-password" component={SubscriberPasswordUpdate} />
                                                                            <Route path="/chit-fund/user/subscriber/:id" component={SubscriberProfile} />
                                                                            <Route path="/chit-fund/user/adaptive-groups/:groupId" component={AdaptiveGroupsPage} />
                                                                            <Route exact path="/chit-fund/user/prebook-list" component={PrebookListPage} />
                                                                            <Route exact path="/chit-fund/user/flexible-groups/:groupId/prebooking" component={FlexiblePrebookingPage} />
                                                                            <Route exact path="/chit-fund/user/flexible-groups/:groupId" component={FlexibleGroupsPage} />
                                                                            <Route path="/chit-fund/user/groups/:groupId/auctions/winner/:reserve/winner" component={Winner} />
                                                                            <Route path="/chit-fund/user/groups/:groupId/auctions" component={AuctionsPage} />
                                                                            <Route path="/chit-fund/user/groups/:groupId/auctions/*" component={AuctionsPage} />
                                                                            <Route path="/chit-fund/user/groups/:groupId/your-due" component={UserDue} />
                                                                            <Route path="/chit-fund/user/groups/:groupId/customer-due" component={CustomerDue} />
                                                                            <Route path="/chit-fund/user/groups/:groupId" component={GroupsPage} />
                                                                            <Route
                                                                                exact
                                                                                path="/chit-fund/user/groups"
                                                                                render={() => (
                                                                                    <HomePage
                                                                                        basePath="/chit-fund/user"
                                                                                        groupsOnly
                                                                                        alwaysShowCreateGroup
                                                                                        canCreateGroup
                                                                                    />
                                                                                )}
                                                                            />
                                                                            <Route path="/chit-fund/user/addcompanymultisubscriber/:membershipId" component={SubscriberStepForm} />
                                                                            <Route path="/chit-fund/user/employees" component={SingleEmployeePage} />
                                                                            <Route path="/chit-fund/user/aob" component={AddAob} />
                                                                            <Route path="/chit-fund/user/dashboard" component={DashboardPage} />
                                                                            <Route path="/chit-fund/user/ledger" component={Ledger} />
                                                                            <Route path="/chit-fund/user/receivables" component={Receivables} />
                                                                            <Route path="/chit-fund/user/payables" component={Payables} />
                                                                            <Route path="/chit-fund/user/products" component={ProductsPage} />
                                                                            <Route path="/chit-fund/user/billing" component={MyBillingPage} />
                                                                            <Route path="/chit-fund/user/startagroup" component={GroupStepForm} />
                                                                            <Route path="/chit-fund/user/help" component={Help} />
                                                                            <Route path="/chit-fund/user/Faq" component={Faq} />
                                                                            <Route path="/chit-fund/user/adminsettings" component={AdminSettings} />
                                                                            <Route path="/chit-fund/user/personalsettings" component={PersonalSettings} />
                                                                            <Route exact path="/chit-fund/user/addgroupsubscriber/:groupId" component={AddSub} />
                                                                            <Route path="/chit-fund/user/addgroupsubscriber/:groupId/addnew" component={AddSubcriber} />
                                                                            <Route path="/chit-fund/user/addgroupsubscriber/:groupId/addcompanysubcriber" component={Subscribers} />
                                                                        </Switch>
                                                                        </Suspense>
                                                                    </main>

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
                                                                </BillingAppGuards>
                                                                </ReceivablesProvider>
                                                                </ChitHomeProvider>
                                                            </BillingProvider>
                                                        </ProductProvider>
                                                    </PayablesProvider>
                                                </LedgerCategoryProvider>
                                            </LedgerEntryProvider>
                                        </CompanyLiveEventsProvider>
                                    </CompanySubscriberProvider>
                                </GroupDetailsProvider>
                            </GroupsDetailsProvider>
                        </DashboardProvider>
                    </CollectorAreaProvider>
                </AobProvider>
            </EmployeeProvider>
        </SubscriberProvider>
    );
};

export default ChitFundUserLayout;
