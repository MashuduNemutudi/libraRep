const axios = require("axios");

async function getPublicHolidays() {
  try {
    const response = await axios.get(
      "https://api.api-ninjas.com/v1/publicholidays",
      {
        params: {
          country: "ZA", // South Africa
          // year: 2025, // ❌ REMOVE this if you're on the free plan
        },
        headers: {
          "X-Api-Key": process.env.NINJAS_API_KEY,
        },
      }
    );

    const holidays = response.data || [];

    // Return only the dates in 'YYYY-MM-DD' format
    return holidays.map((holiday) => holiday.date);
  } catch (error) {
    console.error(
      "❌ Failed to fetch public holidays from API Ninjas:",
      error.message
    );
    // Fallback to known 2025 South African public holidays
    return [
      "2025-01-01", // New Year's Day
      "2025-03-21", // Human Rights Day
      "2025-04-18", // Good Friday
      "2025-04-21", // Family Day
      "2025-04-27", // Freedom Day
      "2025-05-01", // Workers' Day
      "2025-06-16", // Youth Day
      "2025-08-09", // National Women's Day
      "2025-09-24", // Heritage Day
      "2025-12-16", // Day of Reconciliation
      "2025-12-25", // Christmas Day
      "2025-12-26", // Day of Goodwill
    ];
  }
}

module.exports = { getPublicHolidays };
