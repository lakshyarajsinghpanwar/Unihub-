/**
 * subjectColors.js
 * Deterministic, subtle subject-based color system for UniHub Timetable.
 * 
 * Rules:
 * 1. Deterministic: A subject ALWAYS resolves to the exact same color family.
 * 2. Stable across page reloads, slots, days, and user roles.
 * 3. Light, subtle, low-saturation university ERP palette (no bright/neon colors).
 * 4. Theory and corresponding Lab share the same base color family.
 * 5. Lab receives a slightly richer/warmer tint of that family, distinct border accent, and LAB pill.
 */

/**
 * Normalizes subject names by stripping continuation flags, lab suffixes,
 * punctuation, and whitespace so theory and lab share the same root.
 * 
 * Examples:
 * - "Programming Fundamentals" -> "programming fundamentals"
 * - "Programming Fundamentals Lab" -> "programming fundamentals"
 * - "Programming Fundamentals Lab (cont.)" -> "programming fundamentals"
 */
export function getRootSubject(subject = '') {
    if (!subject || typeof subject !== 'string') return '';
    return subject
        .replace(/\s*\(\s*cont\.?\s*\)/gi, '')
        .replace(/\s*\b(lab|laboratory|practical)\b/gi, '')
        .replace(/[^a-zA-Z0-9\s]/g, ' ')
        .trim()
        .toLowerCase();
}

/**
 * 8 Curated Subtle University SIS Color Palettes
 * Low saturation, dark readable text, elegant 3px left border accent.
 */
