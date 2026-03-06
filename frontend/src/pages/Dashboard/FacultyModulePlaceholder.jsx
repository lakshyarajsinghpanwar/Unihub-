import { useLocation, useNavigate } from 'react-router-dom';
import { FaTools, FaChevronLeft } from 'react-icons/fa';

const FacultyModulePlaceholder = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const path = location.pathname.split('/').pop() || '';
    const moduleName = path.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

    return (
        <div className="max-w-4xl mx-auto py-20 px-4 text-center">
            <div className="mb-10 inline-block p-8 bg-blue-50 text-blue-600 rounded-[40px] shadow-2xl shadow-blue-500/10 animate-bounce">
                <FaTools size={60} />
            </div>
            <h1 className="text-4xl font-black text-gray-900 mb-4">{moduleName}</h1>
            <p className="text-gray-500 font-bold text-lg uppercase tracking-widest mb-10">Module Under Integration</p>

            <div className="bg-white p-10 rounded-[40px] shadow-2xl shadow-gray-200/50 border border-gray-100 mb-12">
                <p className="text-gray-600 font-medium leading-relaxed max-w-lg mx-auto">
                    This module is part of the new <strong>Position-Based Feature Set</strong>.
                    It has been dynamically enabled for your position and is currently being integrated with the university core systems.
                </p>
            </div>

            <button
                onClick={() => navigate(-1)}
                className="inline-flex items-center gap-3 px-8 py-4 bg-gray-900 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-2xl hover:bg-gray-800 transition-all active:scale-95"
            >
                <FaChevronLeft /> Back to Dashboard
            </button>
        </div>
    );
};

export default FacultyModulePlaceholder;
