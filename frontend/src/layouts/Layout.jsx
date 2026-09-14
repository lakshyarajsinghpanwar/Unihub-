import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import ErrorBoundary from '../components/ErrorBoundary';
import FloatingAiButton from '../components/AiAssistant/FloatingAiButton';

const Layout = ({ children, role }) => {
    const location = useLocation();

    useEffect(() => {
        if (location.hash === '#notifications-section' || location.state?.scrollToNotifications) {
            const focusNotificationSection = () => {
                const el = document.getElementById('notifications-section');
                if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    return true;
                }
                return false;
            };

            if (!focusNotificationSection()) {
                const timer = setTimeout(focusNotificationSection, 150);
                return () => clearTimeout(timer);
            }
        }
    }, [location.pathname, location.hash, location.state]);

    return (
        <ErrorBoundary>
            <div className="flex h-screen bg-gray-50 overflow-hidden relative">
                <ErrorBoundary>
                    <Sidebar role={role} />
                </ErrorBoundary>
                <div className="flex-1 flex flex-col ml-64 overflow-hidden">
                    <ErrorBoundary>
                        <Navbar />
                    </ErrorBoundary>
                    <main className="flex-1 overflow-y-auto p-8">
                        <ErrorBoundary key={location.pathname}>{children}</ErrorBoundary>
                    </main>
                </div>
                <ErrorBoundary>
                    <FloatingAiButton />
                </ErrorBoundary>
            </div>
        </ErrorBoundary>
    );
};

export default Layout;
