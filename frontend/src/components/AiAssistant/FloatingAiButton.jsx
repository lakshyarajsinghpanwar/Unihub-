import { useState, useEffect, useCallback } from 'react';
import { FaTimes, FaUndo } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import AiDrawer, { getAssistantMeta } from './AiDrawer';
import UniHubAIIcon from './UniHubAIIcon';

const FloatingAiButton = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [isHidden, setIsHidden] = useState(() => {
        return localStorage.getItem('unihub_ai_launcher_hidden') === 'true';
    });
    const { user } = useAuth();
    const meta = getAssistantMeta(user);

    // Listen for custom events to open or restore the assistant from Navbar or other controls
    useEffect(() => {
        const handleOpenEvent = () => {
            setIsHidden(false);
            localStorage.removeItem('unihub_ai_launcher_hidden');
            setIsOpen(true);
        };

        const handleRestoreEvent = () => {
            setIsHidden(false);
            localStorage.removeItem('unihub_ai_launcher_hidden');
        };

        window.addEventListener('unihub:open-ai-assistant', handleOpenEvent);
        window.addEventListener('unihub:restore-ai-launcher', handleRestoreEvent);

        return () => {
            window.removeEventListener('unihub:open-ai-assistant', handleOpenEvent);
            window.removeEventListener('unihub:restore-ai-launcher', handleRestoreEvent);
        };
    }, []);

    const handleHideLauncher = useCallback((e) => {
        e.stopPropagation();
        setIsHidden(true);
        localStorage.setItem('unihub_ai_launcher_hidden', 'true');
    }, []);

    const handleRestoreLauncher = useCallback(() => {
        setIsHidden(false);
        localStorage.removeItem('unihub_ai_launcher_hidden');
    }, []);

    return (
        <>
            {/* If launcher is hidden, show a minimal, unobtrusive persistent restore control */}
            {isHidden ? (
                <div className="fixed bottom-4 right-4 z-30 pointer-events-auto">
                    <button
                        type="button"
                        onClick={handleRestoreLauncher}
                        title="Restore UniHub AI Assistant"
                        aria-label="Restore UniHub AI Assistant"
                        className="group flex items-center gap-1.5 px-2.5 py-1.5 bg-white/95 hover:bg-blue-50 text-slate-600 hover:text-blue-600 border border-slate-200/90 hover:border-blue-300 rounded-full shadow-md hover:shadow-lg transition-all text-xs font-semibold cursor-pointer active:scale-95"
                    >
                        <UniHubAIIcon size={18} />
                        <span className="text-[11px] font-bold text-slate-500 group-hover:text-blue-600">AI</span>
                        <FaUndo size={9} className="text-slate-400 group-hover:text-blue-500 ml-0.5" />
                    </button>
                </div>
            ) : (
                /* Collapsed Floating Robot Launcher */
                <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 pointer-events-auto">
                    <div className="relative inline-flex items-center justify-center">
                        {/* Small white circular X button at top-right to hide floating launcher */}
                        <button
                            type="button"
                            onClick={handleHideLauncher}
                            title="Hide UniHub AI Assistant"
                            aria-label="Hide UniHub AI Assistant"
                            className="absolute -top-2 -right-2 z-10 w-5 h-5 bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-800 border border-slate-200/90 rounded-full flex items-center justify-center shadow-sm transition-colors cursor-pointer active:scale-90"
                        >
                            <FaTimes size={9} />
                        </button>

                        {/* Small Floating Robot Button - Medium-Dark Slate (#334155) with subtle 3D elevation */}
                        <button
                            type="button"
                            onClick={() => setIsOpen(true)}
                            title={`Open UniHub AI Assistant (${meta.title})`}
                            aria-label="Open UniHub AI Assistant"
                            className="group relative flex items-center justify-center w-[56px] h-[56px] bg-[#334155] hover:bg-[#3b4b61] rounded-2xl border border-slate-600/50 border-t-white/20 shadow-[0_10px_20px_-3px_rgba(15,23,42,0.25),0_4px_6px_-2px_rgba(15,23,42,0.15),inset_0_1px_0_rgba(255,255,255,0.15)] hover:shadow-[0_14px_24px_-3px_rgba(15,23,42,0.28),0_6px_8px_-2px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,0.2)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 cursor-pointer"
                        >
                            <UniHubAIIcon size="floating" className="group-hover:scale-105 transition-transform duration-200" />
                            {/* Small green online/status indicator dot */}
                            <span
                                className="absolute bottom-1 right-1 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-[#334155] shadow-2xs"
                                title="AI Assistant Ready"
                            />
                        </button>
                    </div>
                </div>
            )}

            {/* Expanded AI Assistant Drawer */}
            <AiDrawer isOpen={isOpen} onClose={() => setIsOpen(false)} />
        </>
    );
};

export default FloatingAiButton;
