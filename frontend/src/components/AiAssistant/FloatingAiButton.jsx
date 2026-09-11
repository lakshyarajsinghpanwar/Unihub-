import { useState } from 'react';
import { FaRobot } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import AiDrawer, { getAssistantMeta } from './AiDrawer';

const FloatingAiButton = () => {
    const [isOpen, setIsOpen] = useState(false);
    const { user } = useAuth();
    const meta = getAssistantMeta(user);

    return (
        <>
            <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 pointer-events-auto">
                <button
                    onClick={() => setIsOpen(true)}
                    className="group relative flex items-center gap-2 px-3 py-2.5 sm:px-4 sm:py-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-slate-800 hover:from-blue-700 hover:to-indigo-700 text-white rounded-full shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/35 hover:scale-105 active:scale-95 transition-all duration-200 font-bold text-xs sm:text-sm tracking-wide border border-white/20 cursor-pointer"
                    aria-label={`Ask ${meta.title}`}
                >
                    <div className="relative">
                        <FaRobot size={16} className="animate-pulse text-blue-200" />
                        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-400 border border-blue-700 rounded-full" />
                    </div>
                    <span className="hidden md:inline font-bold">{meta.title}</span>
                    <span className="inline-block px-1.5 py-0.2 bg-white/20 rounded-md text-[9px] font-black uppercase tracking-wider">
                        {meta.badge.replace(' AI', '')}
                    </span>
                </button>
            </div>

            <AiDrawer isOpen={isOpen} onClose={() => setIsOpen(false)} />
        </>
    );
};

export default FloatingAiButton;
