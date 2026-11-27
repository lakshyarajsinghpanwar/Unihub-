import { useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import { FaSpinner, FaExclamationCircle } from 'react-icons/fa';

export const SECURITY_API = `${API_BASE_URL}/api/security`;

export const INCIDENT_TYPES = [
    'Unauthorized Access',
    'Trespassing',
    'Theft / Burglary',
    'Vandalism / Property Damage',
    'Physical Altercation',
    'Harassment / Misconduct',
    'Traffic / Parking Violation',
    'Noise Disturbance',
    'Suspicious Activity',
    'Medical Emergency',
    'Fire Incident',
    'Other'
];

export const INCIDENT_STATUSES = [
    'Reported',
    'Under Investigation',
    'Escalated',
    'Resolved',
    'Closed'
];

export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];

export const GATES = [
    'Gate 1 (Main Gate)',
    'Gate 2 (Hostel Gate)',
    'Gate 3 (Service Gate)',
    'Gate 4 (Sports Complex)'
];

export const PERSON_CATEGORIES = [
    'Student',
    'Teaching Staff',
    'Non-Teaching Staff',
    'Visitor',
    'Vendor / Service Personnel',
    'Other'
];

export const VEHICLE_TYPES = [
    'Pedestrian / None',
    'Two Wheeler',
    'Four Wheeler',
    'Heavy Vehicle / Bus / Truck'
];

export const VISIT_PURPOSES = [
    'Official Meeting',
    'Parent / Guardian Visit',
    'Vendor / Delivery',
    'Campus Tour',
    'Event / Seminar',
    'Maintenance Work',
    'Interview / Recruitment',
    'Other'
];

export const ID_PROOF_TYPES = [
    'Government ID',
    'Aadhaar Card',
    'Driving License',
    'Voter ID',
    'Passport',
    'Student ID',
    'Other'
];

export const ALERT_CATEGORIES = [
    'General Security',
    'Emergency Lockdown',
    'Weather Warning',
    'Traffic & Gate Closure',
    'Safety Advisory',
    'Hostel Alert',
    'Evacuation Notice',
    'Suspicious Person / Vehicle',
    'Other'
];

export const LOST_FOUND_CATEGORIES = [
    'Electronics & Gadgets',
    'Identity Cards & Wallets',
    'Keys & Locks',
    'Books & Stationery',
    'Clothing & Accessories',
    'Bags & Backpacks',
    'Watches & Jewelry',
    'Documents & Certificates',
    'Other'
];

export const HAZARD_TYPES = [
    'Fire Hazard / Extinguisher Defect',
    'Electrical Hazard / Exposed Wiring',
    'Blocked Emergency Exit',
    'Structural / Ceiling / Glass Damage',
    'Slip, Trip or Fall Hazard',
    'Chemical / Lab Spillage',
    'Broken Staircase / Railing',
    'Inadequate Lighting / Dark Zone',
    'Suspicious Condition',
    'Security Vulnerability',
    'Other Safety Hazard'
];

export const STATUS_STYLES = {
    // Incidents
    Reported: 'bg-blue-50 text-blue-700 border-blue-200',
    'Under Investigation': 'bg-purple-50 text-purple-700 border-purple-200',
    Escalated: 'bg-rose-50 text-rose-700 border-rose-200',
    Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Closed: 'bg-slate-100 text-slate-600 border-slate-200',
    
    // Visitors
    'Checked In': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Checked Out': 'bg-slate-100 text-slate-600 border-slate-200',
    Overstayed: 'bg-amber-50 text-amber-700 border-amber-200',
    Flagged: 'bg-rose-50 text-rose-700 border-rose-200',

    // Gates
    Entry: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Exit: 'bg-amber-50 text-amber-700 border-amber-200',

    // Alerts
    Active: 'bg-amber-50 text-amber-700 border-amber-200',
    Acknowledged: 'bg-sky-50 text-sky-700 border-sky-200',
    Expired: 'bg-slate-100 text-slate-600 border-slate-200',

    // Lost & Found
    Found: 'bg-sky-50 text-sky-700 border-sky-200',
    'Held in Security Office': 'bg-amber-50 text-amber-700 border-amber-200',
    'Claim Pending': 'bg-purple-50 text-purple-700 border-purple-200',
    Claimed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Returned: 'bg-teal-50 text-teal-700 border-teal-200',
    Archived: 'bg-slate-100 text-slate-600 border-slate-200',

    // Safety
    'Inspection In Progress': 'bg-purple-50 text-purple-700 border-purple-200',
    'Action Ordered': 'bg-amber-50 text-amber-700 border-amber-200',
    'False Alarm': 'bg-slate-100 text-slate-600 border-slate-200',

    // Severities
    Critical: 'bg-rose-100 text-rose-800 border-rose-300 font-bold',
    High: 'bg-orange-100 text-orange-800 border-orange-300 font-bold',
    Medium: 'bg-amber-50 text-amber-700 border-amber-200 font-semibold',
    Low: 'bg-slate-100 text-slate-700 border-slate-200',
    Informational: 'bg-sky-50 text-sky-700 border-sky-200'
};

