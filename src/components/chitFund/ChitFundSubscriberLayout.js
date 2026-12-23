import React, { Suspense, lazy, useEffect } from 'react';
import { Switch, Route, Redirect } from 'react-router-dom';
import { useSubscriberContext, SubscriberProvider } from '../../context/subscriber/SubscriberContext';
import { LanguageProvider } from '../../context/language_context';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Loading from '../Loading';

import SubscriberHeader from '../subscriber/layout/SubscriberHeader';
import SubscriberFooter from '../subscriber/layout/SubscriberFooter';

const SubscriberDashboard = lazy(() => import('../../pages/subscriber/SubscriberDashboard'));
const SubscriberGroups = lazy(() => import('../../pages/subscriber/SubscriberGroups'));
const SubscriberGroupDetails = lazy(() => import('../../pages/subscriber/SubscriberGroupDetails'));
const SubscriberLiveAuction = lazy(() => import('../../pages/subscriber/SubscriberLiveAuction'));
const SubscriberTransactions = lazy(() => import('../../pages/subscriber/SubscriberTransactions'));
const SubscriberProfile = lazy(() => import('../../pages/subscriber/SubscriberProfile'));
const SubscriberLogin = lazy(() => import('../../pages/subscriber/SubscriberLogin'));

const ChitFundSubscriberLayoutContent = () => {
    const { isAuthenticated } = useSubscriberContext();

    useEffect(() => {
        // Add class to body when subscriber layout mounts
        document.body.classList.add('subscriber-app');

        // Cleanup: remove class when component unmounts
        return () => {
            document.body.classList.remove('subscriber-app');
        };
    }, []);

    if (!isAuthenticated) {
        return (
            <div className="subscriber-layout">
                <Suspense fallback={<Loading label="Loading..." />}>
                <Switch>
                    <Route path="/chit-fund/subscriber/login" component={SubscriberLogin} />
                    <Route path="/chit-fund/subscriber">
                        <Redirect to="/chit-fund/subscriber/login" />
                    </Route>
                </Switch>
                </Suspense>
            </div>
        );
    }

    return (
        <LanguageProvider>
            <div className="subscriber-layout">
                <SubscriberHeader />
                <main className="subscriber-main-content">
                    <Suspense fallback={<Loading label="Loading..." />}>
                    <Switch>
                        <Route path="/chit-fund/subscriber" exact>
                            <Redirect to="/chit-fund/subscriber/groups" />
                        </Route>
                        <Route path="/chit-fund/subscriber/dashboard" component={SubscriberDashboard} />
                        <Route path="/chit-fund/subscriber/groups" exact component={SubscriberGroups} />
                        <Route path="/chit-fund/subscriber/groups/:groupId/:grpSubId/auction" component={SubscriberLiveAuction} />
                        <Route path="/chit-fund/subscriber/groups/:groupId/:grpSubId" component={SubscriberGroupDetails} />
                        <Route path="/chit-fund/subscriber/transactions" component={SubscriberTransactions} />
                        <Route path="/chit-fund/subscriber/profile" component={SubscriberProfile} />
                        <Route path="/chit-fund/subscriber/login">
                            <Redirect to="/chit-fund/subscriber/groups" />
                        </Route>
                    </Switch>
                    </Suspense>
                </main>
                <SubscriberFooter />
                <ToastContainer
                    position="top-center"
                    autoClose={3000}
                    hideProgressBar
                    newestOnTop
                    closeOnClick
                    rtl={false}
                    pauseOnFocusLoss
                    draggable
                    pauseOnHover
                />
            </div>
        </LanguageProvider>
    );
};

const ChitFundSubscriberLayout = () => {
    return (
        <SubscriberProvider>
            <ChitFundSubscriberLayoutContent />
        </SubscriberProvider>
    );
};

export default ChitFundSubscriberLayout;

