const prisma = require("../config/prisma");
const bcrypt = require("bcryptjs");
const EmailService = require("./emailService");
const ScheduleService = require("./scheduleService");

const createStudentAssitant = async (name, email, password, cellphone, createdBy, location_id, schedule_type = 'WEEKDAY') => {
  if (!email.endsWith('@tut4life.ac.za')) {
    throw new Error('Student assistant email must end with @tut4life.ac.za');
  }

  // Validate schedule_type
  const validScheduleTypes = ['WEEKDAY', 'WEEKDAY_6_HOURS', 'TWO_DAYS_SATURDAY'];
  if (!validScheduleTypes.includes(schedule_type)) {
    throw new Error(`Invalid schedule_type. Must be one of: ${validScheduleTypes.join(', ')}`);
  }

  // Get admin's campus to assign to student assistant
  const admin = await prisma.administrator.findUnique({
    where: { admin_id: createdBy },
    select: { campus: true },
  });

  if (!admin) {
    throw new Error('Admin not found');
  }

  // Generate temporary password if not provided
  let tempPassword = password;
  if (!tempPassword) {
    // Generate a random password: 8-12 characters, mix of letters and numbers
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const length = Math.floor(Math.random() * 5) + 8; // Random length between 8-12
    tempPassword = '';
    for (let i = 0; i < length; i++) {
      tempPassword += chars.charAt(Math.floor(Math.random() * chars.length));
    }
  }

  const hashedPassword = await bcrypt.hash(tempPassword, 12);
  
  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      role: 'STUDENT_ASSISTANT',
    },
  });

  const studentAssistant = await prisma.studentAssistant.create({
    data: {
      user_id: user.user_id,
      createdBy: createdBy || 1,
      location_id: location_id || 1,
      name: name,
      phone: cellphone,
      campus: admin.campus, // Auto-assign admin's campus
      schedule_type: schedule_type,
    },
    include: {
      user: {
        select: {
          email: true,
        },
      },
    },
  });

  // Send credentials email to the student assistant with generated password
  let emailSent = false;
  let emailError = null;
  try {
    const emailResult = await EmailService.sendCredentials(email, tempPassword, name);
    if (emailResult.sent) {
      emailSent = true;
      console.log(`✅ Credentials email sent successfully to ${email}`);
    } else {
      emailError = emailResult.message || emailResult.error || 'Unknown error';
      console.warn(`⚠️  Failed to send credentials email to ${email}:`, emailError);
    }
  } catch (error) {
    emailError = error.message;
    console.error(`❌ Error sending credentials email to ${email}:`, error);
  }

  // Attach email status and temporary password to the student assistant object
  studentAssistant.emailSent = emailSent;
  studentAssistant.tempPassword = tempPassword; // Include generated password in response
  if (emailError) {
    studentAssistant.emailError = emailError;
  }

  // Automatically generate schedule for the current month
  try {
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    
    await ScheduleService.generateMonthlySchedule(
      studentAssistant.stud_Assistance_id,
      currentMonth,
      currentYear,
      location_id || studentAssistant.location_id,
      createdBy || 1
    );
    console.log(`✅ Schedule generated for ${name} (ID: ${studentAssistant.stud_Assistance_id})`);
  } catch (error) {
    // Log error but don't fail student creation if schedule generation fails
    console.warn(`⚠️  Could not generate schedule for ${name}:`, error.message);
  }

  return studentAssistant;
};

const getAllStudentAssistants = async (adminCampus = null) => {
  const whereClause = adminCampus ? { campus: adminCampus } : {};
  
  return await prisma.studentAssistant.findMany({
    where: whereClause,
    select: {
      stud_Assistance_id: true,
      name: true,
      phone: true,
      status: true,
      schedule_type: true,
      campus: true,
      created_Date: true,
      updated_Date: true,
      location_id: true,
      createdBy: true,
      user: {
        select: {
          email: true,
        },
      },
      location: {
        select: {
          location_id: true,
          name: true,
        },
      },
    },
    orderBy: {
      created_Date: 'desc',
    },
  });
};

const getStudentAssistantByEmail = async (email) => {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      studentAssistant: {
        include: {
          user: {
            select: {
              email: true,
            },
          },
        },
      },
    },
  });

  if (!user || !user.studentAssistant) {
    return null;
  }

  return {
    ...user.studentAssistant,
    email: user.email,
  };
};

const uploadTimetable = async (studAssi_id, timetable_file_content, timetable_file_name, timetable_file_type) => {
  return await prisma.studentAssistant.update({
    where: { stud_Assistance_id: studAssi_id },
    data: {
      timetable_file_content: timetable_file_content || null,
      timetable_file_name: timetable_file_name || null,
      timetable_file_type: timetable_file_type || null,
    },
    select: {
      stud_Assistance_id: true,
      name: true,
      timetable_file_name: true,
      timetable_file_type: true,
    },
  });
};

