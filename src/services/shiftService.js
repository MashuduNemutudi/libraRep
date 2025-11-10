const prisma = require("../config/prisma");

async function createShift(data) {
  return await prisma.shift.create({ data });
}

async function getAllShifts() {
  return await prisma.shift.findMany({
    include: { studentAssistant: true, schedule: true },
    orderBy: { shift_date: "asc" },
  });
}

async function getShiftById(id) {
  return await prisma.shift.findUnique({
    where: { shift_id: id },
    include: { studentAssistant: true, schedule: true },
  });
}

async function updateShift(id, data) {
  return await prisma.shift.update({
    where: { shift_id: id },
    data,
  });
}

async function deleteShift(id) {
  return await prisma.shift.delete({
    where: { shift_id: id },
  });
}

async function getShiftsForStudentMonth(studentId, year, month) {
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0);
  return await prisma.shift.findMany({
    where: {
      studAssi_id: studentId,
      shift_date: {
        gte: monthStart,
        lte: monthEnd,
      },
    },
    include: { studentAssistant: true, schedule: true },
    orderBy: { shift_date: "asc" },
  });
}

async function getShiftsForLocation(locationId) {
  return await prisma.shift.findMany({
    where: {
      schedule: {
        loc_id: locationId,
      },
    },
    include: { studentAssistant: true, schedule: true },
    orderBy: { shift_date: "asc" },
  });
}

async function getShiftsForAdmin(adminId) {
  return await prisma.shift.findMany({
    where: {
      schedule: {
        reviewed_by: adminId,
      },
    },
    include: { studentAssistant: true, schedule: true },
    orderBy: { shift_date: "asc" },
  });
}

module.exports = {
  createShift,
  getAllShifts,
  getShiftById,
  updateShift,
  deleteShift,
  getShiftsForStudentMonth,
  getShiftsForLocation,
  getShiftsForAdmin,
};
