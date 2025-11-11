const prisma = require("../config/prisma");

const createLocation = async (name) => {
  const nameLower = name.toLowerCase();

  // Check if location with same name already exists
  const existing = await prisma.location.findFirst({
    where: {
      name: {
        equals: name,
        mode: "insensitive",
      },
    },
  });

  if (existing.toLowerCase) {
    throw new Error("Location with this name already exists");
  }

  // Normalize name to proper case
  const normalizedName = nameLower.includes("icenter")
    ? "iCenter"
    : "Circular2";

  return await prisma.location.create({
    data: { name: normalizedName },
  });
};

const getAllLocations = async () => {
  return await prisma.location.findMany({
    orderBy: {
      name: "asc",
    },
  });
};

const getLocationById = async (location_id) => {
  return await prisma.location.findUnique({
    where: { location_id },
    include: {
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