export const SUBJECT_PALETTES = [
    // 0: Light Blue (e.g. Programming Fundamentals)
    {
        id: 'blue',
        name: 'Light Blue',
        theory: {
            cellBg: 'bg-blue-50/80 hover:bg-blue-100/70',
            border: 'border-blue-200/90 border-l-[3px] border-l-blue-600',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-blue-500'
        },
        lab: {
            cellBg: 'bg-blue-100/60 hover:bg-blue-100/90',
            border: 'border-blue-300 border-l-[3px] border-l-blue-700',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-blue-600',
            badge: 'bg-blue-200/80 text-blue-900 border border-blue-300'
        },
        modal: {
            topBorder: 'border-t-blue-600',
            iconBg: 'bg-blue-50 text-blue-700 border-blue-200',
            pill: 'bg-blue-50 text-blue-800 border-blue-200',
            cardBg: 'bg-blue-50/40 border-blue-100'
        }
    },
    // 1: Light Purple (e.g. Physics)
    {
        id: 'purple',
        name: 'Light Purple',
        theory: {
            cellBg: 'bg-purple-50/80 hover:bg-purple-100/70',
            border: 'border-purple-200/90 border-l-[3px] border-l-purple-600',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-purple-500'
        },
        lab: {
            cellBg: 'bg-purple-100/60 hover:bg-purple-100/90',
            border: 'border-purple-300 border-l-[3px] border-l-purple-700',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-purple-600',
            badge: 'bg-purple-200/80 text-purple-900 border border-purple-300'
        },
        modal: {
            topBorder: 'border-t-purple-600',
            iconBg: 'bg-purple-50 text-purple-700 border-purple-200',
            pill: 'bg-purple-50 text-purple-800 border-purple-200',
            cardBg: 'bg-purple-50/40 border-purple-100'
        }
    },
    // 2: Light Amber / Yellow (e.g. Mathematics / Mathematics I)
    {
        id: 'amber',
        name: 'Light Yellow',
        theory: {
            cellBg: 'bg-amber-50/80 hover:bg-amber-100/70',
            border: 'border-amber-200/90 border-l-[3px] border-l-amber-500',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-amber-500'
        },
        lab: {
            cellBg: 'bg-amber-100/60 hover:bg-amber-100/90',
            border: 'border-amber-300 border-l-[3px] border-l-amber-600',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-amber-600',
            badge: 'bg-amber-200/80 text-amber-900 border border-amber-300'
        },
        modal: {
            topBorder: 'border-t-amber-500',
            iconBg: 'bg-amber-50 text-amber-800 border-amber-200',
            pill: 'bg-amber-50 text-amber-800 border-amber-200',
            cardBg: 'bg-amber-50/40 border-amber-100'
        }
    },
    // 3: Light Emerald / Green (e.g. Engineering Chemistry)
    {
        id: 'emerald',
        name: 'Light Green',
        theory: {
            cellBg: 'bg-emerald-50/80 hover:bg-emerald-100/70',
            border: 'border-emerald-200/90 border-l-[3px] border-l-emerald-600',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-emerald-500'
        },
        lab: {
            cellBg: 'bg-emerald-100/60 hover:bg-emerald-100/90',
            border: 'border-emerald-300 border-l-[3px] border-l-emerald-700',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-emerald-600',
            badge: 'bg-emerald-200/80 text-emerald-900 border border-emerald-300'
        },
        modal: {
            topBorder: 'border-t-emerald-600',
            iconBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            pill: 'bg-emerald-50 text-emerald-800 border-emerald-200',
            cardBg: 'bg-emerald-50/40 border-emerald-100'
        }
    },
    // 4: Light Teal / Cyan
    {
        id: 'teal',
        name: 'Light Teal',
        theory: {
            cellBg: 'bg-teal-50/80 hover:bg-teal-100/70',
            border: 'border-teal-200/90 border-l-[3px] border-l-teal-600',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-teal-500'
        },
        lab: {
            cellBg: 'bg-teal-100/60 hover:bg-teal-100/90',
            border: 'border-teal-300 border-l-[3px] border-l-teal-700',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-teal-600',
            badge: 'bg-teal-200/80 text-teal-900 border border-teal-300'
        },
        modal: {
            topBorder: 'border-t-teal-600',
            iconBg: 'bg-teal-50 text-teal-700 border-teal-200',
            pill: 'bg-teal-50 text-teal-800 border-teal-200',
            cardBg: 'bg-teal-50/40 border-teal-100'
        }
    },
    // 5: Light Indigo / Lavender
    {
        id: 'indigo',
        name: 'Light Indigo',
        theory: {
            cellBg: 'bg-indigo-50/80 hover:bg-indigo-100/70',
            border: 'border-indigo-200/90 border-l-[3px] border-l-indigo-600',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-indigo-500'
        },
        lab: {
            cellBg: 'bg-indigo-100/60 hover:bg-indigo-100/90',
            border: 'border-indigo-300 border-l-[3px] border-l-indigo-700',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-indigo-600',
            badge: 'bg-indigo-200/80 text-indigo-900 border border-indigo-300'
        },
        modal: {
            topBorder: 'border-t-indigo-600',
            iconBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
            pill: 'bg-indigo-50 text-indigo-800 border-indigo-200',
            cardBg: 'bg-indigo-50/40 border-indigo-100'
        }
    },
    // 6: Light Rose / Pink
    {
        id: 'rose',
        name: 'Light Rose',
        theory: {
            cellBg: 'bg-rose-50/80 hover:bg-rose-100/70',
            border: 'border-rose-200/90 border-l-[3px] border-l-rose-500',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-rose-500'
        },
        lab: {
            cellBg: 'bg-rose-100/60 hover:bg-rose-100/90',
            border: 'border-rose-300 border-l-[3px] border-l-rose-600',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-rose-600',
            badge: 'bg-rose-200/80 text-rose-900 border border-rose-300'
        },
        modal: {
            topBorder: 'border-t-rose-500',
            iconBg: 'bg-rose-50 text-rose-700 border-rose-200',
            pill: 'bg-rose-50 text-rose-800 border-rose-200',
            cardBg: 'bg-rose-50/40 border-rose-100'
        }
    },
    // 7: Light Peach / Orange
    {
        id: 'orange',
        name: 'Light Peach',
        theory: {
            cellBg: 'bg-orange-50/80 hover:bg-orange-100/70',
            border: 'border-orange-200/90 border-l-[3px] border-l-orange-500',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-orange-500'
        },
        lab: {
            cellBg: 'bg-orange-100/60 hover:bg-orange-100/90',
            border: 'border-orange-300 border-l-[3px] border-l-orange-600',
            text: 'text-slate-900',
            subtext: 'text-slate-700',
            ring: 'focus:ring-orange-600',
            badge: 'bg-orange-200/80 text-orange-900 border border-orange-300'
        },
        modal: {
            topBorder: 'border-t-orange-500',
            iconBg: 'bg-orange-50 text-orange-700 border-orange-200',
            pill: 'bg-orange-50 text-orange-800 border-orange-200',
            cardBg: 'bg-orange-50/40 border-orange-100'
        }
    }
];

