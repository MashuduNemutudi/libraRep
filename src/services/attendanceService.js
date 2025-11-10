const prisma = require("../config/prisma");

// Get today's shifts for a student
async function getTodayShifts(studAssi_id) {
  const today = new Date();
  const todayYear = today.getFullYear();
  const todayMonth = today.getMonth();
  const todayDay = today.getDate();

  const todayStart = new Date(todayYear, todayMonth, todayDay, 0, 0, 0, 0);
  const todayEnd = new Date(todayYear, todayMonth, todayDay, 23, 59, 59, 999);

  let shifts = await prisma.shift.findMany({
    where: {
      OR: [{ studAssi_id }, { exchanged_studAssi_id: studAssi_id }],
      shift_Status: "ACTIVE",
      shift_date: {
        gte: todayStart,
        lte: todayEnd,
      },
    },
    include: {
      attendance: true,
      schedule: {
        include: { location: true },
      },
    },
    orderBy: { start_time: "asc" },
  });

  if (shifts.length === 0) {
    const allShifts = await prisma.shift.findMany({
      where: {
        OR: [{ studAssi_id }, { exchanged_studAssi_id: studAssi_id }],
        shift_Status: "ACTIVE",
      },
      include: {
        attendance: true,
        schedule: {
          include: { location: true },
        },
      },
      orderBy: { start_time: "asc" },
    });

    shifts = allShifts.filter((shift) => {
      const shiftDate = new Date(shift.shift_date);
      return (
        shiftDate.getFullYear() === todayYear &&
        shiftDate.getMonth() === todayMonth &&
        shiftDate.getDate() === todayDay
      );
    });
  }

  return shifts;
}

// Clock in
async function clockIn(studAssi_id, location_id, shift_id) {
  if (!shift_id) throw new Error("shift_id is required.");

  const student = await prisma.studentAssistant.findUnique({
    where: { stud_Assistance_id: studAssi_id },
    include: { location: true },
  });
  if (!student) throw new Error("Student assistant not found");

  const shift = await prisma.shift.findUnique({
    where: { shift_id: parseInt(shift_id) },
    include: {
      schedule: {
        include: { studentAssistant: true },
      },
    },
  });
  if (!shift) throw new Error("Shift not found");

  const isOriginalShift = shift.studAssi_id === parseInt(studAssi_id);
  const isExchangedShift =
    shift.exchanged_studAssi_id === parseInt(studAssi_id);
  if (!isOriginalShift && !isExchangedShift)
    throw new Error("This shift does not belong to you");

  if (shift.shift_Status !== "ACTIVE")
    throw new Error("This shift is not active");

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const shiftDate = new Date(shift.shift_date);
  if (
    shiftDate.getFullYear() !== today.getFullYear() ||
    shiftDate.getMonth() !== today.getMonth() ||
    shiftDate.getDate() !== today.getDate()
  ) {
    throw new Error("You can only clock in for shifts scheduled for today");
  }

  const existingAttendance = await prisma.attendance.findFirst({
    where: {
      studAssi_id,
      shiftFK_id: shift.shift_id,
      work_date: { gte: today, lt: tomorrow },
      check_out_time: null,
    },
    include: {
      studentAssistant: {
        select: {
          stud_Assistance_id: true,
          name: true,
          user: { select: { email: true } },
        },
      },
      location: true,
      shift: { include: { schedule: true } },
    },
  });

  if (existingAttendance) {
    const error = new Error("Already clocked in for this shift");
    error.existingAttendance = existingAttendance;
    error.shift_id = shift.shift_id;
    throw error;
  }

  return await prisma.attendance.create({
    data: {
      studAssi_id,
      location_id: location_id || student.location_id,
      shiftFK_id: shift.shift_id,
      work_date: new Date(),
      check_in_time: new Date(),
    },
    include: {
      studentAssistant: {
        select: {
          stud_Assistance_id: true,
          name: true,
          user: { select: { email: true } },
        },
      },
      location: true,
      shift: { include: { schedule: true } },
    },
  });
}

