/**
 * Parul University Campus Boundary Validation Engine
 * 
 * Boundary: Parul University — Vadodara Main Campus (Limda, Waghodia, Vadodara)
 * Validates that all official locations and user suggestions lie strictly within
 * the institution's geographic boundaries.
 */

const PARUL_CAMPUS_BOUNDARY = {
    campusName: 'Parul University - Vadodara Main Campus',
    center: {
        latitude: 22.2887,
        longitude: 73.3634
    },
    // Bounding Box with ~2.5km campus buffer
    bounds: {
        minLat: 22.2700,
        maxLat: 22.3100,
        minLng: 73.3450,
        maxLng: 73.3850
    },
    maxDistanceKm: 3.5
};

/**
 * Calculates haversine distance in kilometers between two lat/lng coordinates
 */
const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

/**
 * Validates if the given coordinates fall within Parul University Campus
 * @param {number} latitude 
 * @param {number} longitude 
 * @returns {{ isInside: boolean, distanceKm: number, reason?: string }}
 */
const validateCampusCoordinates = (latitude, longitude) => {
    const lat = Number(latitude);
    const lng = Number(longitude);

    if (isNaN(lat) || isNaN(lng)) {
        return {
            isInside: false,
            distanceKm: 0,
            reason: 'Invalid coordinates provided.'
        };
    }

    const { bounds, center, maxDistanceKm } = PARUL_CAMPUS_BOUNDARY;

    const inBox = (
        lat >= bounds.minLat &&
        lat <= bounds.maxLat &&
        lng >= bounds.minLng &&
        lng <= bounds.maxLng
    );

    const dist = calculateDistanceKm(center.latitude, center.longitude, lat, lng);

    if (!inBox || dist > maxDistanceKm) {
        return {
            isInside: false,
            distanceKm: Number(dist.toFixed(2)),
            reason: `Coordinates (${lat.toFixed(4)}, ${lng.toFixed(4)}) lie ${dist.toFixed(1)} km from campus center, which is outside the Parul University campus boundary.`
        };
    }

    return {
        isInside: true,
        distanceKm: Number(dist.toFixed(2)),
        campusName: PARUL_CAMPUS_BOUNDARY.campusName
    };
};

module.exports = {
    PARUL_CAMPUS_BOUNDARY,
    validateCampusCoordinates,
    calculateDistanceKm
};
