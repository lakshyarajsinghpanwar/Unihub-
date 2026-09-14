import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { getAuthorizedNavigation } from '../../utils/moduleRegistry';

/**
 * Unified, flat Dashboard Module Grid for UniHub.
 * Consistently renders all authorized modules in ONE unified grid without category separation,
 * while the left sidebar retains the hierarchical grouping.
 */
export default function DashboardModuleGrid({
    title = 'Authorized Modules',
    subtitle = null,
    overrideModules = null
}) {
    const { user } = useAuth();
    const role = user?.role || 'staff';

    const nav = getAuthorizedNavigation(user, role);
    const allModules = overrideModules || nav.allModules;
    const totalCount = allModules.length;

    if (totalCount === 0) {
        return (
            <div className="bg-white p-6 rounded-xl border border-gray-200 text-center">
                <p className="text-xs font-bold text-gray-700">No authorized modules found</p>
                <p className="text-[11px] text-gray-400 mt-1">
                    Please contact the system administrator to assign permissions for your account.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {/* Header with Title and Dynamic Badge */}
            <div className="flex items-center justify-between px-0.5">
                <div>
                    <h2 className="text-xs font-black text-gray-800 uppercase tracking-wider">
                        {title}
                    </h2>
                    {subtitle && (
                        <p className="text-[11px] text-gray-400 mt-0.5">{subtitle}</p>
                    )}
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs">
                    {totalCount} available
                </span>
            </div>

            {/* ONE Unified Flat Grid — No Category Separation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {allModules.map((mod) => (
                    <Link
                        key={mod.path}
                        to={mod.path}
                        className="bg-white p-3.5 rounded-xl border border-gray-200/90 hover:border-blue-500 hover:shadow-xs hover:bg-blue-50/10 transition-all flex items-start gap-3 group"
                    >
                        <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors text-sm mt-0.5">
                            {mod.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                            <h3 className="text-xs font-bold text-gray-900 truncate group-hover:text-blue-700 transition-colors">
                                {mod.name}
                            </h3>
                            <p className="text-[11px] text-gray-500 line-clamp-2 mt-0.5 leading-snug">
                                {mod.description || `Access ${mod.name.toLowerCase()}`}
                            </p>
                        </div>
                    </Link>
                ))}
            </div>
        </div>
    );
}

