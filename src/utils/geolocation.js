/**
 * Calculate the distance between two GPS coordinates using the Haversine formula
 * @param {number} lat1 - Latitude of first point
 * @param {number} lon1 - Longitude of first point
 * @param {number} lat2 - Latitude of second point
 * @param {number} lon2 - Longitude of second point
 * @returns {number} Distance in meters
 */
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
        Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
        Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    const distance = R * c; 
    return distance;
}

/**
 * Validate if the provided coordinates are within the allowed radius
 * @param {number} userLat - User's latitude
 * @param {number} userLon - User's longitude
 * @param {number} allowedLat - Allowed location latitude
 * @param {number} allowedLon - Allowed location longitude
 * @param {number} maxRadiusMeters - Maximum allowed radius in meters (default: 150)
 * @returns {object} { isValid: boolean, distance: number }
 */
function validateLocation(userLat, userLon, allowedLat, allowedLon, maxRadiusMeters = 150) {
    if (!userLat || !userLon || !allowedLat || !allowedLon) {
        return {
            isValid: false,
            distance: null,
            error: 'Missing coordinates',
        };
    }

    // Validate coordinate ranges
    if (userLat < -90 || userLat > 90 || allowedLat < -90 || allowedLat > 90) {
        return {
            isValid: false,
            distance: null,
            error: 'Invalid latitude (must be between -90 and 90)',
        };
    }

    if (userLon < -180 || userLon > 180 || allowedLon < -180 || allowedLon > 180) {
        return {
            isValid: false,
            distance: null,
            error: 'Invalid longitude (must be between -180 and 180)',
        };
    }

    const distance = calculateDistance(userLat, userLon, allowedLat, allowedLon);

    return {
        isValid: distance <= maxRadiusMeters,
        distance: Math.round(distance),
        error: distance > maxRadiusMeters
            ? `You are ${Math.round(distance)} meters away from the required location. You must be within ${maxRadiusMeters} meters.`
            : null,
    };
}


const LIBRARY_COORDINATES = {
    latitude: -25.8774444, 
    longitude: 29.2365, 
    maxRadiusMeters: 150, 
};


const POLOKWANE_COORDINATES = {
    latitude: -23.9130,
    longitude: 29.4497,
    maxRadiusMeters: 150,
};

module.exports = {
    calculateDistance,
    validateLocation,
    LIBRARY_COORDINATES,
    POLOKWANE_COORDINATES, 
};