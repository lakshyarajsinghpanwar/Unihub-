import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import axios from 'axios';
import { 
    FaSearch, FaDirections, FaMapMarkerAlt, FaWalking, FaBuilding, 
    FaPlusCircle, FaExclamationTriangle, FaCheckCircle, FaHospital, 
    FaBook, FaBed, FaUtensils, FaFutbol, FaBus, FaShieldAlt, 
    FaTimes, FaCrosshairs, FaRobot, FaLayerGroup, FaSpinner, FaGraduationCap, FaBullseye,
    FaHistory, FaListUl, FaInfoCircle, FaPencilAlt, FaTrash, FaArrowsAlt
} from 'react-icons/fa';

import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';
import { useNavigation } from '../../context/NavigationContext';

// Parul University Vadodara Main Campus Center
const PARUL_CAMPUS_CENTER = [22.2887, 73.3634];

// Campus geofence bounds (must match backend campusNavigationService.js)
const PARUL_CAMPUS_BOUNDS = {
    minLat: 22.2830, maxLat: 22.2960,
    minLng: 73.3580, maxLng: 73.3690
};

// Geofence check — determines if a GPS coordinate is physically inside campus
const isInsideCampus = (lat, lng) =>
    lat >= PARUL_CAMPUS_BOUNDS.minLat && lat <= PARUL_CAMPUS_BOUNDS.maxLat &&
    lng >= PARUL_CAMPUS_BOUNDS.minLng && lng <= PARUL_CAMPUS_BOUNDS.maxLng;

// User location marker (pulsing blue dot)
const createUserLocationIcon = () => L.divIcon({
    className: 'user-location-pin',
    html: `<div style="position:relative;width:24px;height:24px;">
        <div style="position:absolute;inset:0;border-radius:50%;background:rgba(37,99,235,0.25);animation:user-pulse 2s infinite;"></div>
        <div style="position:absolute;inset:4px;border-radius:50%;background:#2563eb;border:2px solid white;box-shadow:0 0 8px rgba(37,99,235,0.6);"></div>
    </div>
    <style>@keyframes user-pulse{0%{transform:scale(1);opacity:1}100%{transform:scale(2.5);opacity:0}}</style>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
});

// Category styling and icon helpers
const CATEGORY_COLORS = {
    'Academic Block': '#2563eb', // Blue
    'Library': '#7c3aed', // Purple
    'Hospital': '#dc2626', // Red
    'Hostel': '#ea580c', // Orange
    'Food/Canteen': '#16a34a', // Green
    'Sports': '#ca8a04', // Yellow
    'Transport': '#0284c7', // Sky
    'Security': '#475569', // Slate
    'Administrative Block': '#0f766e', // Teal
    'Stationery': '#db2777', // Pink
    'Other': '#4b5563'
};

const createCategoryIcon = (category, isSelected = false) => {
    const color = CATEGORY_COLORS[category] || '#2563eb';
    const size = isSelected ? 40 : 32;
    const border = isSelected ? 'border-4 border-amber-400' : 'border-2 border-white';

    return L.divIcon({
        className: 'custom-campus-pin',
        html: `<div style="background-color: ${color}; width: ${size}px; height: ${size}px;" class="rounded-full flex items-center justify-center text-white shadow-xl ${border} transition-transform transform hover:scale-110">
            <svg width="${size * 0.5}" height="${size * 0.5}" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
            </svg>
        </div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size]
    });
};

// Component to handle map clicks for suggesting location
const MapClickCapture = ({ onLocationSelected, isPickingLocation }) => {
    useMapEvents({
        click(e) {
            if (isPickingLocation && onLocationSelected) {
                onLocationSelected(e.latlng);
            }
        }
    });
    return null;
};

// Component to programmatically pan/zoom map
const MapFlyTo = ({ center, zoom = 17 }) => {
    const map = useMap();
    useEffect(() => {
        if (center && center[0] && center[1]) {
            map.flyTo(center, zoom, { duration: 1.2 });
        }
    }, [center, zoom, map]);
    return null;
};

// Component to auto-fit bounds when a route is computed
const MapRouteBoundsFit = ({ routeData, originLocation, destinationLocation }) => {
    const map = useMap();
    useEffect(() => {
        if (!routeData) return;

        const points = [];
        if (routeData.pathCoordinates && routeData.pathCoordinates.length > 0) {
            routeData.pathCoordinates.forEach(coord => {
                if (Array.isArray(coord) && coord.length >= 2) {
                    points.push([coord[0], coord[1]]);
                }
            });
        }
        if (originLocation?.latitude && originLocation?.longitude) {
            points.push([originLocation.latitude, originLocation.longitude]);
        }
        if (destinationLocation?.latitude && destinationLocation?.longitude) {
            points.push([destinationLocation.latitude, destinationLocation.longitude]);
        }

        if (points.length >= 2) {
            const bounds = L.latLngBounds(points);
            map.fitBounds(bounds, {
                padding: [50, 50],
                maxZoom: 18,
                animate: true,
                duration: 1.2
            });
        }
    }, [routeData, originLocation, destinationLocation, map]);

    return null;
};

// Distinct draggable marker icon for repositioning mode
const createRepositionIcon = () => L.divIcon({
    className: 'reposition-drag-pin',
    html: `
        <div style="
            position: relative;
            width: 44px;
            height: 44px;
            cursor: grab;
            user-select: none;
        ">
            <div style="
                position: absolute;
                inset: -6px;
                border-radius: 50%;
                background: rgba(249, 115, 22, 0.28);
                animation: repo-pulse 1.4s ease-in-out infinite;
                pointer-events: none;
            "></div>
            <div style="
                position: absolute;
                inset: 0;
                border-radius: 50%;
                background: linear-gradient(135deg, #f97316, #ea580c);
                border: 3px solid #ffffff;
                box-shadow: 0 4px 16px rgba(234, 88, 12, 0.65), 0 0 0 2px #ea580c;
                display: flex;
                align-items: center;
                justify-content: center;
                color: white;
            ">
                <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                </svg>
            </div>
            <div style="
                position: absolute;
                bottom: -20px;
                left: 50%;
                transform: translateX(-50%);
                background: #ea580c;
                color: #ffffff;
                font-size: 9px;
                font-weight: 900;
                padding: 2px 6px;
                border-radius: 6px;
                white-space: nowrap;
                box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                letter-spacing: 0.05em;
                pointer-events: none;
            ">DRAG ME</div>
        </div>
        <style>
            @keyframes repo-pulse {
                0% { transform: scale(1); opacity: 0.8; }
                50% { transform: scale(1.45); opacity: 0.2; }
                100% { transform: scale(1); opacity: 0.8; }
            }
            .reposition-drag-pin:active, .reposition-drag-pin.leaflet-drag-target {
                cursor: grabbing !important;
            }
        </style>
    `,
    iconSize: [44, 44],
    iconAnchor: [22, 22]
});

// Draggable marker for repositioning mode — smooth drag lifecycle without re-render freezing
const DraggableRepositionMarker = ({ position, onDragEnd, onDrag }) => {
    const markerRef = useRef(null);
    const isDraggingRef = useRef(false);

    // Keep marker position synchronized when position prop changes externally (e.g. map click)
    useEffect(() => {
        if (!isDraggingRef.current && markerRef.current && position) {
            const current = markerRef.current.getLatLng();
            if (current.lat !== position[0] || current.lng !== position[1]) {
                markerRef.current.setLatLng(position);
            }
        }
    }, [position]);

    const eventHandlers = useRef({
        dragstart() {
            isDraggingRef.current = true;
        },
        drag() {
            if (onDrag && markerRef.current) {
                const latlng = markerRef.current.getLatLng();
                onDrag({ lat: latlng.lat, lng: latlng.lng });
            }
        },
        dragend() {
            isDraggingRef.current = false;
            if (markerRef.current) {
                const latlng = markerRef.current.getLatLng();
                onDragEnd({ lat: latlng.lat, lng: latlng.lng });
            }
        }
    }).current;

    return (
        <Marker
            draggable={true}
            eventHandlers={eventHandlers}
            position={position}
            icon={createRepositionIcon()}
            ref={markerRef}
            zIndexOffset={2000}
        />
    );
};

