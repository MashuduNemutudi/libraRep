const locationService = require("../../../services/locationService");

exports.createLocation = async (req, res) => {
  try {
    const { name } = req.body;
    const adminId = req.user.id;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Location name is required",
      });
    }

    const location = await locationService.createLocation(name, adminId);
    res.status(201).json({
      success: true,
      message: "Location added successfully",
      data: location,
    });
  } catch (error) {
    console.error("Error creating location:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error creating location",
    });
  }
};

exports.getAllLocations = async (req, res) => {
  try {
    const adminId = req.user.id;
    const locations = await locationService.getAllLocations(adminId);
    res.json({
      success: true,
      data: locations,
      count: locations.length,
    });
  } catch (error) {
    console.error("Error fetching locations:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching locations",
    });
  }
};

exports.getLocationById = async (req, res) => {
  try {
    const { location_id } = req.params;
    const adminId = req.user.id;

    const location = await locationService.getLocationById(
      parseInt(location_id),
      adminId
    );

    if (!location) {
      return res.status(403).json({
        success: false,
        message: "Location does not exist",
      });
    }

    res.json({ success: true, data: location });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
