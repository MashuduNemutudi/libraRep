const prisma = require("../config/prisma");

// Helper function to update schedules for a closure
const updateSchedulesForClosure = async (loc_id, closureDate) => {
  const closureEnd = new Date(closureDate);
  closureEnd.setHours(23, 59, 59, 999);

  const affectedSchedules = await prisma.schedule.findMany({
    where: {
      loc_id: loc_id,
      month_start: { lte: closureEnd },
      month_end: { gte: closureDate },
    },
    include: { shifts: true },
  });

  for (const schedule of affectedSchedules) {
    await prisma.shift.updateMany({
      where: {
        sched_id: schedule.schedule_id,
        shift_date: { gte: closureDate, lte: closureEnd },
      },
      data: {
        is_library_closure: true,
        shift_Status: "DEACTIVATED",
      },
    });
  }

  return affectedSchedules.length;
};

// Instead of sending notifications, return students for controller to handle
const notifyStudentsInLocations = async (locationIds, closureDate, reason) => {
  const students = await prisma.studentAssistant.findMany({
    where: {
      location_id: { in: locationIds },
      status: "ACTIVE",
    },
    include: {
      user: { select: { user_id: true } },
    },
  });

  return students; // Controller will handle notifications
};

const createDisruption = async (data) => {
  const {
    reason,
    closure_date,
    loc_id,
    closure_type,
    reviewed_by,
    reported_by_student_id,
    locations,
  } = data;

  let locationIds = [];
  if (locations && Array.isArray(locations) && locations.length > 0) {
    locationIds = locations;
  } else if (Array.isArray(loc_id)) {
    locationIds = loc_id;
  } else if (loc_id) {
    locationIds = [loc_id];
  } else {
    throw new Error("At least one location must be specified");
  }

  const existingLocations = await prisma.location.findMany({
    where: { location_id: { in: locationIds } },
  });

  if (existingLocations.length !== locationIds.length) {
    throw new Error("One or more locations not found");
  }

  if (reported_by_student_id) {
    const student = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: reported_by_student_id },
      include: { location: true },
    });

    if (!student) {
      throw new Error("Student assistant not found");
    }
  }

  const closureDate = new Date(closure_date);
  closureDate.setHours(0, 0, 0, 0);

  const closures = [];
  let totalSchedulesUpdated = 0;

  for (const locationId of locationIds) {
    const closure = await prisma.libraryClosure.create({
      data: {
        reason,
        closure_date: closureDate,
        loc_id: locationId,
        closure_type: closure_type || "OTHER",
        reviewed_by: reviewed_by || null,
        reported_by_student_id: reported_by_student_id || null,
      },
      include: {
        location: true,
        administrator: { select: { admin_id: true, name: true } },
        reported_by_student: {
          select: {
            stud_Assistance_id: true,
            name: true,
            user: { select: { email: true } },
          },
        },
      },
    });

    closures.push(closure);

    const schedulesUpdated = await updateSchedulesForClosure(
      locationId,
      closureDate
    );
    totalSchedulesUpdated += schedulesUpdated;
  }

  console.log(
    `✅ Created ${
      closures.length
    } closure(s) and updated ${totalSchedulesUpdated} schedules for ${closureDate.toLocaleDateString()}`
  );

  return closures.length === 1 ? closures[0] : closures;
};

const getAllDisruptions = async () => {
  return await prisma.libraryClosure.findMany({
    include: {
      location: true,
      administrator: { select: { admin_id: true, name: true } },
      reported_by_student: {
        select: {
          stud_Assistance_id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: { closure_date: "desc" },
  });
};

const getDisruptionsByLocation = async (location_id) => {
  return await prisma.libraryClosure.findMany({
    where: { loc_id: location_id },
    include: {
      location: true,
      administrator: { select: { admin_id: true, name: true } },
      reported_by_student: {
        select: {
          stud_Assistance_id: true,
          name: true,
          user: { select: { email: true } },
        },
      },
    },
    orderBy: { closure_date: "desc" },
  });
};

const getStudentReportedClosures = async () => {
  return await prisma.libraryClosure.findMany({
    where: {
      reported_by_student_id: { not: null },
      reviewed_by: null,
    },
    include: {
      location: true,
      reported_by_student: {
        select: {
          stud_Assistance_id: true,
          name: true,
          user: { select: { email: true } },
        },
      },
    },
    orderBy: { created_Date: "desc" },
  });
};

const getAdminLoggedClosures = async () => {
  return await prisma.libraryClosure.findMany({
    where: {
      reviewed_by: { not: null },
      reported_by_student_id: null,
    },
    include: {
      location: true,
      administrator: { select: { admin_id: true, name: true } },
    },
    orderBy: { closure_date: "desc" },
  });
};

module.exports = {
  createDisruption,
  getAllDisruptions,
  getDisruptionsByLocation,
  getStudentReportedClosures,
  getAdminLoggedClosures,
  updateSchedulesForClosure,
  notifyStudentsInLocations,
};
