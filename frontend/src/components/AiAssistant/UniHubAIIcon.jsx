import { useId } from 'react';

/**
 * UniHubAIIcon - Authoritative Single Source of Truth for UniHub AI Robot Artwork
 *
 * This component provides the unified mascot artwork across the entire UniHub application:
 * - Bottom-right floating AI Assistant button (size="floating" or 34)
 * - AI Assistant chat panel header (size="header" or 26)
 * - Message avatar & loading indicator (size="small" or 20)
 * - Top-right Navbar AI shortcut (size="shortcut" or 22)
 * - Shared across all roles: Student, Teaching Staff, Non-Teaching Staff, Administrator
 *
 * Size map:
 *   'xs'        -> 16
 *   'small'/'sm'-> 20
 *   'shortcut'  -> 22
 *   'medium'/'md'-> 24 (default)
 *   'header'    -> 26
 *   'large'/'lg'-> 32
 *   'floating'  -> 34
 *   'xl'        -> 40
 *   '2xl'       -> 48
 *   or any number directly passed.
 */

const SIZE_MAP = {
    xs: 16,
    sm: 20,
    small: 20,
    shortcut: 22,
    md: 24,
    medium: 24,
    header: 26,
    lg: 32,
    large: 32,
    floating: 34,
    xl: 40,
    '2xl': 48,
};

const UniHubAIIcon = ({
    size = 'medium',
    className = '',
    title,
    'aria-label': ariaLabel,
    'aria-hidden': ariaHidden,
    ...rest
}) => {
    // Resolve dimension
    const dimension = typeof size === 'number' ? size : (SIZE_MAP[size] || 24);

    // Unique gradient IDs per component instance to avoid DOM gradient cross-contamination
    const reactId = useId();
    const cleanId = reactId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const headGradId = `unihub_head_${cleanId}`;
    const visorGradId = `unihub_visor_${cleanId}`;
    const blueGradId = `unihub_blue_${cleanId}`;
    const glowGradId = `unihub_glow_${cleanId}`;

    const isAccessible = Boolean(title || ariaLabel);

    return (
        <svg
            width={dimension}
            height={dimension}
            viewBox="0 0 48 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={`shrink-0 select-none ${className}`.trim()}
            role={isAccessible ? 'img' : undefined}
            aria-hidden={ariaHidden ?? !isAccessible}
            aria-label={ariaLabel}
            {...rest}
        >
            {title && <title>{title}</title>}
            <defs>
                {/* Robot Head Metallic / Clean White Gradient */}
                <linearGradient id={headGradId} x1="8" y1="12" x2="40" y2="44" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="100%" stopColor="#F1F5F9" />
                </linearGradient>

                {/* Dark Visor / Digital Faceplate Gradient */}
                <linearGradient id={visorGradId} x1="12" y1="20" x2="36" y2="34" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#1E293B" />
                    <stop offset="100%" stopColor="#0F172A" />
                </linearGradient>

                {/* Glowing Blue Eye / Pupil Gradient */}
                <linearGradient id={blueGradId} x1="14" y1="23" x2="34" y2="31" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#3B82F6" />
                    <stop offset="100%" stopColor="#2563EB" />
                </linearGradient>

                {/* Antenna Glow Beacon */}
                <linearGradient id={glowGradId} x1="22" y1="3" x2="26" y2="7" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#60A5FA" />
                    <stop offset="100%" stopColor="#2563EB" />
                </linearGradient>
            </defs>

            {/* Antenna stalk */}
            <rect x="22.5" y="7" width="3" height="6" rx="1.5" fill="#94A3B8" />

            {/* Antenna beacon bulb with light reflection */}
            <circle cx="24" cy="5.5" r="3.5" fill={`url(#${glowGradId})`} />
            <circle cx="23" cy="4.5" r="1.2" fill="#FFFFFF" opacity="0.85" />

            {/* Left ear headphone & cyan LED */}
            <rect x="4.5" y="21" width="3.5" height="10" rx="1.75" fill="#94A3B8" />
            <circle cx="6.25" cy="26" r="1.25" fill="#3B82F6" />

            {/* Right ear headphone & cyan LED */}
            <rect x="40" y="21" width="3.5" height="10" rx="1.75" fill="#94A3B8" />
            <circle cx="41.75" cy="26" r="1.25" fill="#3B82F6" />

            {/* Main Robot Head */}
            <rect
                x="8"
                y="12"
                width="32"
                height="28"
                rx="9"
                fill={`url(#${headGradId})`}
                stroke="#CBD5E1"
                strokeWidth="2"
            />

            {/* Digital Screen / Visor */}
            <rect
                x="12"
                y="18"
                width="24"
                height="15"
                rx="5"
                fill={`url(#${visorGradId})`}
                stroke="#334155"
                strokeWidth="1"
            />

            {/* Left Eye (glowing blue pill/circle with bright cyan pupil highlight) */}
            <rect x="16" y="22" width="4.5" height="6" rx="2.25" fill={`url(#${blueGradId})`} />
            <circle cx="17.5" cy="23.5" r="1" fill="#93C5FD" />

            {/* Right Eye (glowing blue pill/circle with bright cyan pupil highlight) */}
            <rect x="27.5" y="22" width="4.5" height="6" rx="2.25" fill={`url(#${blueGradId})`} />
            <circle cx="29" cy="23.5" r="1" fill="#93C5FD" />

            {/* Cheerful tech smile / data line */}
            <path
                d="M20 30 Q24 32 28 30"
                stroke="#38BDF8"
                strokeWidth="1.75"
                strokeLinecap="round"
            />

            {/* Bottom neck plate */}
            <rect x="19" y="40" width="10" height="3" rx="1.5" fill="#94A3B8" />
        </svg>
    );
};

export default UniHubAIIcon;
