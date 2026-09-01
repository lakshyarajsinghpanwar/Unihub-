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
            <div className="fixed bottom-6 right-6 z-40">
                <button
                    onClick={() => setIsOpen(true)}
                    className="group relative flex items-center gap-2.5 px-4 py-3.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-slate-800 hover:from-blue-700 hover:to-indigo-700 text-white rounded-full shadow-2xl shadow-blue-500/40 hover:shadow-blue-500/60 hover:scale-105 active:scale-95 transition-all duration-300 font-black text-sm tracking-wide border border-white/20"
                    aria-label={`Ask ${meta.title}`}
                >
                    <div className="relative">
                        <FaRobot size={18} className="animate-pulse" />
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 border-2 border-blue-700 rounded-full" />
                    </div>
                    <span className="hidden md:inline">{meta.title}</span>
                    <span className="inline-block px-1.5 py-0.5 bg-white/20 rounded-md text-[9px] font-black uppercase tracking-wider">
                        {meta.badge.replace(' AI', '')}
                    </span>
                </button>
            </div>

            <AiDrawer isOpen={isOpen} onClose={() => setIsOpen(false)} />
        </>
    );
};

export default FloatingAiButton;
