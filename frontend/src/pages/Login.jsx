import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { 
    FaEye, 
    FaEyeSlash, 
    FaGraduationCap, 
    FaChalkboardTeacher, 
    FaUserTie, 
    FaUserShield, 
    FaLock, 
    FaInfoCircle, 
    FaExclamationCircle,
    FaSpinner,
    FaEnvelope
} from 'react-icons/fa';

const ROLE_OPTIONS = [
    {
        id: 'student',
        tabId: 'role-tab-student',
        label: 'Student',
        icon: FaGraduationCap,
        description: 'Coursework, grades, attendance & campus services'
    },
    {
        id: 'faculty',
        tabId: 'role-tab-faculty',
        label: 'Teaching Staff',
        icon: FaChalkboardTeacher,
        description: 'Course management, attendance & academic evaluations'
    },
    {
        id: 'staff',
        tabId: 'role-tab-staff',
        label: 'Non-Teaching Staff',
        icon: FaUserTie,
        description: 'Campus operations, facility & administrative workflows'
    },
    {
        id: 'admin',
        tabId: 'role-tab-admin',
        label: 'Admin',
        icon: FaUserShield,
        description: 'System administration, security & governance'
    }
];

const Login = () => {
    const [formData, setFormData] = useState({ email: '', password: '', role: 'student' });
    const { user, login } = useAuth();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [authError, setAuthError] = useState('');

    // If user is already authenticated, redirect to their role dashboard
    useEffect(() => {
        if (user) {
            const dest = user.role === 'admin' ? '/admin'
                : user.role === 'faculty' ? '/faculty'
                    : user.role === 'staff' ? '/staff'
                        : '/student';
            navigate(dest, { replace: true });
        }
    }, [user, navigate]);

    const handleRoleChange = (newRole) => {
        setFormData(prev => ({ ...prev, role: newRole }));
        if (authError) setAuthError('');
    };

    const handleInputChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
        if (authError) setAuthError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (loading) return;
        setLoading(true);
        setAuthError('');

        const res = await login(formData.email.trim(), formData.password, formData.role);
        if (!res.success) {
            setAuthError(res.error || 'Authentication failed');
            toast.error(res.error);
        }
        setLoading(false);
    };

    const activeRoleObj = ROLE_OPTIONS.find(r => r.id === formData.role) || ROLE_OPTIONS[0];

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between relative overflow-hidden">
            <ToastContainer />

            {/* ── 3D-Inspired Subtle University Background ── */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden select-none" aria-hidden="true">
                {/* Soft institutional ambient background glows */}
                <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[850px] h-[400px] bg-blue-100/40 rounded-full blur-3xl" />
                <div className="absolute bottom-[-100px] left-10 w-[550px] h-[350px] bg-slate-200/40 rounded-full blur-3xl" />
                <div className="absolute top-1/3 right-[-80px] w-[500px] h-[400px] bg-blue-50/50 rounded-full blur-3xl" />

                {/* Background Network Grid Lines */}
                <svg className="absolute inset-0 w-full h-full opacity-25" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
                    <defs>
                        <pattern id="unihub-academic-network" width="64" height="64" patternUnits="userSpaceOnUse">
                            <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#94a3b8" strokeWidth="0.5" strokeDasharray="3 4" opacity="0.35" />
                            <circle cx="0" cy="0" r="1.5" fill="#64748b" opacity="0.3" />
                            <circle cx="64" cy="0" r="1.5" fill="#64748b" opacity="0.3" />
                            <circle cx="0" cy="64" r="1.5" fill="#64748b" opacity="0.3" />
                            <circle cx="64" cy="64" r="1.5" fill="#64748b" opacity="0.3" />
                            <circle cx="32" cy="32" r="1" fill="#3b82f6" opacity="0.25" />
                        </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#unihub-academic-network)" />
                </svg>

                {/* 1. Top-Left: Isometric University Administration Hall */}
                <div className="absolute top-8 left-4 lg:left-12 xl:left-20 opacity-30 xl:opacity-40 hidden md:block transition-all">
                    <svg width="220" height="180" viewBox="0 0 220 180" fill="none" xmlns="http://www.w3.org/2000/svg">
                        {/* Base terrace */}
                        <path d="M110 30 L190 75 L110 120 L30 75 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M30 75 L110 120 L110 130 L30 85 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" opacity="0.6" />
                        <path d="M190 75 L110 120 L110 130 L190 85 Z" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" opacity="0.4" />
                        {/* Main hall structure */}
                        <path d="M60 60 L110 32 L160 60 L160 100 L110 128 L60 100 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M60 60 L110 88 L110 128 L60 100 Z" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M160 60 L110 88 L110 128 L160 100 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" opacity="0.7" />
                        {/* Academic Pediment / Triangular Roof */}
                        <path d="M110 12 L60 60 L160 60 Z" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M110 12 L110 88" stroke="#94a3b8" strokeWidth="0.6" strokeDasharray="2 2" />
                        {/* Classical campus pillars */}
                        <line x1="80" y1="70" x2="80" y2="108" stroke="#64748b" strokeWidth="1.2" strokeLinecap="round" />
                        <line x1="95" y1="78" x2="95" y2="116" stroke="#64748b" strokeWidth="1.2" strokeLinecap="round" />
                        <line x1="125" y1="78" x2="125" y2="116" stroke="#64748b" strokeWidth="1.2" strokeLinecap="round" />
                        <line x1="140" y1="70" x2="140" y2="108" stroke="#64748b" strokeWidth="1.2" strokeLinecap="round" />
                        {/* Central Arch Portal */}
                        <path d="M102 122 L102 96 L118 96 L118 122" stroke="#3b82f6" strokeWidth="0.9" strokeDasharray="1.5 1.5" />
                        {/* Network Telemetry Beacon */}
                        <circle cx="110" cy="12" r="2.5" fill="#3b82f6" />
                        <circle cx="110" cy="12" r="5" stroke="#3b82f6" strokeWidth="0.6" strokeDasharray="2 2" />
                        <line x1="110" y1="12" x2="195" y2="28" stroke="#94a3b8" strokeWidth="0.6" strokeDasharray="3 3" />
                        <circle cx="195" cy="28" r="1.5" fill="#64748b" />
                    </svg>
                </div>

                {/* 2. Top-Right: Isometric Academic Books Stack & 3D Graduation Cap */}
                <div className="absolute top-10 right-4 lg:right-12 xl:right-20 opacity-30 xl:opacity-40 hidden md:block transition-all">
                    <svg width="200" height="190" viewBox="0 0 200 190" fill="none" xmlns="http://www.w3.org/2000/svg">
                        {/* Lower Book volume */}
                        <path d="M40 135 L110 100 L170 130 L100 165 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M40 135 L100 165 L100 174 L40 144 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M170 130 L100 165 L100 174 L170 139 Z" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" opacity="0.6" />
                        {/* Upper Book volume */}
                        <path d="M48 118 L112 85 L168 113 L104 146 Z" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M48 118 L104 146 L104 155 L48 127 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M168 113 L104 146 L104 155 L168 122 Z" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" opacity="0.6" />
                        {/* Ribbon Bookmark */}
                        <path d="M104 146 L112 162 L118 158 L124 165 L120 146" fill="#3b82f6" opacity="0.4" />
                        {/* Floating 3D Graduation Cap (Mortarboard) */}
                        <path d="M108 20 L162 46 L108 72 L54 46 Z" fill="#f8fafc" stroke="#3b82f6" strokeWidth="0.9" />
                        <path d="M108 24 L154 46 L108 68 L62 46 Z" fill="#eff6ff" opacity="0.6" />
                        {/* Cap Base */}
                        <path d="M82 58 L108 72 L134 58 L134 68 C134 80 82 80 82 68 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
                        {/* Tassel */}
                        <circle cx="108" cy="46" r="2" fill="#3b82f6" />
                        <path d="M108 46 Q130 50 142 66" stroke="#3b82f6" strokeWidth="0.9" fill="none" />
                        <path d="M140 66 L144 76 L138 76 Z" fill="#3b82f6" opacity="0.6" />
                        {/* Network Line */}
                        <line x1="54" y1="46" x2="15" y2="70" stroke="#94a3b8" strokeWidth="0.6" strokeDasharray="3 3" />
                        <circle cx="15" cy="70" r="1.5" fill="#3b82f6" />
                    </svg>
                </div>

                {/* 3. Bottom-Left: Isometric University Library / Lecture Theater */}
                <div className="absolute bottom-8 left-4 lg:left-14 xl:left-24 opacity-30 xl:opacity-40 hidden lg:block transition-all">
                    <svg width="220" height="190" viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M30 110 L110 70 L190 110 L110 150 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.6" strokeDasharray="2 2" />
                        {/* Tier 1 base */}
                        <path d="M50 95 L110 65 L170 95 L110 125 Z" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M50 95 L110 125 L110 135 L50 105 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M170 95 L110 125 L110 135 L170 105 Z" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" opacity="0.6" />
                        {/* Tier 2 upper structure */}
                        <path d="M75 75 L110 57 L145 75 L110 93 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M75 75 L110 93 L110 112 L75 94 Z" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M145 75 L110 93 L110 112 L145 94 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" opacity="0.7" />
                        {/* Isometric Windows grid */}
                        <line x1="86" y1="84" x2="86" y2="98" stroke="#94a3b8" strokeWidth="0.8" />
                        <line x1="97" y1="90" x2="97" y2="104" stroke="#94a3b8" strokeWidth="0.8" />
                        <line x1="123" y1="90" x2="123" y2="104" stroke="#94a3b8" strokeWidth="0.8" />
                        <line x1="134" y1="84" x2="134" y2="98" stroke="#94a3b8" strokeWidth="0.8" />
                        {/* Rooftop academic spire */}
                        <line x1="110" y1="57" x2="110" y2="35" stroke="#3b82f6" strokeWidth="1" />
                        <circle cx="110" cy="35" r="2" fill="#3b82f6" />
                        <line x1="110" y1="35" x2="175" y2="15" stroke="#94a3b8" strokeWidth="0.6" strokeDasharray="3 3" />
                        <circle cx="175" cy="15" r="1.5" fill="#64748b" />
                    </svg>
                </div>

                {/* 4. Bottom-Right: Isometric Academic Pillar & Connected Unified Nodes */}
                <div className="absolute bottom-8 right-4 lg:right-14 xl:right-24 opacity-30 xl:opacity-40 hidden lg:block transition-all">
                    <svg width="210" height="190" viewBox="0 0 210 190" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M60 145 L110 120 L160 145 L110 170 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M60 145 L110 170 L110 178 L60 153 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M160 145 L110 170 L110 178 L160 153 Z" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" opacity="0.6" />
                        {/* Pillar Shaft */}
                        <path d="M90 60 L110 50 L130 60 L110 70 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M92 65 L110 74 L110 135 L92 126 Z" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M128 65 L110 74 L110 135 L128 126 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" opacity="0.7" />
                        {/* Fluting lines */}
                        <line x1="98" y1="71" x2="98" y2="129" stroke="#cbd5e1" strokeWidth="0.6" />
                        <line x1="104" y1="73" x2="104" y2="132" stroke="#cbd5e1" strokeWidth="0.6" />
                        <line x1="116" y1="73" x2="116" y2="132" stroke="#94a3b8" strokeWidth="0.6" />
                        <line x1="122" y1="71" x2="122" y2="129" stroke="#94a3b8" strokeWidth="0.6" />
                        {/* Capital Head */}
                        <path d="M85 55 L110 42 L135 55 L110 68 Z" fill="#f8fafc" stroke="#3b82f6" strokeWidth="0.8" />
                        {/* Connected Unified Nodes */}
                        <circle cx="110" cy="42" r="2.5" fill="#3b82f6" />
                        <line x1="110" y1="42" x2="60" y2="25" stroke="#94a3b8" strokeWidth="0.6" strokeDasharray="2 2" />
                        <circle cx="60" cy="25" r="2" fill="#3b82f6" opacity="0.7" />
                        <line x1="110" y1="42" x2="170" y2="30" stroke="#94a3b8" strokeWidth="0.6" strokeDasharray="2 2" />
                        <circle cx="170" cy="30" r="2" fill="#64748b" opacity="0.7" />
                        <line x1="170" y1="30" x2="195" y2="55" stroke="#94a3b8" strokeWidth="0.6" strokeDasharray="2 2" />
                        <circle cx="195" cy="55" r="1.5" fill="#3b82f6" opacity="0.5" />
                    </svg>
                </div>
            </div>

            {/* ── Main Content Area ── */}
            <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 z-10">
                
                {/* Institutional Branding Header (Light, Clean, Welcoming) */}
                <div className="text-center mb-6 max-w-md mx-auto">
                    <div className="inline-flex items-center justify-center gap-2.5 mb-2">
                        <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-white shadow-sm shadow-blue-500/20">
                            <FaGraduationCap size={20} />
                        </div>
                        <div className="text-left">
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900 leading-tight">UniHub</h1>
                            <p className="text-[10px] font-bold text-primary uppercase tracking-widest">University Management Portal</p>
                        </div>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        One secure portal for students, faculty and university administration.
                    </p>
                </div>

                {/* Central Authentication Card */}
                <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200/90 shadow-xl shadow-slate-200/40 p-6 sm:p-9 relative">
                    
                    {/* Form Heading */}
                    <div className="mb-6 text-left">
                        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Welcome Back</h2>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1">Sign in to UniHub with your institutional credentials.</p>
                    </div>

                    {/* Role Selection Tabs */}
                    <div className="mb-5 text-left">
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                            Select Your Role
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {ROLE_OPTIONS.map((item) => {
                                const Icon = item.icon;
                                const isSelected = formData.role === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        id={item.tabId}
                                        onClick={() => handleRoleChange(item.id)}
                                        className={`flex flex-col items-center justify-center py-2.5 px-2 rounded-xl text-xs transition-all border cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1 ${
                                            isSelected
                                                ? 'bg-blue-50/90 text-blue-700 border-blue-400 font-semibold shadow-xs ring-1 ring-blue-400/30'
                                                : 'bg-white text-slate-600 border-slate-200/90 font-medium hover:bg-slate-50 hover:border-slate-300 hover:text-slate-800'
                                        }`}
                                    >
                                        <Icon size={16} className={`mb-1 transition-colors ${isSelected ? 'text-blue-600' : 'text-slate-400'}`} />
                                        <span className="text-center leading-tight">{item.label}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Compact Contextual Role Description */}
                        <div className="mt-2.5 px-3 py-1.5 bg-blue-50/50 border border-blue-100 rounded-lg flex items-center gap-2 text-[11px] text-slate-600">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                            <span className="font-semibold text-blue-900">{activeRoleObj.label}:</span>
                            <span className="text-slate-600 truncate">{activeRoleObj.description}</span>
                        </div>
                    </div>

                    {/* Backend Authentication Error Alert */}
                    {authError && (
                        <div role="alert" className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs sm:text-sm text-red-800 flex items-start gap-2.5">
                            <FaExclamationCircle className="text-red-500 mt-0.5 shrink-0 text-base" />
                            <div className="flex-1 font-medium leading-relaxed text-left">{authError}</div>
                        </div>
                    )}

                    {/* Login Form: Select Role -> Email -> Password -> Sign In */}
                    <form onSubmit={handleSubmit} className="space-y-4 text-left">
                        {/* Email Field */}
                        <div>
                            <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                Email Address
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                    <FaEnvelope size={14} />
                                </div>
                                <input
                                    id="login-email"
                                    type="email"
                                    required
                                    autoComplete="email"
                                    className="block w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                                    placeholder="you@university.edu"
                                    value={formData.email}
                                    onChange={(e) => handleInputChange('email', e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Password Field */}
                        <div>
                            <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                Password
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                    <FaLock size={14} />
                                </div>
                                <input
                                    id="login-password"
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    autoComplete="current-password"
                                    className="block w-full pl-10 pr-12 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                                    placeholder="••••••••"
                                    value={formData.password}
                                    onChange={(e) => handleInputChange('password', e.target.value)}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(prev => !prev)}
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 focus:outline-none focus:text-primary cursor-pointer rounded"
                                >
                                    {showPassword ? <FaEyeSlash size={16} /> : <FaEye size={16} />}
                                </button>
                            </div>
                        </div>

                        {/* Sign In Button */}
                        <button
                            id="login-submit"
                            type="submit"
                            disabled={loading}
                            className="w-full mt-2 flex items-center justify-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-semibold text-white bg-primary hover:bg-blue-700 active:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed transition-all cursor-pointer"
                        >
                            {loading ? (
                                <span className="inline-flex items-center gap-2">
                                    <FaSpinner className="animate-spin text-sm" />
                                    <span>Signing in...</span>
                                </span>
                            ) : (
                                <span>Sign In</span>
                            )}
                        </button>
                    </form>

                    {/* Default Student Login information */}
                    <div className="mt-5 p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center gap-2.5 text-xs text-slate-600">
                        <FaInfoCircle className="text-primary shrink-0 text-sm" />
                        <span>
                            Default Student Login: <strong className="font-semibold text-slate-800">DOB (DDMMYYYY)</strong>
                        </span>
                    </div>

                </div>

                {/* Institutional Security Notice */}
                <div className="mt-6 text-center text-[11px] text-slate-500 max-w-md space-y-1">
                    <div className="flex items-center justify-center gap-1.5">
                        <FaLock size={10} className="text-slate-400" />
                        <span>Authorized institutional access only. All system activities are logged.</span>
                    </div>
                    <p>© {new Date().getFullYear()} UniHub University Portal. All rights reserved.</p>
                </div>

            </div>

            {/* Bottom Footer Accent */}
            <footer className="py-2.5 text-center text-[11px] text-slate-500 border-t border-slate-200/60 bg-white/60 backdrop-blur-xs">
                <span>UniHub University Management Portal • Unified Institutional Access</span>
            </footer>
        </div>
    );
};

export default Login;
