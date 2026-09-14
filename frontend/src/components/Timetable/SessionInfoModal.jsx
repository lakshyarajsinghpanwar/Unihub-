import { useEffect } from 'react';
import { 
    FaBookOpen, FaFlask, FaTimes, FaUserTie, 
    FaMapMarkerAlt, FaLayerGroup, FaGraduationCap, FaBuilding
} from 'react-icons/fa';
import { getSubjectColor } from '../../utils/subjectColors';

/**
 * SessionInfoModal
 * Professional, compact Session Information modal for UniHub Timetable.
 * Used across Teaching Staff and Student views.
 */
const SessionInfoModal = ({ slot, onClose }) => {
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onClose?.();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    if (!slot) return null;

    // Resolve slot properties safely from direct props or nested raw
    const raw = slot.raw || {};
    const subject = slot.subject || raw.subject || 'Academic Session';
    const isLab = Boolean(
        slot.isLab || 
        raw.isLab || 
        String(subject).toLowerCase().includes('lab') ||
        String(subject).toLowerCase().includes('practical')
    );
    const isContinuation = Boolean(
        slot.isContinuation || 
        raw.isContinuation || 
        String(subject).toLowerCase().includes('(cont')
    );

    // Clean subject title without (cont.)
    const cleanSubject = String(subject).replace(/\s*\(\s*cont\.?\s*\)/gi, '').trim();

    // Instructor name
    const instructor = 
        slot.facultyName || 
        slot.teachingStaffName || 
        slot.instructorName || 
        raw.teachingStaffName || 
        'Assigned Faculty';

    // Academic meta
    const division = slot.division || raw.division || '—';
    const semester = slot.semester || raw.semester || '—';
    const day = slot.day || raw.day || 'Scheduled Day';
    
    // Period & Time
    const slotLabel = 
        slot.slotLabel || 
        raw.slotLabel || 
        (slot.slotIndex !== undefined 
            ? `Period ${typeof slot.slotIndex === 'number' ? slot.slotIndex + 1 : slot.slotIndex}` 
            : 'Class Period');
            
    const slotTime = slot.slotTime || slot.timing || raw.slotTime || raw.timing || '';

    // Location
    const roomName = slot.roomName || raw.roomName || 'TBA';
    const buildingName = slot.buildingName || raw.buildingName || '';

    // Color theme matching the subject
    const colorInfo = getSubjectColor(cleanSubject, isLab);

    return (
        <div 
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="session-modal-title"
        >
            <div 
                className={`bg-white w-full max-w-md rounded-xl shadow-xl border border-slate-200 flex flex-col overflow-hidden ${colorInfo.modal.topBorder} border-t-4`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* ── HEADER ── */}
                <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
                    <div className="flex items-center gap-2.5">
                        <div className={`p-2 rounded-lg border shrink-0 ${colorInfo.modal.iconBg}`}>
                            {isLab ? <FaFlask size={15} /> : <FaBookOpen size={15} />}
                        </div>
                        <div>
                            <h3 id="session-modal-title" className="text-sm font-bold text-slate-900 leading-tight">
                                Session Information
                            </h3>
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-0.5">
                                {day} · {slotLabel}{slotTime ? ` (${slotTime})` : ''}
                            </p>
                        </div>
                    </div>
                    <button 
                        type="button"
                        onClick={onClose}
                        aria-label="Close session information"
                        className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
                    >
                        <FaTimes size={14} />
                    </button>
                </div>

                {/* ── BODY ── */}
                <div className="p-5 space-y-4 text-xs">
                    {/* Course / Subject Card */}
                    <div className={`p-3.5 rounded-lg border ${colorInfo.modal.cardBg}`}>
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                            COURSE / SUBJECT
                        </span>
                        <div className="flex flex-wrap items-center gap-2 justify-between">
                            <span className="font-bold text-sm text-slate-900">
                                {cleanSubject}
                            </span>
                            <div className="flex items-center gap-1.5">
                                {isLab ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-bold rounded border border-amber-300">
                                        <FaFlask size={8} /> Laboratory Practical
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-bold rounded border border-blue-200">
                                        <FaBookOpen size={8} /> Theory Lecture
                                    </span>
                                )}
                                {isContinuation && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 bg-slate-200 text-slate-700 text-[9px] font-bold rounded border border-slate-300">
                                        Continuation
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Metadata Grid */}
                    <div className="grid grid-cols-2 gap-2.5">
                        {/* Instructor */}
                        <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/80">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                                INSTRUCTOR
                            </span>
                            <div className="flex items-center gap-1.5 font-bold text-slate-800">
                                <FaUserTie size={11} className="text-slate-400 shrink-0" />
                                <span className="truncate" title={instructor}>{instructor}</span>
                            </div>
                        </div>

                        {/* Session Type */}
                        <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/80">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                                SESSION TYPE
                            </span>
                            <div className="font-bold text-slate-800">
                                {isLab ? 'Lab' : 'Theory'}
                            </div>
                        </div>

                        {/* Division */}
                        <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/80">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                                DIVISION
                            </span>
                            <div className="flex items-center gap-1.5 font-bold text-slate-800">
                                <FaLayerGroup size={11} className="text-slate-400 shrink-0" />
                                <span>{division}</span>
                            </div>
                        </div>

                        {/* Semester */}
                        <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/80">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                                SEMESTER
                            </span>
                            <div className="flex items-center gap-1.5 font-bold text-slate-800">
                                <FaGraduationCap size={12} className="text-slate-400 shrink-0" />
                                <span>Semester {semester}</span>
                            </div>
                        </div>

                        {/* Room */}
                        <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/80">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                                ROOM
                            </span>
                            <div className="flex items-center gap-1.5 font-bold text-slate-800">
                                <FaMapMarkerAlt size={11} className="text-slate-400 shrink-0" />
                                <span className="truncate">{roomName}</span>
                            </div>
                        </div>

                        {/* Building */}
                        <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/80">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                                BUILDING
                            </span>
                            <div className="flex items-center gap-1.5 font-bold text-slate-800">
                                <FaBuilding size={11} className="text-slate-400 shrink-0" />
                                <span className="truncate">{buildingName || 'Campus Main'}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── FOOTER ── */}
                <div className="p-3.5 bg-slate-50/90 border-t border-slate-100 flex justify-end">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-bold rounded-lg hover:bg-slate-100 hover:text-slate-900 transition shadow-2xs cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-slate-400"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SessionInfoModal;