// Clock out
async function clockOut(studAssi_id, shift_id) {
  if (!shift_id) throw new Error("shift_id is required.");

  const shift = await prisma.shift.findUnique({
    where: { shift_id: parseInt(shift_id) },
  });
  if (!shift) throw new Error("Shift not found");

  const isOriginalShift = shift.studAssi_id === parseInt(studAssi_id);
  const isExchangedShift =
    shift.exchanged_studAssi_id === parseInt(studAssi_id);
  if (!isOriginalShift && !isExchangedShift)
    throw new Error("This shift does not belong to you");

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const attendance = await prisma.attendance.findFirst({
    where: {
      studAssi_id,
      shiftFK_id: parseInt(shift_id),
      work_date: { gte: today, lt: tomorrow },
      check_out_time: null,
    },
    include: { shift: true },
    orderBy: { check_in_time: "desc" },
  });

  if (!attendance) throw new Error("No active clock-in found for this shift");

  const checkOutTime = new Date();
  const checkInTime = new Date(attendance.check_in_time);
  const hoursWorked = (checkOutTime - checkInTime) / (1000 * 60 * 60);

  return await prisma.attendance.update({
    where: { attendance_id: attendance.attendance_id },
    data: {
      check_out_time: checkOutTime,
      hours_worked: parseFloat(hoursWorked.toFixed(2)),
    },
    include: {
      studentAssistant: {
        select: {
          stud_Assistance_id: true,
          name: true,
          user: { select: { email: true } },
        },
      },
      location: true,
      shift: { include: { schedule: true } },
    },
  });
}

// Additional functions like getStudentAttendance, getAllAttendance, calculateMonthlyHours, getTodayClockStatus, getShiftClockStatus can be similarly converted.
// Get attendance records for a student assistant
async function getStudentAttendance(
  studAssi_id,
  startDate = null,
  endDate = null
) {
  const where = { studAssi_id };
  if (startDate && endDate) {
    where.work_date = {
      gte: new Date(startDate),
      lte: new Date(endDate),
    };
  }

  const attendances = await prisma.attendance.findMany({
    where,
    include: {
      location: true,
      shift: {
        include: { schedule: true },
      },
    },
    orderBy: { work_date: "desc" },
  });

  const totalHours = attendances.reduce((sum, att) => {
    return sum + (parseFloat(att.hours_worked) || 0);
  }, 0);

  return {
    attendances,
    total_hours_worked: parseFloat(totalHours.toFixed(2)),
    total_records: attendances.length,
  };
}

// Get all attendance records (Admin view)
async function getAllAttendance(
  location_id = null,
  startDate = null,
  endDate = null
) {
  const where = {};
  if (location_id) {
    where.location_id = location_id;
  }
  if (startDate && endDate) {
    where.work_date = {
      gte: new Date(startDate),
      lte: new Date(endDate),
    };
  }

  return await prisma.attendance.findMany({
    where,
    include: {
      studentAssistant: {
        select: {
          stud_Assistance_id: true,
          name: true,
          user: { select: { email: true } },
        },
      },
      location: true,
      shift: {
        include: { schedule: true },
      },
    },
    orderBy: { work_date: "desc" },
  });
}

// Calculate monthly hours for a student
async function calculateMonthlyHours(studAssi_id, month, year) {
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0);

  const student = await prisma.studentAssistant.findUnique({
    where: { stud_Assistance_id: studAssi_id },
    select: { location_id: true },
  });
  if (!student) throw new Error("Student assistant not found");

  const leaveRequests = await prisma.leaveRequest.findMany({
    where: {
      studAssi_id,
      isGranted: "APPROVED",
      start_Date: { lte: monthEnd },
      end_date: { gte: monthStart },
    },
  });

  const libraryClosures = await prisma.libraryClosure.findMany({
    where: {
      loc_id: student.location_id,
      closure_date: {
        gte: monthStart,
        lte: monthEnd,
      },
    },
  });

  const attendances = await prisma.attendance.findMany({
    where: {
      studAssi_id,
      work_date: {
        gte: monthStart,
        lte: monthEnd,
      },
    },
    include: {
      shift: {
        select: {
          is_library_closure: true,
          shift_date: true,
        },
      },
    },
  });

  const leaveDates = new Set();
  const closureDates = new Set();

  leaveRequests.forEach((leave) => {
    const start = new Date(leave.start_Date);
    const end = new Date(leave.end_date);
    const current = new Date(start);
    while (current <= end) {
      leaveDates.add(current.toISOString().split("T")[0]);
      current.setDate(current.getDate() + 1);
    }
  });

  libraryClosures.forEach((closure) => {
    const dateKey = new Date(closure.closure_date).toISOString().split("T")[0];
    closureDates.add(dateKey);
  });

  let totalHours = 0;
  attendances.forEach((att) => {
    const dateKey = new Date(att.work_date).toISOString().split("T")[0];
    const isLeaveDay = leaveDates.has(dateKey);
    const isClosureDay = closureDates.has(dateKey);
    const isShiftClosure = att.shift?.is_library_closure || false;

    if (!isLeaveDay && !isClosureDay && !isShiftClosure) {
      totalHours += parseFloat(att.hours_worked || 0);
    }
  });

  return {
    total_hours: parseFloat(totalHours.toFixed(2)),
    leave_days: leaveDates.size,
    closure_days: closureDates.size,
    attendance_records: attendances.length,
  };
}