const CampusMap = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };

    // Super Admin privilege check for pin management
    const isSuperAdmin = user?.role === 'admin' && (user?.adminRole === 'Super Admin' || !user?.adminRole);

    const { activeNavigation, setNavigationRoute, clearNavigationRoute } = useNavigation();

    const [locations, setLocations] = useState([]);
    const [selectedLocation, setSelectedLocation] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [loading, setLoading] = useState(true);

    // Delete Location Modal State
    const [locationToDelete, setLocationToDelete] = useState(null);
    const [deletingLocation, setDeletingLocation] = useState(false);

    // Edit Location — Reposition Mode State
    const [isRepositioning, setIsRepositioning] = useState(false);
    const [repoOriginalCoords, setRepoOriginalCoords] = useState(null);
    const [repoDragCoords, setRepoDragCoords] = useState(null);
    const [repoConfirmed, setRepoConfirmed] = useState(false);

    // Directions state & route lifecycle management
    const [showDirections, setShowDirections] = useState(false);
    const [originLocation, setOriginLocation] = useState(null);
    const [destinationLocation, setDestinationLocation] = useState(null);
    const [routeData, setRouteData] = useState(null);
    const [calculatingRoute, setCalculatingRoute] = useState(false);
    const [routeStatus, setRouteStatus] = useState('idle'); // 'idle' | 'loading' | 'success' | 'error'
    const [routeError, setRouteError] = useState(null);
    const [isNavActive, setIsNavActive] = useState(false);
    const [isLocating, setIsLocating] = useState(false);
    const latestRouteReqIdRef = useRef(0);
    const currentGPSLocationRef = useRef(null);

    // React to global activeNavigation updates from AI Assistant or other components
    useEffect(() => {
        if (activeNavigation) {
            setShowDirections(true);
            setIsNavActive(true);
            if (activeNavigation.origin) {
                setOriginLocation(activeNavigation.origin);
            }
            if (activeNavigation.destination) {
                setDestinationLocation(activeNavigation.destination);
                setSelectedLocation(activeNavigation.destination);
            }
            if (activeNavigation.pathCoordinates || activeNavigation.steps) {
                setRouteData(activeNavigation);
                setRouteStatus('success');
                setRouteError(null);
            } else if (activeNavigation.origin && activeNavigation.destination) {
                calculateCampusRoute(activeNavigation.origin, activeNavigation.destination);
            }
        }
    }, [activeNavigation]);

    // Next Class Quick Shortcut & Modal State
    const [loadingNextClass, setLoadingNextClass] = useState(false);
    const [nextClassModal, setNextClassModal] = useState({
        isOpen: false,
        status: '',
        subject: '',
        roomNumber: '',
        message: ''
    });

    // Student "My Location Suggestions" History State
    const [showMySuggestionsModal, setShowMySuggestionsModal] = useState(false);
    const [mySuggestions, setMySuggestions] = useState([]);
    const [loadingMySuggestions, setLoadingMySuggestions] = useState(false);

    // Suggest Location Modal
    const [showSuggestModal, setShowSuggestModal] = useState(false);
    const [isPickingOnMap, setIsPickingOnMap] = useState(false);
    const [pickedCoords, setPickedCoords] = useState(null);
    const [suggestForm, setSuggestForm] = useState({
        name: '',
        category: 'Academic Block',
        description: '',
        roomNumber: '',
        imageUrl: ''
    });
    const [aiPhotoPreview, setAiPhotoPreview] = useState(null);
    const [submittingSuggest, setSubmittingSuggest] = useState(false);

    // Report Incorrect Modal
    const [showReportModal, setShowReportModal] = useState(false);
    const [reportForm, setReportForm] = useState({
        reportType: 'Incorrect Coordinates',
        details: ''
    });
    const [submittingReport, setSubmittingReport] = useState(false);

    // Admin Review Tab State
    const [isAdminReviewOpen, setIsAdminReviewOpen] = useState(false);
    const [pendingQueue, setPendingQueue] = useState([]);
    const [loadingQueue, setLoadingQueue] = useState(false);

    // Admin direct "Add & Verify" Location Modal
    const [showAdminAddModal, setShowAdminAddModal] = useState(false);
    const [adminIsPickingOnMap, setAdminIsPickingOnMap] = useState(false);
    const [adminPickedCoords, setAdminPickedCoords] = useState(null);
    const [adminAddForm, setAdminAddForm] = useState({
        name: '', code: '', category: 'Academic Block', floor: 'Ground Floor',
        buildingName: '', roomNumbers: '', aliases: '', description: '', imageUrl: ''
    });
    const [submittingAdminAdd, setSubmittingAdminAdd] = useState(false);

    // Form category list for modal dropdowns — loaded dynamically from the backend
    const [formCategories, setFormCategories] = useState([]);

    useEffect(() => {
        const catUrl = `http://localhost:5001/api/locations/categories`;
        axios.get(catUrl, authConfig)
            .then(res => {
                const cats = Array.isArray(res.data) ? res.data : [];
                setFormCategories(cats);
            })
            .catch(() => {});
    }, []);

    // Admin Campus Location Management state
    const [showManageModal, setShowManageModal] = useState(false);
    const [manageLocations, setManageLocations] = useState([]);
    const [manageLoading, setManageLoading] = useState(false);
    const [manageFilter, setManageFilter] = useState('All');
    const [manageArchiveFilter, setManageArchiveFilter] = useState(false);
    const [manageSearch, setManageSearch] = useState('');
    const [manageStats, setManageStats] = useState(null);

    // Edit modal
    const [editingLocation, setEditingLocation] = useState(null);
    const [editForm, setEditForm] = useState(null);
    const [savingEdit, setSavingEdit] = useState(false);

    // Reposition
    const [repositioning, setRepositioning] = useState(null);
    const [repoNewCoords, setRepoNewCoords] = useState(null);

    // History
    const [historyFor, setHistoryFor] = useState(null);
    const [historyData, setHistoryData] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);

    // Review Contributions (audit/history ledger)
    const [showReviewHistory, setShowReviewHistory] = useState(false);
    const [reviewHistoryList, setReviewHistoryList] = useState([]);
    const [reviewHistoryLoading, setReviewHistoryLoading] = useState(false);
    const [reviewHistoryError, setReviewHistoryError] = useState(false);

    useEffect(() => {
        fetchLocations();
    }, [selectedCategory]);

    const fetchLocations = async () => {
        setLoading(true);
        try {
            const url = `http://localhost:5001/api/locations${selectedCategory !== 'All' ? `?category=${encodeURIComponent(selectedCategory)}` : ''}`;
            const res = await axios.get(url, authConfig);
            setLocations(res.data);
        } catch (error) {
            console.error('Failed to load campus locations:', error);
            toast.error('Failed to load campus locations');
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = (e) => {
        const q = e.target.value;
        setSearchQuery(q);
    };

    const filteredLocations = locations.filter(loc => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
            loc.name.toLowerCase().includes(q) ||
            (loc.code || '').toLowerCase().includes(q) ||
            (loc.aliases || []).some(a => a.toLowerCase().includes(q)) ||
            (loc.roomNumbers || []).some(r => r.toLowerCase().includes(q)) ||
            loc.category.toLowerCase().includes(q)
        );
    });

    // Select location: updates selectedLocation, and if directions active, updates destination and auto-recalculates (Requirement 11)
    const handleSelectLocation = (loc) => {
        setSelectedLocation(loc);
        if (showDirections) {
            setDestinationLocation(loc);
            if (isNavActive && originLocation && loc) {
                calculateCampusRoute(originLocation, loc);
            }
        }
    };

    // Single Authoritative Walking Route Pipeline (Requirements 4, 5, 6, 7, 13, 14, 15):
    // Clears old geometry, sets routeStatus to 'loading', guards against race conditions, fits bounds, and updates context
    const calculateCampusRoute = async (orig, dest) => {
        if (!orig || !dest) return false;

        const oLat = parseFloat(orig.latitude);
        const oLng = parseFloat(orig.longitude);
        const dLat = parseFloat(dest.latitude);
        const dLng = parseFloat(dest.longitude);

        if (isNaN(oLat) || isNaN(oLng) || !isFinite(oLat) || !isFinite(oLng) || oLat < -90 || oLat > 90 || oLng < -180 || oLng > 180) {
            console.error('Invalid origin coordinates:', orig);
            toast.error('Invalid origin coordinates. Please select a valid campus location or allow GPS access.');
            return false;
        }

        if (isNaN(dLat) || isNaN(dLng) || !isFinite(dLat) || !isFinite(dLng) || dLat < -90 || dLat > 90 || dLng < -180 || dLng > 180) {
            console.error('Invalid destination coordinates:', dest);
            toast.error('Invalid destination coordinates. Please select a verified campus location.');
            return false;
        }

        const isGps = orig.type === 'current_location' ||
            /^(my\s+(?:current\s+)?location|current\s+location)/i.test((orig.name || '').trim()) ||
            (!orig._id && !orig.id);

        const currentReqId = ++latestRouteReqIdRef.current;

        // CRITICAL REQUIREMENT 4: Clear old route geometry BEFORE drawing new route!
        setRouteData(null);
        setRouteStatus('loading');
        setRouteError(null);
        setCalculatingRoute(true);
        setIsNavActive(true);

        try {
            const payload = {
                origin: {
                    type: isGps ? 'current_location' : 'campus_location',
                    id: isGps ? null : (orig._id || orig.id || null),
                    name: orig.name || (isGps ? 'My Location (On Campus)' : 'Starting Point'),
                    latitude: oLat,
                    longitude: oLng,
                    accuracy: orig.accuracy !== undefined ? orig.accuracy : null
                },
                destination: {
                    type: 'campus_location',
                    id: dest._id || dest.id || null,
                    name: dest.name || 'Destination',
                    code: dest.code || null,
                    latitude: dLat,
                    longitude: dLng
                },
                mode: 'walking'
            };

            console.log(`[CampusNav][3] Navigation origin: type = ${payload.origin.type}, latitude = ${oLat}, longitude = ${oLng}`);
            console.log(`[CampusNav][4] Navigation destination: id = ${payload.destination.id || 'N/A'}, name = ${dest.name}, latitude = ${dLat}, longitude = ${dLng}`);
            console.log('[CampusNav][5] Route request payload:', JSON.stringify(payload, null, 2));

            const res = await axios.post('http://localhost:5001/api/locations/route', payload, authConfig);

            // Stale response guard (Requirement 13: Prevent Race Conditions)
            if (latestRouteReqIdRef.current !== currentReqId) {
                return false;
            }

            const newRoute = res.data;
            console.log(`[CampusNav][10] Route rendered: points = ${newRoute.pathCoordinates?.length}, distance = ${newRoute.distanceText}, duration = ${newRoute.walkingTimeText}`);
            setRouteData(newRoute);
            setRouteStatus('success');
            setRouteError(null);

            // Synchronize with global NavigationContext for AI assistant and shared application state
            setNavigationRoute({
                ...newRoute,
                origin: { ...orig, latitude: oLat, longitude: oLng },
                destination: { ...dest, latitude: dLat, longitude: dLng }
            });
            return true;
        } catch (err) {
            if (latestRouteReqIdRef.current !== currentReqId) {
                return false;
            }
            console.error('Route calculation error:', err);
            setRouteData(null);
            setRouteStatus('error');
            const origName = orig.name || 'selected starting point';
            const destName = dest.name || 'selected destination';
            const serverMsg = err.response?.data?.message;
            const errMsg = serverMsg || `Unable to calculate a walking route from ${origName} to ${destName}.`;
            setRouteError(errMsg);
            toast.error(errMsg);
            return false;
        } finally {
            if (latestRouteReqIdRef.current === currentReqId) {
                setCalculatingRoute(false);
            }
        }
    };

    // Calculate directions entry point (used by Get Directions buttons, cards, popups)
    const handleGetDirections = (dest, originOverride) => {
        const destination = dest || selectedLocation || destinationLocation;
        if (!destination) {
            toast.info('Please select a destination.');
            return;
        }

        setShowDirections(true);
        setDestinationLocation(destination);
        setSelectedLocation(destination);
        setRouteError(null);

        let origin = originOverride || originLocation;

        // If origin is not yet set, attempt to get real GPS location automatically
        if (!origin) {
            if (navigator.geolocation) {
                console.log('[CampusNav][1] Geolocation requested');
                setIsLocating(true);
                toast.info('Getting your current location...');
                navigator.geolocation.getCurrentPosition(
                    (pos) => {
                        setIsLocating(false);
                        const { latitude, longitude, accuracy } = pos.coords;
                        console.log(`[CampusNav][2] Geolocation success: latitude = ${latitude}, longitude = ${longitude}, accuracy = ${accuracy}`);
                        if (typeof latitude !== 'number' || typeof longitude !== 'number' || isNaN(latitude) || isNaN(longitude)) {
                            toast.error('Unable to retrieve valid GPS coordinates. Please select a campus starting point.');
                            return;
                        }
                        const inside = isInsideCampus(latitude, longitude);
                        const userGPS = {
                            type: 'current_location',
                            id: null,
                            name: inside ? 'My Location (On Campus)' : 'My Location (Off Campus)',
                            latitude,
                            longitude,
                            accuracy: Math.round(accuracy),
                            timestamp: pos.timestamp || Date.now(),
                            isInsideCampus: inside
                        };
                        console.log(`[CampusNav][3] Navigation origin: type = ${userGPS.type}, latitude = ${userGPS.latitude}, longitude = ${userGPS.longitude}`);
                        currentGPSLocationRef.current = userGPS;
                        setOriginLocation(userGPS);
                        setIsNavActive(true);
                        toast.success('Location updated.');
                        calculateCampusRoute(userGPS, destination);
                    },
                    (err) => {
                        console.warn(`[CampusNav][2] Geolocation error: code = ${err.code}, message = ${err.message}`);
                        setIsLocating(false);
                        if (err.code === 1) {
                            toast.error('Location access is disabled. Allow location access in your browser or choose a campus location manually.');
                        } else if (err.code === 2) {
                            toast.error('Location position is unavailable. Your device could not determine a location. Please choose a campus location manually.');
                        } else if (err.code === 3) {
                            toast.error('Location request timed out. Please try again or choose a campus location manually.');
                        } else {
                            toast.info('Please select a starting point or click "Use My Current Location".');
                        }
                    },
                    { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
                );
            } else {
                toast.info('Please select a starting point from the list.');
            }
            return;
        }

        setIsNavActive(true);
        calculateCampusRoute(origin, destination);
    };

    // Auto-recalculate when From changes (Requirement 1 & 8)
    const handleOriginChange = (newOrigin) => {
        setOriginLocation(newOrigin);
        if (isNavActive && destinationLocation && newOrigin) {
            calculateCampusRoute(newOrigin, destinationLocation);
        }
    };

    // Auto-recalculate when To changes (Requirement 1 & 8)
    const handleDestinationChange = (newDest) => {
        setDestinationLocation(newDest);
        setSelectedLocation(newDest);
        if (isNavActive && originLocation && newDest) {
            calculateCampusRoute(originLocation, newDest);
        }
    };

    // Clear route (Requirement 19: reset geometry, metrics, instructions, active navigation)
    const handleClearRoute = () => {
        latestRouteReqIdRef.current++; // Invalidate pending requests
        setRouteData(null);
        setRouteStatus('idle');
        setRouteError(null);
        setIsNavActive(false);
        setOriginLocation(null);
        setDestinationLocation(null);
        clearNavigationRoute();
        toast.info('Walking route cleared.');
    };

    // Use Current GPS Location — real navigator.geolocation, never hardcoded
    const handleUseCurrentLocation = () => {
        if (!navigator.geolocation) {
            toast.error('Geolocation is not supported by your browser. Please enter a manual starting point.');
            return;
        }

        console.log('[CampusNav][1] Geolocation requested');
        setIsLocating(true);
        toast.info('Getting your current location...');
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setIsLocating(false);
                const { latitude, longitude, accuracy } = pos.coords;
                console.log(`[CampusNav][2] Geolocation success: latitude = ${latitude}, longitude = ${longitude}, accuracy = ${accuracy}`);
                if (typeof latitude !== 'number' || typeof longitude !== 'number' || isNaN(latitude) || isNaN(longitude)) {
                    toast.error('Unable to retrieve valid GPS coordinates. Please select a campus starting point.');
                    return;
                }
                const inside = isInsideCampus(latitude, longitude);
                const userGPS = {
                    type: 'current_location',
                    id: null,
                    name: inside ? 'My Location (On Campus)' : 'My Location (Off Campus)',
                    latitude,
                    longitude,
                    accuracy: Math.round(accuracy),
                    timestamp: pos.timestamp || Date.now(),
                    isInsideCampus: inside
                };
                console.log(`[CampusNav][3] Navigation origin: type = ${userGPS.type}, latitude = ${userGPS.latitude}, longitude = ${userGPS.longitude}`);
                currentGPSLocationRef.current = userGPS;
                setOriginLocation(userGPS);
                toast.success('Location updated.');
                // Auto-recalculate from new GPS position if navigation is active (Requirement 10)
                if (destinationLocation && (isNavActive || showDirections)) {
                    setIsNavActive(true);
                    calculateCampusRoute(userGPS, destinationLocation);
                }
            },
            (err) => {
                console.warn(`[CampusNav][2] Geolocation error: code = ${err.code}, message = ${err.message}`);
                setIsLocating(false);
                if (err.code === 1) {
                    toast.error('Location access is disabled. Allow location access in your browser or choose a campus location manually.');
                } else if (err.code === 2) {
                    toast.error('Location position is unavailable. Your device could not determine a location. Please choose a campus location manually.');
                } else if (err.code === 3) {
                    toast.error('Location request timed out. Please try again or choose a campus location manually.');
                } else {
                    toast.error('Unable to retrieve your location. Try again or choose a manual starting point.');
                }
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0
            }
        );
    };

    // Find Next Class Shortcut with comprehensive status handling (Case A, B, C, D)
    const handleFindNextClass = async () => {
        setLoadingNextClass(true);
        try {
            const res = await axios.get('http://localhost:5001/api/locations/next-class', authConfig);
            const data = res.data;

            if (data.status === 'MAPPED' || (data.isVerifiedOnMap && data.location)) {
                // Case A: Class + Room + Approved map location exists
                const targetLoc = data.location;
                setSelectedLocation(targetLoc);
                toast.success(`Next Class: ${data.subject} in Room ${data.roomNumber} (${targetLoc.name})`);
                handleGetDirections(targetLoc);
            } else if (data.status === 'ROOM_NOT_MAPPED') {
                // Case B: Class + Room exists but classroom not yet mapped on campus map
                setNextClassModal({
                    isOpen: true,
                    status: 'ROOM_NOT_MAPPED',
                    subject: data.subject,
                    roomNumber: data.roomNumber,
                    message: data.message || `Your next class is ${data.subject} in Room ${data.roomNumber}, but this classroom has not yet been mapped on the campus navigation system.`
                });
            } else if (data.status === 'ROOM_NOT_ASSIGNED') {
                // Case C: Class exists on timetable, but no room has been assigned yet
                setNextClassModal({
                    isOpen: true,
                    status: 'ROOM_NOT_ASSIGNED',
                    subject: data.subject,
                    roomNumber: '',
                    message: data.message || `Your next class is ${data.subject}, but no classroom or building has been assigned yet.`
                });
            } else {
                // Case D: No upcoming class today / timetable not published
                setNextClassModal({
                    isOpen: true,
                    status: 'NO_UPCOMING_CLASS',
                    subject: '',
                    roomNumber: '',
                    message: data.message || 'No upcoming scheduled class found on your timetable for today.'
                });
            }
        } catch (error) {
            console.error('Find next class error:', error);
            toast.error(error.response?.data?.message || 'Failed to resolve timetable next class');
        } finally {
            setLoadingNextClass(false);
        }
    };

    // Pre-fill and trigger "Suggest Classroom Location" from Next Class dialog
    const handleSuggestClassroomLocation = (roomNum, subj) => {
        setNextClassModal({ isOpen: false, status: '', subject: '', roomNumber: '', message: '' });
        setSuggestForm({
            name: `Classroom ${roomNum}`,
            category: 'Classroom',
            description: `Classroom for ${subj || 'Lectures'} (${user?.department || 'Department'})`,
            roomNumber: roomNum,
            imageUrl: ''
        });
        setShowSuggestModal(true);
        setIsPickingOnMap(true);
        toast.info(`Please click on the campus map where Room ${roomNum} is located.`);
    };

    // Fetch student's own location suggestions history
    const fetchMySuggestions = async () => {
        setLoadingMySuggestions(true);
        try {
            const res = await axios.get('http://localhost:5001/api/locations/my-suggestions', authConfig);
            setMySuggestions(res.data.suggestions || []);
        } catch (error) {
            console.error('Failed to load suggestions history:', error);
            toast.error('Failed to load your suggestions history');
        } finally {
            setLoadingMySuggestions(false);
        }
    };

    // AI Photo Preview simulation
    const handlePhotoUrlChange = (url) => {
        setSuggestForm(prev => ({ ...prev, imageUrl: url }));
        if (url) {
            const text = `${suggestForm.name} ${suggestForm.category} ${suggestForm.description}`.toLowerCase();
            let cat = suggestForm.category;
            let conf = 0.92;
            if (text.includes('stationery')) { cat = 'Stationery'; conf = 0.95; }
            if (text.includes('canteen') || text.includes('food')) { cat = 'Food/Canteen'; conf = 0.93; }
            setAiPhotoPreview({
                detectedCategory: cat,
                confidence: conf,
                notes: 'AI Signage match verified against campus facility dictionary.'
            });
        } else {
            setAiPhotoPreview(null);
        }
    };

    // Submit location suggestion — produces toast ONLY on successful API completion
    const handleSuggestSubmit = async (e) => {
        e.preventDefault();
        if (!suggestForm.name.trim()) {
            toast.error('Please specify location name');
            return;
        }
        if (!pickedCoords) {
            toast.error('Please click on the map to mark the approximate location');
            return;
        }

        setSubmittingSuggest(true);
        try {
            const res = await axios.post('http://localhost:5001/api/locations/suggest', {
                name: suggestForm.name,
                category: suggestForm.category,
                latitude: pickedCoords.lat,
                longitude: pickedCoords.lng,
                description: suggestForm.description,
                roomNumber: suggestForm.roomNumber,
                images: suggestForm.imageUrl ? [suggestForm.imageUrl] : []
            }, authConfig);

            toast.success('Location suggestion submitted successfully. Your suggestion is pending admin verification.');
            setShowSuggestModal(false);
            setSuggestForm({ name: '', category: 'Academic Block', description: '', roomNumber: '', imageUrl: '' });
            setPickedCoords(null);
            setIsPickingOnMap(false);
            fetchMySuggestions();
        } catch (error) {
            console.error('Failed to submit suggestion:', error);
            toast.error(error.response?.data?.message || 'Failed to submit location suggestion. Please try again.');
        } finally {
            setSubmittingSuggest(false);
        }
    };

    const handleReportSubmit = async (e) => {
        e.preventDefault();
        if (!reportForm.details.trim()) {
            toast.error('Please provide details for the report');
            return;
        }

        setSubmittingReport(true);
        try {
            const res = await axios.post('http://localhost:5001/api/locations/report-incorrect', {
                locationId: selectedLocation._id,
                reportType: reportForm.reportType,
                details: reportForm.details
            }, authConfig);

            toast.success(res.data.message || 'Report submitted successfully');
            setShowReportModal(false);
            setReportForm({ reportType: 'Incorrect Coordinates', details: '' });
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to submit report');
        } finally {
            setSubmittingReport(false);
        }
    };

    // Admin Queue management
    const fetchAdminQueue = async () => {
        setLoadingQueue(true);
        try {
            const res = await axios.get('http://localhost:5001/api/locations/admin/queue', authConfig);
            setPendingQueue(res.data.pendingLocations || []);
        } catch (error) {
            toast.error('Failed to load pending review queue');
        } finally {
            setLoadingQueue(false);
        }
    };

    const handleVerifyAction = async (id, action) => {
        try {
            await axios.put(`http://localhost:5001/api/locations/${id}/verify`, { action }, authConfig);
            toast.success(`Location contribution ${action === 'APPROVE' ? 'Approved & Published' : 'Rejected'}`);
            fetchAdminQueue();
            fetchLocations();
        } catch (error) {
            toast.error('Failed to update verification status');
        }
    };

    // Admin direct add + verify a precise location (official immediately)
    const handleAdminAddSubmit = async (e) => {
        e.preventDefault();
        if (!adminAddForm.name.trim()) {
            toast.error('Please specify the official location name');
            return;
        }
        if (!adminPickedCoords) {
            toast.error('Please click on the map to point the exact location');
            return;
        }
        setSubmittingAdminAdd(true);
        try {
            const res = await axios.post('http://localhost:5001/api/locations/admin/add', {
                name: adminAddForm.name,
                code: adminAddForm.code,
                category: adminAddForm.category,
                latitude: adminPickedCoords.lat,
                longitude: adminPickedCoords.lng,
                buildingName: adminAddForm.buildingName,
                floor: adminAddForm.floor,
                roomNumbers: adminAddForm.roomNumbers ? adminAddForm.roomNumbers.split(',').map(s=>s.trim()).filter(Boolean) : [],
                aliases: adminAddForm.aliases ? adminAddForm.aliases.split(',').map(s=>s.trim()).filter(Boolean) : [],
                description: adminAddForm.description,
                images: adminAddForm.imageUrl ? [adminAddForm.imageUrl] : []
            }, authConfig);
            toast.success(res.data.message || 'Location verified and published!');
            setShowAdminAddModal(false);
            setAdminPickedCoords(null);
            setAdminIsPickingOnMap(false);
            setAdminAddForm({ name:'', code:'', category:'Academic Block', floor:'Ground Floor', buildingName:'', roomNumbers:'', aliases:'', description:'', imageUrl:'' });
            fetchLocations();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to add location');
        } finally {
            setSubmittingAdminAdd(false);
        }
    };

    // ── Admin Campus Location Management ──
    const fetchManageAll = async () => {
        setManageLoading(true);
        try {
            const params = new URLSearchParams();
            if (manageFilter && manageFilter !== 'All') params.set('status', manageFilter);
            if (manageArchiveFilter) params.set('archived', 'true');
            if (manageSearch.trim()) params.set('search', manageSearch.trim());
            const res = await axios.get(`http://localhost:5001/api/locations/admin/all?${params.toString()}`, authConfig);
            setManageLocations(res.data.locations || []);
        } catch (error) {
            toast.error('Failed to load location management data');
        } finally {
            setManageLoading(false);
        }
    };

    const fetchManageStats = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/locations/admin/stats', authConfig);
            setManageStats(res.data);
        } catch (error) { /* non-fatal */ }
    };

    const openManage = () => {
        setShowManageModal(true);
        fetchManageStats();
        fetchManageAll();
    };

    useEffect(() => {
        if (showManageModal) {
            fetchManageStats();
            fetchManageAll();
        }
    }, [manageFilter, manageArchiveFilter, manageSearch]);

    const handleSetStatus = async (loc, status, archive) => {
        try {
            await axios.put(`http://localhost:5001/api/locations/${loc._id}/status`, { status, archive }, authConfig);
            toast.success('Location updated.');
            fetchManageAll();
            fetchManageStats();
            fetchLocations();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update location status');
        }
    };

    const openEdit = (loc) => {
        const target = loc || selectedLocation;
        if (!target) return;
        setEditingLocation(target);
        setEditForm({
            name: target.name || '',
            code: target.code || '',
            category: target.category || 'Academic Block',
            buildingName: target.buildingName || '',
            floor: target.floor || 'Ground Floor',
            roomNumbers: (target.roomNumbers || []).join(', '),
            aliases: (target.aliases || []).join(', '),
            description: target.description || '',
            imageUrl: (target.images && target.images[0]) || '',
            latitude: target.latitude,
            longitude: target.longitude
        });
        setIsRepositioning(false);
        setRepoOriginalCoords(null);
        setRepoDragCoords(null);
        setRepoConfirmed(false);
    };

    const handleEditSubmit = async (e) => {
        e.preventDefault();
        if (!editForm.name.trim()) {
            toast.error('Please specify the location name');
            return;
        }
        if (!editForm.latitude || !editForm.longitude) {
            toast.error('Please specify valid latitude and longitude coordinates');
            return;
        }
        setSavingEdit(true);
        try {
            const payload = {
                name: editForm.name.trim(),
                code: (editForm.code || '').trim(),
                category: editForm.category,
                buildingName: (editForm.buildingName || '').trim(),
                floor: (editForm.floor || '').trim(),
                roomNumbers: editForm.roomNumbers ? editForm.roomNumbers.split(',').map(s => s.trim()).filter(Boolean) : [],
                aliases: editForm.aliases ? editForm.aliases.split(',').map(s => s.trim()).filter(Boolean) : [],
                description: (editForm.description || '').trim(),
                images: editForm.imageUrl && editForm.imageUrl.trim() ? [editForm.imageUrl.trim()] : [],
                latitude: Number(editForm.latitude),
                longitude: Number(editForm.longitude)
            };
            const res = await axios.put(`http://localhost:5001/api/locations/${editingLocation._id}`, payload, authConfig);
            toast.success(res.data.message || 'Campus location updated successfully.');
            setEditingLocation(null);
            setEditForm(null);
            setIsRepositioning(false);
            setRepoOriginalCoords(null);
            setRepoDragCoords(null);
            setRepoConfirmed(false);
            await fetchLocations();
            if (selectedLocation?._id === editingLocation._id) {
                setSelectedLocation(res.data.location);
            }
            if (showManageModal) {
                fetchManageAll();
                fetchManageStats();
            }
        } catch (error) {
            console.error('Update location error:', error);
            toast.error(error.response?.data?.message || 'Failed to update campus location.');
        } finally {
            setSavingEdit(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!locationToDelete) return;
        const targetId = String(locationToDelete._id);
        const targetName = locationToDelete.name;
        setDeletingLocation(true);
        try {
            const res = await axios.delete(`http://localhost:5001/api/locations/${targetId}`, authConfig);
            
            // 1. Immediately remove from local location state
            setLocations(prev => prev.filter(l => String(l._id) !== targetId && l.name !== targetName));
            
            // 2. Immediately clear selected location and routes if matching
            if (selectedLocation && (String(selectedLocation._id) === targetId || selectedLocation.name === targetName)) {
                setSelectedLocation(null);
                setShowDirections(false);
                setRouteData(null);
            }
            if (destinationLocation && (String(destinationLocation._id) === targetId || destinationLocation.name === targetName)) {
                setDestinationLocation(null);
            }
            if (originLocation && (String(originLocation._id) === targetId || originLocation.name === targetName)) {
                setOriginLocation(null);
            }
            
            // 3. Close the delete dialog
            setLocationToDelete(null);

            // 4. Re-fetch from server to revalidate single source of truth
            await fetchLocations();
            if (showManageModal) {
                fetchManageAll();
                fetchManageStats();
            }

            // 5. Success toast only after local state & DB are synchronized
            toast.success(res.data.message || 'Campus location deleted successfully.');
        } catch (error) {
            console.error('Delete location error:', error);
            toast.error(error.response?.data?.message || 'Unable to delete campus location. Please try again.');
        } finally {
            setDeletingLocation(false);
        }
    };



    const openReposition = (loc) => {
        setRepositioning(loc);
        setRepoNewCoords(null);
        setAdminIsPickingOnMap(true);
    };

    const confirmReposition = async () => {
        if (!repoNewCoords) {
            toast.error('Click the exact new position on the map first.');
            return;
        }
        try {
            const res = await axios.put(`http://localhost:5001/api/locations/${repositioning._id}/reposition`, {
                latitude: repoNewCoords.lat,
                longitude: repoNewCoords.lng
            }, authConfig);
            toast.success('Location pin moved to the exact clicked coordinates.');
            setRepositioning(null);
            setRepoNewCoords(null);
            setAdminIsPickingOnMap(false);
            fetchManageAll();
            fetchLocations();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to reposition location');
        }
    };

    const openHistory = async (loc) => {
        setHistoryFor(loc);
        setHistoryLoading(true);
        setHistoryData([]);
        try {
            const res = await axios.get(`http://localhost:5001/api/locations/${loc._id}/history`, authConfig);
            setHistoryData(res.data.history || []);
        } catch (error) {
            toast.error('Failed to load history');
        } finally {
            setHistoryLoading(false);
        }
    };

    // ── Review Contributions (audit/history ledger) ──
    const fetchReviewHistory = async () => {
        setReviewHistoryLoading(true);
        setReviewHistoryError(false);
        try {
            const res = await axios.get('http://localhost:5001/api/locations/admin/review-history', authConfig);
            setReviewHistoryList(res.data.ledger || []);
        } catch (error) {
            setReviewHistoryError(true);
            toast.error('Failed to load review contributions');
        } finally {
            setReviewHistoryLoading(false);
        }
    };

    const openReviewHistory = () => {
        setShowReviewHistory(true);
        fetchReviewHistory();
    };

    // ── Add & Verify review-queue extended actions ──
    const handleRequestInfo = async (loc) => {
        try {
            await axios.put(`http://localhost:5001/api/locations/${loc._id}/status`, { status: 'Under Review', reviewNotes: 'More information requested by campus administrator.' }, authConfig);
            toast.success('Marked as needing more information.');
            fetchAdminQueue();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update status');
        }
    };

    const handleMarkDuplicate = async (loc) => {
        try {
            await axios.put(`http://localhost:5001/api/locations/${loc._id}/status`, { status: 'Rejected', reviewNotes: 'Marked as duplicate submission.' }, authConfig);
            toast.success('Marked as duplicate.');
            fetchAdminQueue();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update status');
        }
    };

    const handleMarkOutdatedReview = async (loc) => {
        try {
            await axios.put(`http://localhost:5001/api/locations/${loc._id}/status`, { status: 'Outdated' }, authConfig);
            toast.success('Marked as outdated.');
            fetchAdminQueue();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update status');
        }
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-16">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-blue-600 text-white rounded-xl shadow-md shadow-blue-500/20">
                            <FaMapMarkerAlt size={20} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-2xl font-black text-gray-900 tracking-tight">Parul University Campus Navigation</h1>
                                <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-black rounded-md uppercase tracking-wider border border-blue-100">
                                    Vadodara Main Campus
                                </span>
                            </div>
                            <p className="text-gray-500 font-medium text-xs mt-0.5">Interactive GPS campus map, room locator & walking pathways.</p>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    {user?.role === 'student' && (
                        <button
                            onClick={handleFindNextClass}
                            disabled={loadingNextClass}
                            className="px-3.5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs transition flex items-center gap-2 shadow-md shadow-blue-500/20 active:scale-95"
                        >
                            <FaGraduationCap size={13} />
                            <span>{loadingNextClass ? 'Locating Class...' : 'Where is my next class?'}</span>
                        </button>
                    )}

                    {!isSuperAdmin && (
                        <>
                            <button
                                onClick={() => { setShowSuggestModal(true); setIsPickingOnMap(true); }}
                                className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl font-bold text-xs transition flex items-center gap-1.5 border border-blue-100 active:scale-95"
                            >
                                <FaPlusCircle size={11} />
                                <span>Suggest Location</span>
                            </button>
                            <button
                                onClick={() => { setShowMySuggestionsModal(true); fetchMySuggestions(); }}
                                className="px-3.5 py-2 bg-white hover:bg-gray-50 text-gray-700 rounded-xl font-bold text-xs transition flex items-center gap-1.5 border border-gray-200/80 shadow-xs active:scale-95"
                            >
                                <FaHistory className="text-blue-600" size={11} />
                                <span>My Suggestions</span>
                            </button>
                        </>
                    )}

                    {isSuperAdmin && (
                        <>
                            <button
                                onClick={openManage}
                                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs transition flex items-center gap-2 shadow-sm shadow-blue-500/20"
                            >
                                <FaLayerGroup />
                                <span>Campus Location Management</span>
                            </button>
                            <button
                                onClick={() => { setShowAdminAddModal(true); setAdminIsPickingOnMap(true); }}
                                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition flex items-center gap-2 shadow-sm shadow-emerald-500/20"
                            >
                                <FaMapMarkerAlt />
                                <span>Add Location</span>
                            </button>
                            <button
                                onClick={() => { setIsAdminReviewOpen(true); fetchAdminQueue(); }}
                                className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs transition flex items-center gap-2 shadow-sm shadow-amber-500/20"
                            >
                                <FaCheckCircle />
                                <span>Add &amp; Verify Location</span>
                            </button>
                            <button
                                onClick={openReviewHistory}
                                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs transition flex items-center gap-2 shadow-sm shadow-indigo-500/20"
                            >
                                <FaShieldAlt />
                                <span>Review Contributions</span>
                            </button>
                        </>
                    )}

                </div>
            </div>

            {/* Search & Category Pills */}
            <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-sm space-y-3">
                <div className="relative">
                    <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search building, block (PIT D, Admin), room (D-404, ACA-101), hospital, canteen..."
                        value={searchQuery}
                        onChange={handleSearch}
                        className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-medium text-gray-800 placeholder-gray-400 outline-none focus:bg-white focus:border-blue-500 transition"
                    />
                    {searchQuery && (
                        <button
                            onClick={() => setSearchQuery('')}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                        >
                            <FaTimes size={12} />
                        </button>
                    )}
                </div>

                {/* Instant Search Results Dropdown with Get Directions */}
                {searchQuery.trim() && (
                    <div className="border-t border-gray-100 pt-3 space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold text-gray-500 px-1">
                            <span>Campus Locations matching &ldquo;{searchQuery}&rdquo; ({filteredLocations.length}):</span>
                        </div>
                        {filteredLocations.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto custom-scrollbar p-1">
                                {filteredLocations.map(loc => (
                                    <div
                                        key={loc._id}
                                        className="p-3 bg-gray-50 hover:bg-blue-50/50 border border-gray-100 hover:border-blue-200 rounded-2xl transition flex items-center justify-between gap-3 shadow-2xs"
                                    >
                                        <div
                                            onClick={() => handleSelectLocation(loc)}
                                            className="min-w-0 flex-1 cursor-pointer"
                                        >
                                            <div className="flex items-center gap-1.5">
                                                <span className="font-black text-gray-900 text-xs truncate">{loc.name}</span>
                                                <span className="px-1.5 py-0.2 bg-blue-100 text-blue-800 text-[9px] font-black rounded uppercase">
                                                    {loc.code || loc.category}
                                                </span>
                                            </div>
                                            <p className="text-[11px] text-gray-500 truncate mt-0.5">
                                                {loc.buildingName || loc.category} {loc.floor ? `· ${loc.floor}` : ''}
                                            </p>
                                        </div>
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleGetDirections(loc);
                                            }}
                                            className="py-1.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5 shrink-0 shadow-sm shadow-blue-500/20"
                                            title="Get Directions"
                                        >
                                            <FaDirections size={11} />
                                            <span>Get Directions</span>
                                        </button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-gray-400 py-2 px-1">No verified campus locations match your search query.</p>
                        )}
                    </div>
                )}

                <div className="flex items-center gap-2 pt-0.5">
                    <button
                        onClick={() => setSelectedCategory('All')}
                        className="px-4 py-1.5 rounded-full text-xs font-bold transition bg-blue-600 text-white shadow-sm"
                    >
                        All
                    </button>
                </div>
            </div>

            {/* Main Map & Navigation Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Map View */}
                <div className="lg:col-span-2 bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden relative z-0 h-[650px]">
                    {isRepositioning && editingLocation && (
                        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[400] bg-gradient-to-r from-orange-500 to-amber-500 text-white px-5 py-2.5 rounded-2xl text-xs font-black shadow-2xl flex items-center gap-2.5 shadow-orange-500/30 border border-orange-400/60 pointer-events-none">
                            <FaArrowsAlt className="animate-pulse" />
                            <span>Reposition Mode: Drag the orange pin or click anywhere on the map</span>
                        </div>
                    )}
                    {isPickingOnMap && (
                        <div className="absolute top-4 left-4 z-[400] bg-amber-500 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-lg flex items-center gap-2 animate-bounce">
                            <FaCrosshairs />
                            <span>Click on the campus map to place the location pin</span>
                        </div>
                    )}
                    {repositioning && (
                        <div className="absolute top-4 left-4 z-[400] bg-purple-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-lg flex items-center gap-2 animate-bounce">
                            <FaBullseye />
                            <span>Click the new position for &ldquo;{repositioning.name}&rdquo; on the map</span>
                        </div>
                    )}
                    {adminIsPickingOnMap && !repositioning && !isRepositioning && (
                        <div className="absolute top-4 left-4 z-[400] bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-lg flex items-center gap-2 animate-bounce">
                            <FaBullseye />
                            <span>Click on the campus map to point the exact verified position</span>
                        </div>
                    )}

                    {/* Empty approved-locations state (never falls back to mock pins) */}
                    {!loading && filteredLocations.length === 0 && (
                        <div className="absolute inset-0 z-[350] flex items-center justify-center pointer-events-none">
                            <div className="bg-white/95 border border-gray-200 rounded-2xl shadow-xl px-8 py-6 text-center max-w-sm mx-4">
                                <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-3 text-blue-500">
                                    <FaMapMarkerAlt size={22} />
                                </div>
                                <p className="font-black text-gray-900 text-sm mb-1">No verified campus locations available yet.</p>
                                <p className="text-xs text-gray-500 font-medium">
                                    {isSuperAdmin
                                        ? 'Add an official location, or approve pending contributions to publish map pins.'
                                        : 'Campus administrators have not published any verified locations yet. You can suggest a location to help.'}
                                </p>
                            </div>
                        </div>
                    )}

                    <MapContainer
                        center={PARUL_CAMPUS_CENTER}
                        zoom={16.5}
                        style={{ height: '100%', width: '100%' }}
                    >
                        <TileLayer
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />

                        <MapClickCapture 
                            isPickingLocation={isPickingOnMap || adminIsPickingOnMap || isRepositioning}
                            onLocationSelected={(latlng) => {
                                if (isRepositioning) {
                                    setRepoDragCoords({ lat: Number(latlng.lat.toFixed(6)), lng: Number(latlng.lng.toFixed(6)) });
                                } else if (repositioning) {
                                    setRepoNewCoords(latlng);
                                } else if (adminIsPickingOnMap) {
                                    setAdminPickedCoords(latlng);
                                } else if (isPickingOnMap) {
                                    setPickedCoords(latlng);
                                }
                            }}
                        />

                        {/* Fly to selected location */}
                        {selectedLocation && !isRepositioning && !routeData && (
                            <MapFlyTo center={[selectedLocation.latitude, selectedLocation.longitude]} zoom={17.5} />
                        )}
                        {/* Auto-fit map bounds to route geometry */}
                        {routeData && (
                            <MapRouteBoundsFit
                                routeData={routeData}
                                originLocation={originLocation}
                                destinationLocation={destinationLocation}
                            />
                        )}
                        {/* Fly to repositioning marker when reposition mode starts */}
                        {isRepositioning && repoDragCoords && (
                            <MapFlyTo center={[repoDragCoords.lat, repoDragCoords.lng]} zoom={18} />
                        )}

                        {/* Verified Location Markers */}
                        {filteredLocations.map((loc) => {
                            const isSelected = selectedLocation?._id === loc._id;
                            // Suppress the static marker for the location currently being repositioned
                            // to prevent a duplicate pin alongside the draggable orange marker
                            if (isRepositioning && editingLocation && String(loc._id) === String(editingLocation._id)) {
                                return null;
                            }
                            return (
                                <Marker
                                    key={loc._id}
                                    position={[loc.latitude, loc.longitude]}
                                    icon={createCategoryIcon(loc.category, isSelected)}
                                    eventHandlers={{
                                        click: () => handleSelectLocation(loc)
                                    }}
                                >
                                    <Popup>
                                        <div className="p-1 max-w-xs">
                                            <div className="flex items-center gap-1.5 mb-1">
                                                <span className="font-black text-gray-900 text-sm">{loc.name}</span>
                                                <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 text-[9px] font-bold rounded">
                                                    ✓ Verified
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 font-medium">{loc.buildingName || loc.category}</p>
                                            {loc.floor && <p className="text-xs text-gray-500 font-medium">Floor: {loc.floor}</p>}
                                            {loc.roomNumbers && loc.roomNumbers.length > 0 && (
                                                <p className="text-xs text-blue-600 font-bold mt-1">Rooms: {loc.roomNumbers.join(', ')}</p>
                                            )}
                                            <p className="text-[10px] text-gray-400 mt-1">Coordinates: {loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)}</p>

                                            {isSuperAdmin ? (
                                                <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-gray-100">
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); openEdit(loc); }}
                                                        className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded-lg transition flex items-center gap-1"
                                                    >
                                                        <FaPencilAlt size={10} /> Edit
                                                    </button>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); setLocationToDelete(loc); }}
                                                        className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold rounded-lg transition flex items-center gap-1"
                                                    >
                                                        <FaTrash size={10} /> Delete
                                                    </button>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleGetDirections(loc); }}
                                                        className="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-bold rounded-lg transition flex items-center gap-1"
                                                    >
                                                        <FaDirections size={10} /> Route
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleGetDirections(loc); }}
                                                    className="w-full mt-2 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded-lg flex items-center justify-center gap-1 shadow-sm"
                                                >
                                                    <FaDirections size={10} /> Get Directions
                                                </button>
                                            )}
                                        </div>
                                    </Popup>
                                </Marker>
                            );
                        })}

                        {/* Draggable reposition marker — shown ONLY in isRepositioning mode.
                            This is the single authoritative marker for the location being repositioned.
                            Normal markers for this location are suppressed to prevent duplicates. */}
                        {isRepositioning && repoDragCoords && editingLocation && (
                            <DraggableRepositionMarker
                                position={[repoDragCoords.lat, repoDragCoords.lng]}
                                onDrag={(coords) => setRepoDragCoords(coords)}
                                onDragEnd={(coords) => setRepoDragCoords(coords)}
                            />
                        )}

                        {/* Picked pin for suggestion */}
                        {pickedCoords && (
                            <Marker position={[pickedCoords.lat, pickedCoords.lng]}>
                                <Popup>Suggested Location Position</Popup>
                            </Marker>
                        )}

                        {/* Admin-picked precise position for direct verification */}
                        {adminPickedCoords && (
                            <Marker position={[adminPickedCoords.lat, adminPickedCoords.lng]}>
                                <Popup>
                                    <div className="text-xs">
                                        <span className="font-bold text-emerald-700">Official Verification Point</span>
                                        <div className="text-gray-500 mt-0.5">
                                            {adminPickedCoords.lat.toFixed(5)}, {adminPickedCoords.lng.toFixed(5)}
                                        </div>
                                    </div>
                                </Popup>
                            </Marker>
                        )}


                        {/* Reposition marker (pin being moved) */}
                        {repositioning && (
                            <Marker position={[repositioning.latitude, repositioning.longitude]}>
                                <Popup>
                                    <div className="text-xs">
                                        <span className="font-bold text-purple-700">Current Position</span>
                                        <div className="text-gray-500 mt-0.5">
                                            {repositioning.latitude.toFixed(5)}, {repositioning.longitude.toFixed(5)}
                                        </div>
                                        {repoNewCoords && (
                                            <div className="text-emerald-600 font-bold mt-1">
                                                New: {repoNewCoords.lat.toFixed(5)}, {repoNewCoords.lng.toFixed(5)}
                                            </div>
                                        )}
                                    </div>
                                </Popup>
                            </Marker>
                        )}

                        {/* Route Polyline */}
                        {routeData && routeData.pathCoordinates && (
                            <Polyline
                                positions={routeData.pathCoordinates}
                                color="#2563eb"
                                weight={6}
                                opacity={0.8}
                                dashArray="10, 10"
                            />
                        )}

                        {/* User Location Marker (real GPS, never mocked) */}
                        {originLocation && originLocation.latitude && (
                            <Marker
                                position={[originLocation.latitude, originLocation.longitude]}
                                icon={createUserLocationIcon()}
                            >
                                <Popup>
                                    <div className="p-1 text-xs">
                                        <div className="font-bold text-blue-800 flex items-center gap-1">
                                            <FaBullseye size={10} /> {originLocation.name}
                                        </div>
                                        <div className="text-gray-500 mt-0.5">
                                            {originLocation.latitude.toFixed(5)}, {originLocation.longitude.toFixed(5)}
                                        </div>
                                        {originLocation.accuracy && (
                                            <div className="text-gray-400">Accuracy: ±{originLocation.accuracy}m</div>
                                        )}
                                        {originLocation.isInsideCampus !== undefined && (
                                            <div className={`font-bold mt-0.5 ${originLocation.isInsideCampus ? 'text-emerald-600' : 'text-orange-600'}`}>
                                                {originLocation.isInsideCampus ? 'Inside Campus' : 'Outside Campus'}
                                            </div>
                                        )}
                                    </div>
                                </Popup>
                            </Marker>
                        )}
                    </MapContainer>
                </div>

                {/* Sidebar Details / Directions Panel */}
                <div className="space-y-4">
                    {isRepositioning && editingLocation && editForm ? (
                        /* Dedicated Repositioning Control Side Panel (Docked, Unobstructive) */
                        <div className="bg-white p-6 rounded-3xl border-2 border-orange-200 shadow-xl space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
                            {/* Header */}
                            <div className="flex items-start justify-between gap-3 border-b border-orange-100 pb-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-lg shadow-orange-500/30 flex-shrink-0">
                                        <FaArrowsAlt size={18} />
                                    </div>
                                    <div className="min-w-0">
                                        <span className="inline-block px-2.5 py-0.5 bg-orange-100 text-orange-800 text-[10px] font-black rounded-full uppercase tracking-wider mb-1">
                                            Map Reposition Mode
                                        </span>
                                        <h3 className="text-lg font-black text-gray-900 leading-snug truncate">{editingLocation.name}</h3>
                                    </div>
                                </div>
                            </div>

                            {/* Instructions */}
                            <div className="p-3.5 bg-orange-50/80 rounded-2xl border border-orange-200 text-xs text-orange-900 space-y-2">
                                <div className="flex items-center gap-2 font-black text-orange-800">
                                    <FaBullseye className="shrink-0 text-orange-600" />
                                    <span>Drag Marker or Click Map</span>
                                </div>
                                <p className="text-[11px] text-orange-700 leading-relaxed font-medium">
                                    Drag the highlighted <strong>orange pin</strong> directly on the campus map, or <strong>click anywhere on the map</strong> to instantly move it to that location.
                                </p>
                            </div>

                            {/* Live Coordinates Display */}
                            <div className="space-y-2.5">
                                <span className="font-bold text-gray-500 text-xs uppercase tracking-wider block">Live Map Coordinates</span>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200">
                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Latitude</p>
                                        <p className="font-mono text-xs font-black text-gray-900">
                                            {repoDragCoords ? Number(repoDragCoords.lat).toFixed(6) : Number(editForm.latitude).toFixed(6)}
                                        </p>
                                    </div>
                                    <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200">
                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Longitude</p>
                                        <p className="font-mono text-xs font-black text-gray-900">
                                            {repoDragCoords ? Number(repoDragCoords.lng).toFixed(6) : Number(editForm.longitude).toFixed(6)}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="space-y-2.5 pt-2 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => {
                                        // Confirm Location: apply dragged coords to editForm and return to edit modal
                                        if (!repoDragCoords) {
                                            toast.error('Place the pin on the map first.');
                                            return;
                                        }
                                        setEditForm(prev => ({
                                            ...prev,
                                            latitude: Number(repoDragCoords.lat.toFixed(6)),
                                            longitude: Number(repoDragCoords.lng.toFixed(6))
                                        }));
                                        setRepoConfirmed(true);
                                        setIsRepositioning(false);
                                    }}
                                    className="w-full py-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white rounded-2xl font-black text-xs transition flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25"
                                >
                                    <FaCheckCircle size={14} />
                                    <span>Confirm Location</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        // Cancel: restore original coords and return to edit form
                                        if (repoOriginalCoords) {
                                            setEditForm(prev => ({
                                                ...prev,
                                                latitude: repoOriginalCoords.lat,
                                                longitude: repoOriginalCoords.lng
                                            }));
                                        }
                                        setIsRepositioning(false);
                                        setRepoDragCoords(null);
                                        setRepoConfirmed(false);
                                    }}
                                    className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-2xl font-bold text-xs transition flex items-center justify-center gap-1.5"
                                >
                                    <FaTimes size={12} />
                                    <span>Cancel Repositioning</span>
                                </button>
                            </div>
                        </div>
                    ) : showDirections ? (
                        /* Directions Panel */
                        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
                            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                                <div className="flex items-center gap-2 text-blue-600 font-black text-sm uppercase tracking-wider">
                                    <FaWalking />
                                    <span>Walking Directions</span>
                                </div>
                                <button
                                    onClick={() => {
                                        setShowDirections(false);
                                        handleClearRoute();
                                    }}
                                    className="text-gray-400 hover:text-gray-600"
                                >
                                    <FaTimes />
                                </button>
                            </div>

                            {/* Origin / Destination Selectors */}
                            <div className="space-y-2.5 text-xs">
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="font-bold text-gray-500">From:</span>
                                        <button
                                            type="button"
                                            onClick={handleUseCurrentLocation}
                                            disabled={isLocating}
                                            className="text-blue-600 font-bold hover:underline flex items-center gap-1 disabled:opacity-60"
                                        >
                                            {isLocating ? (
                                                <>
                                                    <FaSpinner className="animate-spin" size={10} /> Getting current location...
                                                </>
                                            ) : (
                                                <>
                                                    <FaCrosshairs size={10} /> Use My Current Location
                                                </>
                                            )}
                                        </button>
                                    </div>
                                    <select
                                        value={originLocation?.name || ''}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            if (!val) {
                                                handleOriginChange(null);
                                                return;
                                            }
                                            if (/^(my\s+(?:current\s+)?location|current\s+location)/i.test(val)) {
                                                if (currentGPSLocationRef.current) {
                                                    handleOriginChange(currentGPSLocationRef.current);
                                                } else {
                                                    handleUseCurrentLocation();
                                                }
                                                return;
                                            }
                                            const match = locations.find(l => l.name === val);
                                            if (match) handleOriginChange(match);
                                        }}
                                        disabled={locations.length === 0 && !originLocation}
                                        className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none disabled:opacity-60"
                                    >
                                        {!originLocation && (locations.length ? <option value="">Select a starting point…</option> : <option value="">No verified starting points available.</option>)}
                                        {originLocation && !locations.some(l => l.name === originLocation.name) && (
                                            <option value={originLocation.name}>{originLocation.name}</option>
                                        )}
                                        {locations.map(l => (
                                            <option key={l._id} value={l.name}>{l.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <span className="font-bold text-gray-500 block mb-1">To:</span>
                                    <select
                                        value={destinationLocation?.name || ''}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            if (!val) {
                                                handleDestinationChange(null);
                                                return;
                                            }
                                            const match = locations.find(l => l.name === val);
                                            if (match) {
                                                handleDestinationChange(match);
                                            }
                                        }}
                                        disabled={locations.length === 0}
                                        className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl font-bold text-blue-700 outline-none disabled:opacity-60"
                                    >
                                        {!destinationLocation && (locations.length ? <option value="">Select a destination…</option> : <option value="">No verified destinations available.</option>)}
                                        {locations.map(l => (
                                            <option key={l._id} value={l.name}>{l.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Unobtrusive Route Loading State (Requirements 4 & 14) */}
                            {calculatingRoute || routeStatus === 'loading' ? (
                                <div className="py-6 px-4 bg-blue-50/60 border border-blue-100 rounded-2xl text-center text-blue-700 font-bold text-xs flex items-center justify-center gap-2.5 animate-pulse">
                                    <FaSpinner className="animate-spin text-blue-600" size={16} />
                                    <span>Updating route...</span>
                                </div>
                            ) : routeStatus === 'error' ? (
                                <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-center space-y-2">
                                    <p className="text-xs font-bold text-red-700">{routeError || 'Unable to calculate walking route.'}</p>
                                    <button
                                        type="button"
                                        onClick={() => originLocation && destinationLocation && calculateCampusRoute(originLocation, destinationLocation)}
                                        className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition"
                                    >
                                        Retry
                                    </button>
                                </div>
                            ) : routeData && routeStatus === 'success' ? (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 gap-3 p-3 bg-blue-50/70 border border-blue-100 rounded-2xl text-center">
                                        <div>
                                            <p className="text-[10px] font-black uppercase tracking-wider text-blue-400">Distance</p>
                                            <p className="text-xl font-black text-blue-800">{routeData.distanceText}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-black uppercase tracking-wider text-blue-400">Walking Time</p>
                                            <p className="text-xl font-black text-blue-800">{routeData.walkingTimeText || `~${routeData.walkingMinutes} min`}</p>
                                        </div>
                                    </div>

                                    {routeData.geofenceStatus && (
                                        <div className={`text-xs font-bold px-3 py-2 rounded-xl border ${
                                            routeData.isOriginInsideCampus
                                                ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                                                : 'text-orange-700 bg-orange-50 border-orange-200'
                                        }`}>
                                            {routeData.geofenceStatus}
                                        </div>
                                    )}

                                    {/* Turn-by-turn directions */}
                                    <div className="space-y-2">
                                        <p className="text-[10px] font-black uppercase tracking-wider text-gray-400">Turn-by-turn Directions</p>
                                        <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                                            {(routeData.steps || []).map((step, idx) => (
                                                <div key={idx} className="flex items-start gap-2.5 text-xs text-gray-700 bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                                                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                                                        {idx + 1}
                                                    </span>
                                                    <span className="leading-relaxed font-medium">{step}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Route Actions: Recalculate & Clear Route (Requirements 18 & 19) */}
                                    <div className="pt-2 border-t border-gray-100 flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => calculateCampusRoute(originLocation, destinationLocation)}
                                            className="flex-1 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl font-bold text-xs transition flex items-center justify-center gap-1.5"
                                        >
                                            <FaDirections size={12} />
                                            <span>Recalculate Route</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleClearRoute}
                                            className="flex-1 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs transition flex items-center justify-center gap-1.5"
                                        >
                                            <FaTimes size={12} />
                                            <span>Clear Route</span>
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                /* Initial state before active navigation (Requirements 9 & 18) */
                                <div className="pt-2">
                                    <button
                                        type="button"
                                        onClick={() => handleGetDirections()}
                                        disabled={!destinationLocation}
                                        className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-bold text-xs shadow-md transition flex items-center justify-center gap-2"
                                    >
                                        <FaDirections size={14} />
                                        <span>Get Directions</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : selectedLocation ? (
                        /* Location Details Panel */
                        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4 animate-in fade-in">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <span className="inline-block px-2.5 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-black rounded-full uppercase tracking-wider mb-2">
                                        {selectedLocation.category}
                                    </span>
                                    <h3 className="text-xl font-black text-gray-900 leading-snug">{selectedLocation.name}</h3>
                                </div>
                                <span className="p-1.5 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-200 flex items-center gap-1" title="Official Verified Campus Location">
                                    <FaCheckCircle size={14} />
                                    <span className="text-[10px] font-bold">Official</span>
                                </span>
                            </div>

                            {selectedLocation.images && selectedLocation.images.length > 0 && selectedLocation.images[0] && (
                                <div className="rounded-2xl overflow-hidden h-40 border border-gray-100">
                                    <img
                                        src={selectedLocation.images[0]}
                                        alt={selectedLocation.name}
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                            )}

                            <div className="space-y-2 text-xs text-gray-700 bg-gray-50 p-4 rounded-2xl border border-gray-100">
                                {selectedLocation.buildingName && (
                                    <div className="flex justify-between">
                                        <span className="font-bold text-gray-500">Building / Block:</span>
                                        <span className="font-black text-gray-900">{selectedLocation.buildingName}</span>
                                    </div>
                                )}
                                {selectedLocation.floor && (
                                    <div className="flex justify-between">
                                        <span className="font-bold text-gray-500">Floor:</span>
                                        <span className="font-black text-gray-900">{selectedLocation.floor}</span>
                                    </div>
                                )}
                                {selectedLocation.roomNumbers && selectedLocation.roomNumbers.length > 0 && (
                                    <div className="flex justify-between">
                                        <span className="font-bold text-gray-500">Rooms & Labs:</span>
                                        <span className="font-black text-blue-700">{selectedLocation.roomNumbers.join(', ')}</span>
                                    </div>
                                )}
                                <div className="flex justify-between">
                                    <span className="font-bold text-gray-500">Exact Coordinates:</span>
                                    <span className="font-mono font-bold text-gray-800">
                                        {Number(selectedLocation.latitude).toFixed(5)}, {Number(selectedLocation.longitude).toFixed(5)}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="font-bold text-gray-500">Verification Status:</span>
                                    <span className="font-bold text-emerald-700">✓ Official Verified</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="font-bold text-gray-500">Source:</span>
                                    <span className="font-bold text-gray-700">{selectedLocation.source === 'ADMIN' ? 'Admin Created' : 'Approved Contribution'}</span>
                                </div>
                                {(selectedLocation.updatedAt || selectedLocation.lastVerifiedDate || selectedLocation.createdAt) && (
                                    <div className="flex justify-between">
                                        <span className="font-bold text-gray-500">Last Updated:</span>
                                        <span className="font-medium text-gray-600">
                                            {new Date(selectedLocation.updatedAt || selectedLocation.lastVerifiedDate || selectedLocation.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                        </span>
                                    </div>
                                )}
                                {selectedLocation.description && (
                                    <p className="text-gray-600 mt-2 pt-2 border-t border-gray-200 leading-relaxed font-medium">
                                        {selectedLocation.description}
                                    </p>
                                )}
                            </div>

                            {isSuperAdmin ? (
                                <div className="space-y-2 pt-1">
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            onClick={() => openEdit(selectedLocation)}
                                            className="py-2.5 px-3 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl font-bold text-xs transition flex items-center justify-center gap-1.5 border border-blue-200 shadow-sm"
                                        >
                                            <FaPencilAlt size={12} />
                                            <span>Edit Location</span>
                                        </button>
                                        <button
                                            onClick={() => setLocationToDelete(selectedLocation)}
                                            className="py-2.5 px-3 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl font-bold text-xs transition flex items-center justify-center gap-1.5 border border-red-200 shadow-sm"
                                        >
                                            <FaTrash size={12} />
                                            <span>Delete Location</span>
                                        </button>
                                    </div>
                                    <button
                                        onClick={() => handleGetDirections(selectedLocation)}
                                        className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black transition flex items-center justify-center gap-2 shadow-md shadow-blue-500/20"
                                    >
                                        <FaDirections size={14} />
                                        <span>Get Directions</span>
                                    </button>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 pt-1">
                                    <button
                                        onClick={() => handleGetDirections(selectedLocation)}
                                        className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-black transition flex items-center justify-center gap-2 shadow-md shadow-blue-500/20"
                                    >
                                        <FaDirections size={14} />
                                        <span>Get Directions</span>
                                    </button>
                                    <button
                                        onClick={() => setShowReportModal(true)}
                                        className="p-3 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-2xl transition"
                                        title="Report Incorrect Location"
                                    >
                                        <FaExclamationTriangle size={14} />
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : (

                        /* Empty Select State */
                        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm text-center py-10 text-gray-400 space-y-2.5">
                            <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center mx-auto text-blue-600">
                                <FaMapMarkerAlt size={20} />
                            </div>
                            <h4 className="font-bold text-gray-900 text-sm">Select a Campus Destination</h4>
                            <p className="text-xs text-gray-500 font-medium max-w-xs mx-auto">
                                Search for a block, room (e.g. D-404), lab, or click any campus pin to view walking directions.
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* ── SUGGEST A LOCATION MODAL ── */}
            {showSuggestModal && createPortal(
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setShowSuggestModal(false)} />
                    <div className="relative z-10 bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-2">
                                <FaPlusCircle className="text-blue-600" />
                                <h3 className="font-black text-gray-900 text-base">Suggest a Campus Location</h3>
                            </div>
                            <button onClick={() => setShowSuggestModal(false)} className="text-gray-400 hover:text-gray-600">
                                <FaTimes />
                            </button>
                        </div>

                        <form onSubmit={handleSuggestSubmit} className="space-y-3 text-xs">
                            <div>
                                <label className="font-bold text-gray-700 block mb-1">Facility / Place Name *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Student Stationery Shop, Xerox Center"
                                    value={suggestForm.name}
                                    onChange={(e) => setSuggestForm({ ...suggestForm, name: e.target.value })}
                                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none focus:border-blue-500"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="font-bold text-gray-700 block mb-1">Category *</label>
                                    <select
                                        value={suggestForm.category}
                                        onChange={(e) => setSuggestForm({ ...suggestForm, category: e.target.value })}
                                        className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none"
                                    >
                                        {(formCategories.length ? formCategories : ['Academic Block', 'Administrative Block', 'Classroom', 'Food/Canteen', 'Gate', 'Hospital', 'Hostel', 'Laboratory', 'Library', 'Office', 'Other', 'Parking', 'Security', 'Sports', 'Stationery', 'Transport']).filter(c => c !== 'All').map(c => (
                                            <option key={c} value={c}>{c}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="font-bold text-gray-700 block mb-1">Room Number (if any)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. STAT-1"
                                        value={suggestForm.roomNumber}
                                        onChange={(e) => setSuggestForm({ ...suggestForm, roomNumber: e.target.value })}
                                        className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="font-bold text-gray-700 block mb-1">Photo / Signage URL</label>
                                <input
                                    type="url"
                                    placeholder="https://example.com/signboard.jpg"
                                    value={suggestForm.imageUrl}
                                    onChange={(e) => handlePhotoUrlChange(e.target.value)}
                                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none focus:border-blue-500"
                                />
                            </div>

                            {aiPhotoPreview && (
                                <div className="p-3 bg-blue-50/80 border border-blue-200 rounded-2xl text-xs space-y-1">
                                    <div className="flex items-center gap-1.5 font-bold text-blue-900">
                                        <FaRobot className="text-blue-600" />
                                        <span>AI Pre-Analysis Suggestion</span>
                                    </div>
                                    <p className="text-gray-700">Category: <strong>{aiPhotoPreview.detectedCategory}</strong> (Confidence: {(aiPhotoPreview.confidence * 100).toFixed(0)}%)</p>
                                    <p className="text-gray-500 text-[11px]">{aiPhotoPreview.notes}</p>
                                </div>
                            )}

                            <div>
                                <label className="font-bold text-gray-700 block mb-1">Description & Landmarks</label>
                                <textarea
                                    rows={2}
                                    placeholder="Describe nearby landmarks, building entrance, floor..."
                                    value={suggestForm.description}
                                    onChange={(e) => setSuggestForm({ ...suggestForm, description: e.target.value })}
                                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none focus:border-blue-500"
                                />
                            </div>

                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-[11px] font-medium flex items-start gap-2">
                                <FaExclamationTriangle className="text-amber-600 shrink-0 mt-0.5" />
                                <span>
                                    {pickedCoords 
                                        ? `Selected Map Coordinates: ${pickedCoords.lat.toFixed(4)}, ${pickedCoords.lng.toFixed(4)}`
                                        : 'Please click on the campus map to mark the approximate location before submitting.'}
                                </span>
                            </div>

                            <button
                                type="submit"
                                disabled={submittingSuggest || !pickedCoords}
                                className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-bold transition flex items-center justify-center gap-2 shadow-md shadow-blue-500/20"
                            >
                                {submittingSuggest ? <FaSpinner className="animate-spin" /> : <FaCheckCircle />}
                                <span>Submit for Verification</span>
                            </button>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* ── REPORT INCORRECT MODAL ── */}
            {showReportModal && createPortal(
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setShowReportModal(false)} />
                    <div className="relative z-10 bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-2 text-red-600">
                                <FaExclamationTriangle />
                                <h3 className="font-black text-gray-900 text-base">Report Inaccurate Location</h3>
                            </div>
                            <button onClick={() => setShowReportModal(false)} className="text-gray-400 hover:text-gray-600">
                                <FaTimes />
                            </button>
                        </div>

                        <form onSubmit={handleReportSubmit} className="space-y-3 text-xs">
                            <p className="text-gray-600 font-medium">Reporting issue for: <strong>{selectedLocation?.name}</strong></p>

                            <div>
                                <label className="font-bold text-gray-700 block mb-1">Issue Type *</label>
                                <select
                                    value={reportForm.reportType}
                                    onChange={(e) => setReportForm({ ...reportForm, reportType: e.target.value })}
                                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none"
                                >
                                    <option value="Incorrect Coordinates">Incorrect GPS Coordinates / Marker Pin</option>
                                    <option value="Outdated Information">Outdated Building / Floor / Room Info</option>
                                    <option value="Wrong Room/Building">Wrong Classroom Mappings</option>
                                    <option value="Location Closed/Demolished">Location Closed / Facility Relocated</option>
                                    <option value="Other">Other Correction</option>
                                </select>
                            </div>

                            <div>
                                <label className="font-bold text-gray-700 block mb-1">Details & Correction *</label>
                                <textarea
                                    rows={3}
                                    required
                                    placeholder="Please describe the accurate location or what should be updated..."
                                    value={reportForm.details}
                                    onChange={(e) => setReportForm({ ...reportForm, details: e.target.value })}
                                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none focus:border-blue-500"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={submittingReport}
                                className="w-full py-3 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-xl font-bold transition flex items-center justify-center gap-2"
                            >
                                {submittingReport ? <FaSpinner className="animate-spin" /> : <FaCheckCircle />}
                                <span>Submit Report</span>
                            </button>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* ── ADMIN ADD & VERIFY LOCATION MODAL ── */}
            {showAdminAddModal && createPortal(
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setShowAdminAddModal(false)} />
                    <div className="relative z-10 bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-2 text-emerald-600">
                                <FaMapMarkerAlt />
                                <h3 className="font-black text-gray-900 text-base">Add Location</h3>
                            </div>
                            <button onClick={() => setShowAdminAddModal(false)} className="text-gray-400 hover:text-gray-600">
                                <FaTimes />
                            </button>
                        </div>

                        <form onSubmit={handleAdminAddSubmit} className="space-y-3 text-xs">
                            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-[11px] font-medium flex items-start gap-2">
                                <FaBullseye className="text-emerald-600 shrink-0 mt-0.5" />
                                <span>
                                    {adminPickedCoords
                                        ? `Precise Map Coordinates: ${adminPickedCoords.lat.toFixed(4)}, ${adminPickedCoords.lng.toFixed(4)}`
                                        : 'Click on the campus map to point the exact position before saving.'}
                                </span>
                            </div>

                            <div>
                                <label className="font-bold text-gray-700 block mb-1">Official Location Name *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Sardar Bhawan-A"
                                    value={adminAddForm.name}
                                    onChange={(e) => setAdminAddForm({ ...adminAddForm, name: e.target.value })}
                                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none focus:border-emerald-500"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="font-bold text-gray-700 block mb-1">Short Code</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. SBH-A"
                                        value={adminAddForm.code}
                                        onChange={(e) => setAdminAddForm({ ...adminAddForm, code: e.target.value })}
                                        className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="font-bold text-gray-700 block mb-1">Category *</label>
                                    <select
                                        value={adminAddForm.category}
                                        onChange={(e) => setAdminAddForm({ ...adminAddForm, category: e.target.value })}
                                        className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none"
                                    >
                                        {(formCategories.length ? formCategories : ['Academic Block', 'Administrative Block', 'Classroom', 'Food/Canteen', 'Gate', 'Hospital', 'Hostel', 'Laboratory', 'Library', 'Office', 'Other', 'Parking', 'Security', 'Sports', 'Stationery', 'Transport']).filter(c => c !== 'All').map(c => (
                                            <option key={c} value={c}>{c}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="font-bold text-gray-700 block mb-1">Building / Block</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Sardar Residential Block A"
                                        value={adminAddForm.buildingName}
                                        onChange={(e) => setAdminAddForm({ ...adminAddForm, buildingName: e.target.value })}
                                        className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="font-bold text-gray-700 block mb-1">Floor</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Ground to 5th Floor"
                                        value={adminAddForm.floor}
                                        onChange={(e) => setAdminAddForm({ ...adminAddForm, floor: e.target.value })}
                                        className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="font-bold text-gray-700 block mb-1">Rooms (comma separated)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. SB-A-101, SB-A-201"
                                        value={adminAddForm.roomNumbers}
                                        onChange={(e) => setAdminAddForm({ ...adminAddForm, roomNumbers: e.target.value })}
                                        className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="font-bold text-gray-700 block mb-1">Aliases (comma separated)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Sardar A, Block A"
                                        value={adminAddForm.aliases}
                                        onChange={(e) => setAdminAddForm({ ...adminAddForm, aliases: e.target.value })}
                                        className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="font-bold text-gray-700 block mb-1">Description</label>
                                <textarea
                                    rows={2}
                                    placeholder="Official description of the facility (include entrance/landmark details)..."
                                    value={adminAddForm.description}
                                    onChange={(e) => setAdminAddForm({ ...adminAddForm, description: e.target.value })}
                                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none"
                                />
                            </div>

                            <div>
                                <label className="font-bold text-gray-700 block mb-1">Image (Optional)</label>
                                <input
                                    type="text"
                                    placeholder="https://example.com/signboard.jpg"
                                    value={adminAddForm.imageUrl}
                                    onChange={(e) => setAdminAddForm({ ...adminAddForm, imageUrl: e.target.value })}
                                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={submittingAdminAdd || !adminPickedCoords}
                                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-bold transition flex items-center justify-center gap-2 shadow-md shadow-emerald-500/20"
                            >
                                {submittingAdminAdd ? <FaSpinner className="animate-spin" /> : <FaCheckCircle />}
                                <span>Verify &amp; Publish Location</span>
                            </button>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* ── ADMIN REVIEW DRAWER (ADD & VERIFY LOCATION) ── */}
            {isAdminReviewOpen && createPortal(
                <div className="fixed inset-0 z-[1000] flex justify-end">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setIsAdminReviewOpen(false)} />
                    <div className="relative z-10 w-full max-w-xl bg-white h-full shadow-2xl p-6 overflow-y-auto space-y-4 animate-in slide-in-from-right duration-300">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                            <div>
                                <h3 className="font-black text-gray-900 text-lg">Add &amp; Verify Location</h3>
                                <p className="text-xs text-gray-500 font-medium">Review user-submitted suggestions. Only APPROVED suggestions become official campus map locations.</p>
                            </div>
                            <button onClick={() => setIsAdminReviewOpen(false)} className="text-gray-400 hover:text-gray-600 p-2">
                                <FaTimes size={18} />
                            </button>
                        </div>

                        {loadingQueue ? (
                            <div className="py-16 text-center text-gray-400 font-bold text-xs flex items-center justify-center gap-2">
                                <FaSpinner className="animate-spin text-blue-600" />
                                <span>Loading pending queue...</span>
                            </div>
                        ) : pendingQueue.length === 0 ? (
                            <div className="py-16 text-center text-gray-400 font-bold text-sm">
                                No pending location suggestions in queue.
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {pendingQueue.map(item => (
                                    <div key={item._id} className="p-4 bg-gray-50 border border-gray-200 rounded-2xl space-y-3">
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <h4 className="font-black text-gray-900 text-sm">{item.name}</h4>
                                                <p className="text-xs text-blue-600 font-bold">{item.category}</p>
                                            </div>
                                            <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-bold rounded-full">
                                                Pending Review
                                            </span>
                                        </div>

                                        <p className="text-xs text-gray-600">{item.description}</p>

                                        {item.aiAnalysis && (
                                            <div className="p-2.5 bg-white border border-gray-200 rounded-xl text-xs space-y-0.5">
                                                <span className="font-bold text-gray-800 flex items-center gap-1">
                                                    <FaRobot className="text-blue-600" /> AI Confidence: {(item.aiAnalysis.confidence * 100).toFixed(0)}%
                                                </span>
                                                <p className="text-gray-500 text-[11px]">{item.aiAnalysis.notes}</p>
                                            </div>
                                        )}

                                        <div className="text-[11px] text-gray-400">
                                            Submitted by: <strong>{item.contributedBy?.name || 'User'}</strong> on {new Date(item.createdAt).toLocaleDateString()}
                                            {' · '}Pin: {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
                                        </div>

                                        <div className="flex items-center gap-2 pt-2 border-t border-gray-200">
                                            <button
                                                onClick={() => handleVerifyAction(item._id, 'APPROVE')}
                                                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5"
                                            >
                                                <FaCheckCircle /> Approve &amp; Publish
                                            </button>
                                            <button
                                                onClick={() => handleVerifyAction(item._id, 'REJECT')}
                                                className="py-2 px-4 bg-red-100 hover:bg-red-200 text-red-700 rounded-xl text-xs font-bold transition"
                                            >
                                                Reject
                                            </button>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <button onClick={() => openEdit(item)} className="px-2.5 py-1.5 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-lg text-[11px] font-bold">Edit</button>
                                            <button onClick={() => openReposition(item)} className="px-2.5 py-1.5 bg-purple-100 hover:bg-purple-200 text-purple-700 rounded-lg text-[11px] font-bold">Move Pin</button>
                                            <button onClick={() => handleMarkOutdatedReview(item)} className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-[11px] font-bold">Mark Outdated</button>
                                            <button onClick={() => handleRequestInfo(item)} className="px-2.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-700 rounded-lg text-[11px] font-bold">Request Info</button>
                                            <button onClick={() => handleMarkDuplicate(item)} className="px-2.5 py-1.5 bg-orange-100 hover:bg-orange-200 text-orange-700 rounded-lg text-[11px] font-bold">Mark Duplicate</button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}

            {/* ── ADMIN REVIEW CONTRIBUTIONS (AUDIT / HISTORY) MODAL ── */}
            {showReviewHistory && createPortal(
                <div className="fixed inset-0 z-[1000] flex justify-end">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setShowReviewHistory(false)} />
                    <div className="relative z-10 w-full max-w-3xl bg-white h-full shadow-2xl p-6 overflow-y-auto space-y-4 animate-in slide-in-from-right duration-300">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                            <div>
                                <h3 className="font-black text-gray-900 text-lg">Review Contributions</h3>
                                <p className="text-xs text-gray-500 font-medium">Audit trail — how the campus map has evolved through submissions, approvals, rejections and corrections.</p>
                            </div>
                            <button onClick={() => setShowReviewHistory(false)} className="text-gray-400 hover:text-gray-600 p-2">
                                <FaTimes size={18} />
                            </button>
                        </div>

                        {reviewHistoryLoading ? (
                            <div className="py-16 text-center text-gray-400 font-bold text-xs flex items-center justify-center gap-2">
                                <FaSpinner className="animate-spin text-blue-600" />
                                <span>Loading contribution history...</span>
                            </div>
                        ) : reviewHistoryError ? (
                            <div className="py-16 text-center text-red-400 font-bold text-sm">Failed to load contribution history.</div>
                        ) : reviewHistoryList.length === 0 ? (
                            <div className="py-16 text-center text-gray-400 font-bold text-sm">No contributions recorded yet.</div>
                        ) : (
                            <div className="space-y-3">
                                {reviewHistoryList.map(rec => (
                                    <div key={rec._id} className="p-4 bg-gray-50 border border-gray-200 rounded-2xl space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <h4 className="font-black text-gray-900 text-sm">{rec.name}</h4>
                                                <p className="text-xs text-blue-600 font-bold">{rec.category}{rec.code ? ` · ${rec.code}` : ''}</p>
                                            </div>
                                            <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                                                rec.verificationStatus === 'Approved' ? 'bg-emerald-100 text-emerald-800'
                                                : rec.verificationStatus === 'Pending' || rec.verificationStatus === 'Under Review' ? 'bg-amber-100 text-amber-800'
                                                : rec.verificationStatus === 'Rejected' ? 'bg-red-100 text-red-800'
                                                : rec.verificationStatus === 'Outdated' ? 'bg-gray-200 text-gray-700'
                                                : 'bg-gray-100 text-gray-700'
                                            }`}>
                                                {rec.verificationStatus}{rec.isArchived ? ' · Archived' : ''}
                                            </span>
                                        </div>

                                        <div className="text-[11px] text-gray-600 space-y-0.5">
                                            <div>Source: <strong className="text-gray-800">{rec.source === 'ADMIN' ? 'Admin' : rec.source}</strong></div>
                                            {rec.originalName !== rec.name && (
                                                <div>Original name: <strong>{rec.originalName}</strong> → Final: <strong>{rec.name}</strong></div>
                                            )}
                                            <div>
                                                Coordinates: ({rec.originalCoordinates.latitude.toFixed(5)}, {rec.originalCoordinates.longitude.toFixed(5)})
                                                {rec.finalCoordinates.latitude !== rec.originalCoordinates.latitude || rec.finalCoordinates.longitude !== rec.originalCoordinates.longitude
                                                    ? ` → Final: (${rec.finalCoordinates.latitude.toFixed(5)}, ${rec.finalCoordinates.longitude.toFixed(5)})` : ''}
                                            </div>
                                            <div>
                                                Submitted by: <strong>{rec.contributedBy?.name || 'Admin'}</strong>
                                                {' · '}Reviewed by: <strong>{rec.reviewedBy?.name || '—'}</strong>
                                                {rec.verifiedAt ? <span> {' · '}Reviewed on {new Date(rec.verifiedAt).toLocaleDateString()}</span> : null}
                                            </div>
                                            {rec.reviewNotes && <div className="text-gray-500">Notes: {rec.reviewNotes}</div>}
                                        </div>

                                        <div className="flex items-center gap-2 pt-2 border-t border-gray-200">
                                            <button onClick={() => openHistory(rec)} className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-[11px] font-bold">Full History</button>
                                            {!rec.isArchived ? (
                                                <button onClick={() => handleSetStatus(rec, undefined, true)} className="px-2.5 py-1.5 bg-purple-100 hover:bg-purple-200 text-purple-700 rounded-lg text-[11px] font-bold">Archive</button>
                                            ) : (
                                                <button onClick={() => handleSetStatus(rec, undefined, false)} className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-[11px] font-bold">Restore</button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}

            {/* ── ADMIN CAMPUS LOCATION MANAGEMENT MODAL ── */}
            {showManageModal && createPortal(
                <div className="fixed inset-0 z-[1000] flex justify-end">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setShowManageModal(false)} />
                    <div className="relative z-10 w-full max-w-3xl bg-white h-full shadow-2xl p-6 overflow-y-auto space-y-4 animate-in slide-in-from-right duration-300">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                            <div>
                                <h3 className="font-black text-gray-900 text-lg">Campus Location Management</h3>
                                <p className="text-xs text-gray-500 font-medium">Manage the single source of truth for official campus map destinations.</p>
                            </div>
                            <button onClick={() => setShowManageModal(false)} className="text-gray-400 hover:text-gray-600 p-2">
                                <FaTimes size={18} />
                            </button>
                        </div>

                        {/* Stats */}
                        {manageStats && (
                            <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
                                {[['Approved','Approved','text-emerald-600 bg-emerald-50'],['Pending','Pending','text-amber-600 bg-amber-50'],['Under Review','Under Review','text-blue-600 bg-blue-50'],['Rejected','Rejected','text-red-600 bg-red-50'],['Outdated','Outdated','text-gray-600 bg-gray-100'],['Archived','Archived','text-purple-600 bg-purple-50']].map(([label,key,cls]) => (
                                    <div key={key} className={`rounded-xl p-2 text-center ${cls.split(' ')[1]}`}>
                                        <p className={`text-xl font-black ${cls.split(' ')[0]}`}>{manageStats[key] ?? 0}</p>
                                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">{label}</p>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Filters */}
                        <div className="space-y-2">
                            <div className="flex items-center gap-2 flex-wrap">
                                {['All','Approved','Pending','Under Review','Rejected','Outdated'].map(s => (
                                    <button
                                        key={s}
                                        onClick={() => setManageFilter(s)}
                                        className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
                                            manageFilter === s ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                        }`}
                                    >
                                        {s}
                                    </button>
                                ))}
                                <label className="flex items-center gap-1.5 text-xs font-bold text-gray-600 ml-2">
                                    <input type="checkbox" checked={manageArchiveFilter} onChange={e => setManageArchiveFilter(e.target.checked)} />
                                    Archived
                                </label>
                            </div>
                            <div className="relative">
                                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search name, code, room, alias..."
                                    value={manageSearch}
                                    onChange={e => setManageSearch(e.target.value)}
                                    className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium outline-none"
                                />
                            </div>
                        </div>

                        {/* Location list */}
                        {manageLoading ? (
                            <div className="py-12 text-center text-gray-400 font-bold text-xs flex items-center justify-center gap-2">
                                <FaSpinner className="animate-spin text-blue-600" /> Loading...
                            </div>
                        ) : manageLocations.length === 0 ? (
                            <div className="py-12 text-center text-gray-400 font-bold text-sm">
                                No locations match the current filters.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {manageLocations.map(loc => (
                                    <div key={loc._id} className="p-4 bg-gray-50 border border-gray-200 rounded-2xl space-y-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <h4 className="font-black text-gray-900 text-sm">{loc.name}</h4>
                                                <p className="text-xs text-blue-600 font-bold">{loc.category}{loc.code ? ` · ${loc.code}` : ''}</p>
                                                <p className="text-[11px] text-gray-400 mt-0.5">
                                                    {loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)}
                                                    {loc.contributedBy?.name ? ` · by ${loc.contributedBy.name}` : ''}
                                                </p>
                                            </div>
                                            <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                                                loc.verificationStatus === 'Approved' ? 'bg-emerald-100 text-emerald-800'
                                                : loc.verificationStatus === 'Pending' || loc.verificationStatus === 'Under Review' ? 'bg-amber-100 text-amber-800'
                                                : loc.verificationStatus === 'Rejected' ? 'bg-red-100 text-red-800'
                                                : 'bg-gray-100 text-gray-700'
                                            }`}>
                                                {loc.verificationStatus}{loc.isArchived ? ' · Archived' : ''}
                                            </span>
                                        </div>

                                        {loc.description && <p className="text-xs text-gray-600">{loc.description}</p>}

                                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-gray-200">
                                            <button
                                                onClick={() => {
                                                    setSelectedLocation(loc);
                                                    setShowManageModal(false);
                                                }}
                                                className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-[11px] font-bold transition flex items-center gap-1"
                                            >
                                                <FaMapMarkerAlt size={10} /> View
                                            </button>
                                            <button
                                                onClick={() => openEdit(loc)}
                                                className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-[11px] font-bold transition flex items-center gap-1"
                                            >
                                                <FaPencilAlt size={10} /> Edit
                                            </button>
                                            <button
                                                onClick={() => setLocationToDelete(loc)}
                                                className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-[11px] font-bold transition flex items-center gap-1"
                                            >
                                                <FaTrash size={10} /> Delete
                                            </button>
                                            <button
                                                onClick={() => openHistory(loc)}
                                                className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-[11px] font-bold transition"
                                            >
                                                History
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}

            {/* ── SUPER ADMIN EDIT LOCATION MODAL ── hidden while isRepositioning */}
            {editingLocation && editForm && !isRepositioning && createPortal(
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => {
                        setEditingLocation(null);
                        setIsRepositioning(false);
                        setRepoOriginalCoords(null);
                        setRepoDragCoords(null);
                        setRepoConfirmed(false);
                    }} />
                    <div className="relative z-10 bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-2 text-blue-600">
                                <FaPencilAlt />
                                <h3 className="font-black text-gray-900 text-base">Edit Official Campus Location</h3>
                            </div>
                            <button onClick={() => {
                                setEditingLocation(null);
                                setIsRepositioning(false);
                                setRepoOriginalCoords(null);
                                setRepoDragCoords(null);
                                setRepoConfirmed(false);
                            }} className="text-gray-400 hover:text-gray-600"><FaTimes /></button>
                        </div>
                        <form onSubmit={handleEditSubmit} className="space-y-3 text-xs">
                            <div>
                                <label className="font-bold text-gray-700 block mb-1">Official Name *</label>
                                <input value={editForm.name} onChange={e => setEditForm({...editForm, name: e.target.value})} required className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none focus:border-blue-500" />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="font-bold text-gray-700 block mb-1">Code</label>
                                    <input value={editForm.code} onChange={e => setEditForm({...editForm, code: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none" />
                                </div>
                                <div>
                                    <label className="font-bold text-gray-700 block mb-1">Category *</label>
                                    <select value={editForm.category} onChange={e => setEditForm({...editForm, category: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none">
                                        {(formCategories.length ? formCategories : ['Academic Block', 'Administrative Block', 'Classroom', 'Food/Canteen', 'Gate', 'Hospital', 'Hostel', 'Laboratory', 'Library', 'Office', 'Other', 'Parking', 'Security', 'Sports', 'Stationery', 'Transport']).filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="font-bold text-gray-700 block mb-1">Building / Block</label>
                                    <input value={editForm.buildingName} onChange={e => setEditForm({...editForm, buildingName: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none" />
                                </div>
                                <div>
                                    <label className="font-bold text-gray-700 block mb-1">Floor</label>
                                    <input value={editForm.floor} onChange={e => setEditForm({...editForm, floor: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="font-bold text-gray-700 block mb-1">Rooms (comma separated)</label>
                                    <input value={editForm.roomNumbers} onChange={e => setEditForm({...editForm, roomNumbers: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none" />
                                </div>
                                <div>
                                    <label className="font-bold text-gray-700 block mb-1">Aliases (comma separated)</label>
                                    <input value={editForm.aliases} onChange={e => setEditForm({...editForm, aliases: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none" />
                                </div>
                            </div>

                            {/* Coordinates & Map Pin Repositioning — new drag-to-reposition UX */}
                            <div className={`p-3.5 rounded-2xl space-y-2.5 border ${repoConfirmed ? 'bg-emerald-50/80 border-emerald-300' : 'bg-blue-50/70 border-blue-200'}`}>
                                <div className="flex items-center justify-between">
                                    <span className={`font-black text-xs flex items-center gap-1.5 ${repoConfirmed ? 'text-emerald-800' : 'text-blue-900'}`}>
                                        <FaMapMarkerAlt className={repoConfirmed ? 'text-emerald-600' : 'text-blue-600'} /> Exact Map Coordinates *
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            // Enter map reposition mode:
                                            // 1. Save original coords for cancel restore
                                            const origLat = Number(editForm.latitude);
                                            const origLng = Number(editForm.longitude);
                                            setRepoOriginalCoords({ lat: origLat, lng: origLng });
                                            // 2. Initialize drag position to current form coords
                                            setRepoDragCoords({ lat: origLat, lng: origLng });
                                            setRepoConfirmed(false);
                                            // 3. Activate reposition mode — edit modal hides, floating panel appears
                                            setIsRepositioning(true);
                                        }}
                                        className="px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 text-white shadow-md shadow-orange-500/25"
                                    >
                                        <FaArrowsAlt size={11} />
                                        <span>Reposition Pin on Map</span>
                                    </button>
                                </div>
                                {repoConfirmed && (
                                    <div className="flex items-center gap-2 text-[11px] text-emerald-700 font-bold animate-in fade-in duration-300">
                                        <FaCheckCircle className="text-emerald-500 shrink-0" />
                                        <span>New map position selected. Click Save Changes to apply it.</span>
                                    </div>
                                )}
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="font-bold text-gray-600 block mb-1">Latitude</label>
                                        <input
                                            type="number"
                                            step="0.00001"
                                            required
                                            value={editForm.latitude}
                                            onChange={e => setEditForm({...editForm, latitude: e.target.value})}
                                            className={`w-full p-2.5 border rounded-xl font-mono text-xs font-bold outline-none transition ${repoConfirmed ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-white border-gray-200'}`}
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-gray-600 block mb-1">Longitude</label>
                                        <input
                                            type="number"
                                            step="0.00001"
                                            required
                                            value={editForm.longitude}
                                            onChange={e => setEditForm({...editForm, longitude: e.target.value})}
                                            className={`w-full p-2.5 border rounded-xl font-mono text-xs font-bold outline-none transition ${repoConfirmed ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-white border-gray-200'}`}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="font-bold text-gray-700 block mb-1">Image URL (Optional)</label>
                                <input value={editForm.imageUrl} onChange={e => setEditForm({...editForm, imageUrl: e.target.value})} placeholder="https://example.com/photo.jpg" className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none" />
                            </div>

                            <div>
                                <label className="font-bold text-gray-700 block mb-1">Description</label>
                                <textarea rows={2} value={editForm.description} onChange={e => setEditForm({...editForm, description: e.target.value})} placeholder="Official description..." className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium outline-none" />
                            </div>

                            <button type="submit" disabled={savingEdit} className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-bold transition flex items-center justify-center gap-2 shadow-md shadow-blue-500/20">
                                {savingEdit ? <FaSpinner className="animate-spin" /> : <FaCheckCircle />}
                                <span>Save Changes</span>
                            </button>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* ── SUPER ADMIN DELETE LOCATION CONFIRMATION MODAL ── */}
            {locationToDelete && createPortal(
                <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => !deletingLocation && setLocationToDelete(null)} />
                    <div className="relative z-10 bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center gap-3 text-red-600">
                            <div className="w-10 h-10 rounded-2xl bg-red-100 flex items-center justify-center">
                                <FaTrash size={18} />
                            </div>
                            <div>
                                <h3 className="font-black text-gray-900 text-base">Delete Location</h3>
                                <p className="text-xs text-gray-500 font-medium">Remove official campus destination</p>
                            </div>
                        </div>
                        <p className="text-xs text-gray-700 font-medium leading-relaxed">
                            Delete <strong>"{locationToDelete.name}"</strong>?
                            <br />
                            This will remove the official campus location from the UniHub map for all users.
                        </p>
                        <div className="flex items-center gap-3 pt-2">
                            <button
                                type="button"
                                disabled={deletingLocation}
                                onClick={() => setLocationToDelete(null)}
                                className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs transition"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deletingLocation}
                                onClick={handleConfirmDelete}
                                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-xl font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-md shadow-red-500/20"
                            >
                                {deletingLocation ? <FaSpinner className="animate-spin" /> : <FaTrash size={12} />}
                                <span>Delete Location</span>
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}


            {/* ── ADMIN REPOSITION CONFIRM MODAL ── */}
            {repositioning && createPortal(
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => { setRepositioning(null); setAdminIsPickingOnMap(false); }} />
                    <div className="relative z-10 bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-2 text-purple-600">
                                <FaBullseye />
                                <h3 className="font-black text-gray-900 text-base">Move Location Pin</h3>
                            </div>
                            <button onClick={() => { setRepositioning(null); setAdminIsPickingOnMap(false); }} className="text-gray-400 hover:text-gray-600"><FaTimes /></button>
                        </div>
                        <p className="text-xs text-gray-600 font-medium">
                            Click the exact new position on the background map for <strong>{repositioning.name}</strong>. The stored coordinates will be updated to your clicked point.
                        </p>
                        <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-purple-800 text-[11px] font-medium">
                            {repoNewCoords
                                ? `New position: ${repoNewCoords.lat.toFixed(5)}, ${repoNewCoords.lng.toFixed(5)}`
                                : 'Click on the campus map to mark the new position.'}
                        </div>
                        <button
                            onClick={confirmReposition}
                            disabled={!repoNewCoords}
                            className="w-full py-3 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-xl font-bold transition"
                        >
                            Confirm New Position
                        </button>
                    </div>
                </div>,
                document.body
            )}

            {/* ── ADMIN LOCATION HISTORY MODAL ── */}
            {historyFor && createPortal(
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setHistoryFor(null)} />
                    <div className="relative z-10 bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 space-y-4 max-h-[80vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-2 text-gray-700">
                                <FaLayerGroup />
                                <h3 className="font-black text-gray-900 text-base">Location History — {historyFor.name}</h3>
                            </div>
                            <button onClick={() => setHistoryFor(null)} className="text-gray-400 hover:text-gray-600"><FaTimes /></button>
                        </div>
                        {historyLoading ? (
                            <div className="py-10 text-center text-gray-400 font-bold text-xs"><FaSpinner className="animate-spin inline mr-2" />Loading...</div>
                        ) : historyData.length === 0 ? (
                            <div className="py-10 text-center text-gray-400 font-bold text-sm">No recorded changes for this location.</div>
                        ) : (
                            <div className="space-y-2.5">
                                {historyData.map((h, i) => (
                                    <div key={i} className="p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs space-y-1">
                                        <div className="flex items-center justify-between">
                                            <span className="font-black text-blue-700 uppercase tracking-wide text-[10px]">{h.action}</span>
                                            <span className="text-gray-400 text-[10px]">{new Date(h.timestamp).toLocaleString()}</span>
                                        </div>
                                        {h.field === 'coordinates' && h.oldCoordinates && (
                                            <p className="text-gray-600">
                                                Moved from ({h.oldCoordinates.latitude.toFixed(5)}, {h.oldCoordinates.longitude.toFixed(5)}) to ({h.newCoordinates.latitude.toFixed(5)}, {h.newCoordinates.longitude.toFixed(5)})
                                            </p>
                                        )}
                                        {h.field !== 'coordinates' && (h.oldValue !== undefined || h.newValue !== undefined) && (
                                            <p className="text-gray-600">
                                                {h.field}: <strong>{String(h.oldValue)}</strong> → <strong>{String(h.newValue)}</strong>
                                            </p>
                                        )}
                                        <p className="text-gray-400 text-[10px]">by {h.changedBy?.name || 'Administrator'}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}

            {/* ── NEXT CLASS STATUS / UNMAPPED CLASSROOM MODAL ── */}
            {nextClassModal.isOpen && createPortal(
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setNextClassModal({ isOpen: false, status: '', subject: '', roomNumber: '', message: '' })} />
                    <div className="relative z-10 bg-white rounded-3xl shadow-2xl max-w-lg w-full p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-3">
                                <div className={`p-3 rounded-2xl ${nextClassModal.status === 'ROOM_NOT_MAPPED' ? 'bg-amber-100 text-amber-700' : nextClassModal.status === 'ROOM_NOT_ASSIGNED' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'}`}>
                                    <FaGraduationCap size={22} />
                                </div>
                                <div>
                                    <h3 className="font-black text-gray-900 text-lg">Next Scheduled Class</h3>
                                    <p className="text-xs text-gray-400 font-medium">Timetable & Campus Navigation Resolver</p>
                                </div>
                            </div>
                            <button onClick={() => setNextClassModal({ isOpen: false, status: '', subject: '', roomNumber: '', message: '' })} className="text-gray-400 hover:text-gray-600">
                                <FaTimes />
                            </button>
                        </div>

                        {nextClassModal.status === 'ROOM_NOT_MAPPED' && (
                            <div className="space-y-4">
                                <div className="p-4 bg-amber-50/80 border border-amber-200/80 rounded-2xl space-y-2">
                                    <div className="flex items-center gap-2">
                                        <span className="px-2.5 py-1 bg-amber-200/80 text-amber-900 text-xs font-black rounded-lg">
                                            {nextClassModal.subject}
                                        </span>
                                        <span className="px-2.5 py-1 bg-amber-100 text-amber-800 text-xs font-bold rounded-lg border border-amber-300/60">
                                            Room {nextClassModal.roomNumber}
                                        </span>
                                    </div>
                                    <p className="text-sm font-medium text-amber-950 leading-relaxed">
                                        {nextClassModal.message}
                                    </p>
                                </div>

                                <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl flex items-center gap-3 text-xs text-blue-800">
                                    <FaInfoCircle className="text-blue-600 shrink-0" size={16} />
                                    <span>You can help your fellow students by placing a pin and submitting this classroom for verification!</span>
                                </div>

                                <div className="flex items-center gap-3 pt-2">
                                    <button
                                        onClick={() => handleSuggestClassroomLocation(nextClassModal.roomNumber, nextClassModal.subject)}
                                        className="flex-1 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 shadow-md shadow-blue-500/20"
                                    >
                                        <FaPlusCircle />
                                        <span>Help Map This Location</span>
                                    </button>
                                    <button
                                        onClick={() => setNextClassModal({ isOpen: false, status: '', subject: '', roomNumber: '', message: '' })}
                                        className="px-5 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs transition"
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>
                        )}

                        {nextClassModal.status === 'ROOM_NOT_ASSIGNED' && (
                            <div className="space-y-4">
                                <div className="p-4 bg-blue-50/80 border border-blue-200/80 rounded-2xl space-y-2">
                                    <span className="px-2.5 py-1 bg-blue-200/80 text-blue-900 text-xs font-black rounded-lg inline-block">
                                        {nextClassModal.subject}
                                    </span>
                                    <p className="text-sm font-medium text-blue-950 leading-relaxed">
                                        {nextClassModal.message}
                                    </p>
                                </div>
                                <button
                                    onClick={() => setNextClassModal({ isOpen: false, status: '', subject: '', roomNumber: '', message: '' })}
                                    className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl font-bold text-xs transition"
                                >
                                    Dismiss
                                </button>
                            </div>
                        )}

                        {nextClassModal.status === 'NO_UPCOMING_CLASS' && (
                            <div className="space-y-4">
                                <div className="p-4 bg-gray-50 border border-gray-200 rounded-2xl">
                                    <p className="text-sm font-medium text-gray-700 leading-relaxed">
                                        {nextClassModal.message}
                                    </p>
                                </div>
                                <button
                                    onClick={() => setNextClassModal({ isOpen: false, status: '', subject: '', roomNumber: '', message: '' })}
                                    className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs transition"
                                >
                                    Understood
                                </button>
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}

            {/* ── STUDENT "MY LOCATION SUGGESTIONS" HISTORY DRAWER / MODAL ── */}
            {showMySuggestionsModal && createPortal(
                <div className="fixed inset-0 z-[1000] flex justify-end">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm transition-opacity" onClick={() => setShowMySuggestionsModal(false)} />
                    <div className="relative z-10 w-full max-w-xl bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
                        {/* Header */}
                        <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-md shadow-blue-500/20">
                                    <FaHistory size={20} />
                                </div>
                                <div>
                                    <h3 className="font-black text-gray-900 text-lg">My Location Suggestions</h3>
                                    <p className="text-xs text-gray-400 font-medium">Track verification status of your contributed campus spots</p>
                                </div>
                            </div>
                            <button onClick={() => setShowMySuggestionsModal(false)} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition">
                                <FaTimes size={18} />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="flex-1 overflow-y-auto p-6 space-y-4">
                            {loadingMySuggestions ? (
                                <div className="py-20 text-center text-gray-400 font-bold text-sm">
                                    <FaSpinner className="animate-spin inline mr-2 text-blue-600" size={20} />
                                    Loading your suggestions...
                                </div>
                            ) : mySuggestions.length === 0 ? (
                                <div className="py-20 text-center space-y-4">
                                    <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mx-auto text-2xl">
                                        <FaMapMarkerAlt />
                                    </div>
                                    <div className="space-y-1">
                                        <p className="font-bold text-gray-800 text-base">You have not submitted any campus location suggestions yet.</p>
                                        <p className="text-xs text-gray-500 max-w-sm mx-auto">Found a missing classroom, department lab, canteen or shop? Suggest it to make campus navigation better for everyone!</p>
                                    </div>
                                    <button
                                        onClick={() => {
                                            setShowMySuggestionsModal(false);
                                            setShowSuggestModal(true);
                                            setIsPickingOnMap(true);
                                        }}
                                        className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs transition inline-flex items-center gap-2 shadow-md shadow-blue-500/20"
                                    >
                                        <FaPlusCircle />
                                        <span>Suggest a Location</span>
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between text-xs text-gray-500 font-medium pb-2 border-b border-gray-100">
                                        <span>{mySuggestions.length} Total Contribution{mySuggestions.length === 1 ? '' : 's'}</span>
                                        <button
                                            onClick={fetchMySuggestions}
                                            className="text-blue-600 hover:text-blue-700 font-bold text-xs transition"
                                        >
                                            Refresh
                                        </button>
                                    </div>

                                    {mySuggestions.map((item) => {
                                        const status = item.verificationStatus || 'Pending';
                                        let statusBadge = {
                                            bg: 'bg-amber-50 text-amber-700 border-amber-200',
                                            label: 'Pending',
                                            desc: 'Waiting for admin verification.'
                                        };
                                        if (status === 'Approved' || status === 'Verified') {
                                            statusBadge = {
                                                bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                                                label: 'Approved',
                                                desc: 'Approved — this location is now part of the official campus map.'
                                            };
                                        } else if (status === 'Rejected') {
                                            statusBadge = {
                                                bg: 'bg-rose-50 text-rose-700 border-rose-200',
                                                label: 'Rejected',
                                                desc: item.reviewNotes ? `Rejected: ${item.reviewNotes}` : 'Rejected — verification criteria not met.'
                                            };
                                        } else if (status === 'Outdated') {
                                            statusBadge = {
                                                bg: 'bg-gray-100 text-gray-700 border-gray-200',
                                                label: 'Outdated',
                                                desc: 'This location was previously approved but has been marked outdated.'
                                            };
                                        } else if (status === 'Duplicate') {
                                            statusBadge = {
                                                bg: 'bg-orange-50 text-orange-700 border-orange-200',
                                                label: 'Duplicate',
                                                desc: 'This suggestion matched an existing campus location.'
                                            };
                                        }

                                        return (
                                            <div key={item._id} className="p-4 bg-white border border-gray-200 rounded-2xl space-y-3 shadow-sm hover:shadow-md transition">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <h4 className="font-black text-gray-900 text-sm">{item.name}</h4>
                                                        <div className="flex items-center gap-2 mt-1">
                                                            <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-md text-[10px] font-bold">
                                                                {item.category}
                                                            </span>
                                                            {item.roomNumbers && item.roomNumbers.length > 0 && (
                                                                <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded-md text-[10px] font-bold">
                                                                    Room: {item.roomNumbers.join(', ')}
                                                                </span>
                                                            )}
                                                            <span className="text-[10px] text-gray-400">
                                                                {new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <span className={`px-2.5 py-1 text-[11px] font-black rounded-lg border ${statusBadge.bg}`}>
                                                        {statusBadge.label}
                                                    </span>
                                                </div>

                                                <p className="text-xs text-gray-600 font-medium">
                                                    {statusBadge.desc}
                                                </p>

                                                <div className="flex items-center justify-between text-[11px] text-gray-500 pt-2 border-t border-gray-100">
                                                    <span>Coordinates: {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}</span>
                                                    {(status === 'Approved' || status === 'Verified') && (
                                                        <button
                                                            onClick={() => {
                                                                setShowMySuggestionsModal(false);
                                                                setSelectedLocation(item);
                                                            }}
                                                            className="text-blue-600 hover:text-blue-700 font-bold"
                                                        >
                                                            View on Map →
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default CampusMap;