const getMyShifts = async (studAssi_id) => {
  // Get all shifts for the student assistant across all schedules
  // This includes past, present, and future shifts
  const shifts = await prisma.shift.findMany({
    where: {
      studAssi_id: studAssi_id,
      shift_Status: 'ACTIVE',
    },
    include: {
      schedule: {
        include: {
          studentAssistant: {
            select: {
              stud_Assistance_id: true,
              name: true,
            },
          },
        },
      },
    },
    orderBy: {
      shift_date: 'asc',
    },
  });

  // Format shifts with date information
  return shifts.map(shift => {
    const shiftDate = new Date(shift.shift_date);
    const startTime = new Date(shift.start_time);
    const endTime = new Date(shift.end_time);
    const hours = (endTime - startTime) / (1000 * 60 * 60);
    
    return {
      ...shift,
      shift_date_formatted: shiftDate.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      hours,
    };
  });
};

const removeStudentAssistantByEmail = async (email, hardDelete = false) => {
  const studentAssistant = await getStudentAssistantByEmail(email);
  
  if (!studentAssistant) {
    throw new Error('Student assistant not found');
  }

  if (!hardDelete) {
    const pendingLeaveRequests = await prisma.leaveRequest.findMany({
      where: {
        studAssi_id: studentAssistant.stud_Assistance_id,
        isGranted: 'PENDING'
      }
    });

    if (pendingLeaveRequests.length > 0) {
      return await prisma.studentAssistant.update({
        where: { stud_Assistance_id: studentAssistant.stud_Assistance_id },
        data: { status: 'DEACTIVATED' },
      });
    }
  }

  if (hardDelete) {
    await prisma.studentAssistant.delete({
      where: { stud_Assistance_id: studentAssistant.stud_Assistance_id },
    });
    
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      await prisma.user.delete({ where: { user_id: user.user_id } });
    }
    
    return { deleted: true };
  }

  return await prisma.studentAssistant.update({
    where: { stud_Assistance_id: studentAssistant.stud_Assistance_id },
    data: { status: 'DEACTIVATED' },
  });
};

const hardDeleteStudentAssistantByEmail = async (email) => {
  const studentAssistant = await getStudentAssistantByEmail(email);
  
  if (!studentAssistant) {
    throw new Error('Student assistant not found');
  }

  const [leaveRequests, attendances, shifts, requestedExchanges, acceptedExchanges] = await Promise.all([
    prisma.leaveRequest.findMany({
      where: { studAssi_id: studentAssistant.stud_Assistance_id },
      take: 1
    }),
    prisma.attendance.findMany({
      where: { studAssi_id: studentAssistant.stud_Assistance_id },
      take: 1
    }),
    prisma.shift.findMany({
      where: { studAssi_id: studentAssistant.stud_Assistance_id },
      take: 1
    }),
    prisma.shiftExchange.findMany({
      where: { requester_id: studentAssistant.stud_Assistance_id },
      take: 1
    }),
    prisma.shiftExchange.findMany({
      where: { accepter_id: studentAssistant.stud_Assistance_id },
      take: 1
    }),
  ]);

  const hasRelatedRecords = 
    leaveRequests.length > 0 ||
    attendances.length > 0 ||
    shifts.length > 0 ||
    requestedExchanges.length > 0 ||
    acceptedExchanges.length > 0;

  if (hasRelatedRecords) {
    const error = new Error('Student has references to other tables (leave requests, attendance, shifts, or shift exchanges). You may deactivate instead.');
    error.code = 'HAS_RELATED_RECORDS';
    error.canDeactivate = true;
    throw error;
  }

  await prisma.studentAssistant.delete({
    where: { stud_Assistance_id: studentAssistant.stud_Assistance_id },
  });

  const user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    await prisma.user.delete({ where: { user_id: user.user_id } });
  }

  return { deleted: true };
};

const getStudentsInLocation = async (location_id) => {
  return await prisma.studentAssistant.findMany({
    where: {
      location_id: location_id,
      status: 'ACTIVE',
    },
    select: {
      stud_Assistance_id: true,
      name: true,
      user: {
        select: {
          email: true,
        },
      },
    },
  });
};

module.exports = {
  createStudentAssitant,
  getAllStudentAssistants,
  getStudentAssistantByEmail,
  removeStudentAssistantByEmail,
  hardDeleteStudentAssistantByEmail,
  uploadTimetable,
  getMyShifts,
  getStudentsInLocation,
};

