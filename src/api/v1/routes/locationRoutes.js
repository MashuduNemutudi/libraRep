const express = require("express");
const authenticate = require("../middlewares/authenticate");
const locationController = require("../controllers/locationController");

const router = express.Router();

router.post(
  "/addLocation",
  authenticate("admin"),
  locationController.createLocation
);

router.get(
  "/displayLocations",
  authenticate("admin", "assistant"),
  locationController.getAllLocations
);

router.get(
  "/getLocation/:location_id",
  authenticate("admin", "assistant"),
  locationController.getLocationById
);

module.exports = router;
