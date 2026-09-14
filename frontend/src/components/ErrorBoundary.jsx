import { Component } from 'react';
import { FaExclamationTriangle } from 'react-icons/fa';

class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, message: '' };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, message: error?.message || 'Something went wrong while rendering this page.' };
    }

    componentDidCatch(error, info) {
        console.error('[ErrorBoundary]', error, info?.componentStack);
    }

    componentDidUpdate(prevProps) {
        if (this.state.hasError && (this.props.children !== prevProps.children || this.props.resetKey !== prevProps.resetKey)) {
            this.setState({ hasError: false, message: '' });
        }
    }

    handleReload = () => {
        window.location.reload();
    };

    render() {
        if (this.state.hasError) {
            return (
                <div className="flex items-center justify-center min-h-[60vh]">
                    <div className="bg-white border border-red-200 rounded-2xl shadow-sm p-10 text-center max-w-md">
                        <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                        <h3 className="text-lg font-black text-gray-900">Page Error</h3>
                        <p className="text-sm text-gray-600 mt-2">
                            {this.state.message || 'An unexpected error occurred while rendering this page.'}
                        </p>
                        <button
                            onClick={this.handleReload}
                            className="mt-5 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition"
                        >
                            Reload Page
                        </button>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}

export default ErrorBoundary;