/**
 * Resolves a palette for a normalized root subject string.
 * Guarantees explicit prompt examples:
 * - physics -> purple
 * - math / mathematics -> amber / yellow
 * - programming / computer -> blue
 * - chemistry -> emerald / green
 * All other subjects hash deterministically to a fixed palette index.
 */
function resolvePalette(root) {
    if (!root) return SUBJECT_PALETTES[0];

    // Priority keywords matching user requirements
    if (root.includes('physic')) return SUBJECT_PALETTES[1]; // Purple
    if (root.includes('math')) return SUBJECT_PALETTES[2];   // Amber / Yellow
    if (root.includes('program') || root.includes('code') || root.includes('python') || root.includes('java')) {
        return SUBJECT_PALETTES[0]; // Blue
    }
    if (root.includes('chem')) return SUBJECT_PALETTES[3];   // Emerald / Green
    if (root.includes('circuit') || root.includes('electron') || root.includes('signal')) {
        return SUBJECT_PALETTES[4]; // Teal
    }
    if (root.includes('data') || root.includes('ai') || root.includes('network')) {
        return SUBJECT_PALETTES[5]; // Indigo
    }
    if (root.includes('design') || root.includes('mechanic') || root.includes('civil')) {
        return SUBJECT_PALETTES[7]; // Orange
    }

    // Deterministic string hash for all other subjects
    let hash = 0;
    for (let i = 0; i < root.length; i++) {
        hash = (hash * 31 + root.charCodeAt(i)) & 0xffffffff;
    }
    const index = Math.abs(hash) % SUBJECT_PALETTES.length;
    return SUBJECT_PALETTES[index];
}

/**
 * Returns deterministic styling for a subject and session type (theory vs lab).
 * 
 * @param {string} subject - Subject name (e.g. "Physics", "Programming Fundamentals Lab")
 * @param {boolean} isLab - Whether the session is a laboratory practical
 * @returns {object} Palette object with cellStyle, badgeStyle, and modal styling
 */
export function getSubjectColor(subject = '', isLab = false) {
    const isLabEffective = Boolean(
        isLab || 
        String(subject || '').toLowerCase().includes('lab') ||
        String(subject || '').toLowerCase().includes('practical')
    );

    const root = getRootSubject(subject);
    if (!root) {
        return {
            id: 'neutral',
            name: 'Neutral',
            cellStyle: 'bg-white hover:bg-slate-50/70 border-slate-200 border-l-[3px] border-l-slate-400 text-slate-800',
            badgeStyle: 'bg-slate-100 text-slate-700 border-slate-200',
            modal: {
                topBorder: 'border-t-slate-400',
                iconBg: 'bg-slate-100 text-slate-700 border-slate-200',
                pill: 'bg-slate-100 text-slate-700 border-slate-200',
                cardBg: 'bg-slate-50 border-slate-200'
            },
            isLab: isLabEffective
        };
    }

    const palette = resolvePalette(root);
    const config = isLabEffective ? palette.lab : palette.theory;

    return {
        id: palette.id,
        name: palette.name,
        cellStyle: `${config.cellBg} ${config.border} ${config.text} ${config.ring}`,
        badgeStyle: isLabEffective ? palette.lab.badge : '',
        modal: palette.modal,
        isLab: isLabEffective
    };
}
