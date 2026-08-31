import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import ErrorBoundary from '../components/ErrorBoundary';

const Layout = ({ children, role }) => {
    return (
        <div className="flex h-screen bg-gray-50 overflow-hidden">
            <Sidebar role={role} />
            <div className="flex-1 flex flex-col ml-64 overflow-hidden">
                <Navbar />
                <main className="flex-1 overflow-y-auto p-8">
                    <ErrorBoundary>{children}</ErrorBoundary>
                </main>
            </div>
        </div>
    );
};

export default Layout;