export const StatusPill = ({ status, unknown }) => {
    const label = status || '—';
    const cls = STATUS_STYLES[status] || 'bg-slate-100 text-slate-600 border-slate-200';
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cls}`}>
            {status ? label : (unknown || '—')}
        </span>
    );
};

export const SeverityPill = ({ severity }) => {
    const label = severity || 'Medium';
    const cls = STATUS_STYLES[label] || 'bg-slate-100 text-slate-700 border-slate-200';
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] border ${cls}`}>
            {label}
        </span>
    );
};

export const formatDate = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    if (isNaN(d)) return '—';
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const formatTime = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    if (isNaN(d)) return value;
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
};

export const useAuthConfig = () => {
    const token = localStorage.getItem('token');
    return useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);
};

export const SecurityPageHeader = ({ icon: Icon, title, subtitle, action }) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200">
        <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
                {Icon && (
                    <span className="p-1.5 rounded-lg bg-slate-100 text-slate-700 text-sm">
                        <Icon />
                    </span>
                )}
                <span>{title}</span>
            </h1>
            {subtitle && <p className="text-slate-500 text-xs mt-0.5">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
    </div>
);

export const SummaryStrip = ({ items }) => (
    <div className="bg-white border border-slate-200/90 rounded-xl px-4 py-2.5 shadow-2xs flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        {items.map((it, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">{it.label}:</span>
                <span className={`font-bold ${it.color || 'text-slate-800'}`}>{it.value ?? 0}</span>
                {idx < items.length - 1 && <span className="text-slate-300 ml-3.5 hidden sm:inline">|</span>}
            </div>
        ))}
    </div>
);

export const inputCls = 'w-full border border-slate-200 rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 transition-colors placeholder:text-slate-400';
export const selectCls = 'w-full border border-slate-200 rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 transition-colors';
export const labelCls = 'block text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1';

export const btnPrimary = 'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-blue-600 text-white rounded-lg text-xs font-bold transition-colors shadow-2xs disabled:opacity-50';
export const btnDanger = 'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition-colors shadow-2xs disabled:opacity-50';
export const btnAmber = 'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-colors shadow-2xs disabled:opacity-50';
export const btnGhost = 'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors shadow-2xs';

export const btnActionEye = 'p-1.5 text-slate-600 hover:text-blue-700 bg-white hover:bg-blue-50 border border-slate-200 rounded-lg transition-colors shadow-2xs inline-flex items-center justify-center';
export const btnActionEdit = 'p-1.5 text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors shadow-2xs inline-flex items-center justify-center';
export const btnActionDanger = 'p-1.5 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors shadow-2xs inline-flex items-center justify-center';
export const btnActionSuccess = 'p-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors shadow-2xs inline-flex items-center justify-center';

export const modalBackdrop = 'fixed inset-0 bg-slate-900/40 backdrop-blur-2xs flex items-center justify-center z-50 p-4';
export const modalPanel = 'bg-white rounded-xl border border-slate-200/90 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150';

export const EmptyState = ({ icon: Icon, title, sub }) => (
    <div className="px-4 py-8 text-center text-slate-400">
        {Icon && <div className="text-2xl mb-1.5 text-slate-300"><Icon className="mx-auto" /></div>}
        <div className="font-semibold text-slate-700 text-xs sm:text-sm">{title}</div>
        {sub && <div className="text-[11px] text-slate-400 mt-0.5 max-w-md mx-auto">{sub}</div>}
    </div>
);

export const LoadingState = ({ message = 'Loading records…' }) => (
    <div className="px-4 py-12 text-center text-slate-400">
        <FaSpinner className="mx-auto text-2xl animate-spin text-blue-600 mb-2" />
        <div className="text-xs font-medium text-slate-500">{message}</div>
    </div>
);

export const ErrorState = ({ message = 'Unable to load data. Please try again.', onRetry }) => (
    <div className="px-4 py-6 text-center text-rose-600 bg-rose-50/50 rounded-xl border border-rose-100 m-4">
        <FaExclamationCircle className="mx-auto text-xl text-rose-500 mb-1" />
        <div className="text-xs font-semibold">{message}</div>
        {onRetry && (
            <button onClick={onRetry} className="mt-2 px-3 py-1 text-xs font-semibold bg-white border border-rose-200 rounded-lg hover:bg-rose-50 text-rose-700">
                Try Again
            </button>
        )}
    </div>
);
