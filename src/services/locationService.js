const prisma = require("../config/prisma");

const createLocation = async (name, adminId) => {
  try {
    const existing = await prisma.location.findFirst({
      where: {
        name: { equals: name, mode: "insensitive" },
        admin_id: adminId,
      },
    });

    if (existing) {
      throw new Error("Location with this name already exists");
    }

    const newLocation = await prisma.location.create({
      data: { name, admin_id: adminId },
    });

    return newLocation;
  } catch (error) {
    console.error("Error in createLocation:", error.message);
    throw new Error("Failed to create location. Please try again later.");
  }
};

const getAllLocations = async (adminId) => {
  try {
    return await prisma.location.findMany({
      where: { admin_id: adminId },
      orderBy: { name: "asc" },
    });
  } catch (error) {
    console.error("Error fetching locations:", error.message);
    throw new Error("Failed to fetch locations.");
  }
};

const getLocationById = async (location_id, adminId) => {
  return await prisma.location.findFirst({
    where: {
      location_id,
      admin_id: adminId,
    },
    include: {
      admin: {
        select: {
          admin_id: true,
          name: true,
          campus: true,
        },
      },
      studentAssistances: {
        select: {
          stud_Assistance_id: true,
          name: true,
          email: true,
          status: true,
        },
      },
    },
  });
};

module.exports = {
  createLocation,
  getAllLocations,
  getLocationById,
};