// Get today's clock status for a student
async function getTodayClockStatus(studAssi_id) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const todayShifts = await getTodayShifts(studAssi_id);

  const todayAttendances = await prisma.attendance.findMany({
    where: {
      studAssi_id,
      work_date: {
        gte: today,
        lt: tomorrow,
      },
    },
    include: {
      shift: {
        select: {
          shift_id: true,
          start_time: true,
          end_time: true,
        },
      },
    },
    orderBy: { check_in_time: "desc" },
  });

  const activeAttendance = todayAttendances.find(
    (att) => att.check_out_time === null
  );

  const availableShifts = todayShifts.filter((shift) => {
    const attendance = todayAttendances.find(
      (att) => att.shiftFK_id === shift.shift_id
    );
    return !attendance || attendance.check_out_time !== null;
  });

  return {
    has_shifts_today: todayShifts.length > 0,
    shifts_count: todayShifts.length,
    available_shifts_count: availableShifts.length,
    is_clocked_in: !!activeAttendance,
    active_attendance: activeAttendance
      ? {
          attendance_id: activeAttendance.attendance_id,
          shift_id: activeAttendance.shiftFK_id,
          check_in_time: activeAttendance.check_in_time,
          work_date: activeAttendance.work_date,
        }
      : null,
    today_shifts: todayShifts.map((shift) => ({
      shift_id: shift.shift_id,
      start_time: shift.start_time,
      end_time: shift.end_time,
      shift_date: shift.shift_date,
      is_clocked_in: !!todayAttendances.find(
        (att) =>
          att.shiftFK_id === shift.shift_id && att.check_out_time === null
      ),
      is_completed: !!todayAttendances.find(
        (att) =>
          att.shiftFK_id === shift.shift_id && att.check_out_time !== null
      ),
    })),
    can_clock_in: availableShifts.length > 0 && !activeAttendance,
    can_clock_out: !!activeAttendance,
  };
}

// Get clock status for a specific shift
async function getShiftClockStatus(studAssi_id, shift_id) {
  const shift = await prisma.shift.findUnique({
    where: { shift_id: parseInt(shift_id) },
    include: {
      attendance: true,
      schedule: {
        include: { studentAssistant: true },
      },
    },
  });

  if (!shift) throw new Error("Shift not found");

  const isOriginalShift = shift.studAssi_id === parseInt(studAssi_id);
  const isExchangedShift =
    shift.exchanged_studAssi_id === parseInt(studAssi_id);
  if (!isOriginalShift && !isExchangedShift)
    throw new Error("This shift does not belong to you");

  if (shift.shift_Status !== "ACTIVE") {
    return {
      shift_id: shift.shift_id,
      can_clock_in: false,
      can_clock_out: false,
      is_clocked_in: false,
      is_completed: false,
      reason: "Shift is not active",
      shift_status: shift.shift_Status,
    };
  }

  const attendance = shift.attendance;

  if (!attendance) {
    return {
      shift_id: shift.shift_id,
      can_clock_in: true,
      can_clock_out: false,
      is_clocked_in: false,
      is_completed: false,
      attendance_id: null,
    };
  }

  if (attendance.check_out_time === null) {
    return {
      shift_id: shift.shift_id,
      can_clock_in: false,
      can_clock_out: true,
      is_clocked_in: true,
      is_completed: false,
      attendance_id: attendance.attendance_id,
      check_in_time: attendance.check_in_time,
    };
  }

  return {
    shift_id: shift.shift_id,
    can_clock_in: false,
    can_clock_out: false,
    is_clocked_in: false,
    is_completed: true,
    attendance_id: attendance.attendance_id,
    check_in_time: attendance.check_in_time,
    check_out_time: attendance.check_out_time,
  };
}

module.exports = {
  getTodayShifts,
  clockIn,
  clockOut,
  getStudentAttendance,
  getAllAttendance,
  calculateMonthlyHours,
  getTodayClockStatus,
  getShiftClockStatus,
};
