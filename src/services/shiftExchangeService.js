const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const EmailService = require("./emailService");

/**
 * Create a new shift exchange request
 */
async function requestExchange(data) {
  const {
    shiftFK_id,
    requester_id,
    accepter_id,
    reason,
    specific_assistant_id,
  } = data;

  const shift = await prisma.shift.findUnique({
    where: { shift_id: shiftFK_id },
    include: { studentAssistant: true, schedule: true },
  });
  if (!shift) throw new Error("Shift not found");
  if (shift.studAssi_id !== requester_id)
    throw new Error("Shift does not belong to requester");

  const requester = await prisma.studentAssistant.findUnique({
    where: { stud_Assistance_id: requester_id },
    include: { location: true },
  });
  if (!requester) throw new Error("Requester not found");

  if (specific_assistant_id) {
    const specificAssistant = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: specific_assistant_id },
    });
    if (!specificAssistant) throw new Error("Specific assistant not found");
    if (specificAssistant.location_id !== requester.location_id)
      throw new Error("Specific assistant must be in the same location");
    if (specificAssistant.campus !== requester.campus)
      throw new Error("Specific assistant must be in the same campus");
    if (specificAssistant.schedule_type !== requester.schedule_type)
      throw new Error("Specific assistant must have the same schedule type");
    if (requester_id === specific_assistant_id)
      throw new Error("Requester and accepter cannot be the same");
  }

  if (accepter_id && requester_id === accepter_id) {
    throw new Error("Requester and accepter cannot be the same");
  }

  const newExchange = await prisma.shiftExchange.create({
    data: {
      shiftFK_id,
      requester_id,
      accepter_id: null,
      specific_assistant_id: specific_assistant_id || null,
      reason: reason || null,
      shift_Exchange_status: "PENDING",
      notification_sent: false,
    },
    include: {
      shifts: { include: { studentAssistant: true, schedule: true } },
      requester: { include: { user: { select: { email: true } } } },
      accepter: { include: { user: { select: { email: true } } } },
    },
  });

  if (specific_assistant_id) {
    const accepter = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: specific_assistant_id },
      include: { user: { select: { email: true } } },
    });

    if (accepter?.user) {
      EmailService.sendShiftExchangeNotification(
        accepter.user.email,
        requester.name,
        shift.shift_date,
        reason
      ).then(() => {
        prisma.shiftExchange
          .update({
            where: { exchange_id: newExchange.exchange_id },
            data: { notification_sent: true },
          })
          .catch(console.error);
      });
    }
  } else {
    const students = await getStudentsInLocationAndCampus(
      requester.location_id,
      requester.campus,
      requester.schedule_type,
      requester_id
    );

    const emailPromises = students.map((student) => {
      if (student.user?.email) {
        return EmailService.sendShiftExchangeNotification(
          student.user.email,
          requester.name,
          shift.shift_date,
          reason
        );
      }
      return Promise.resolve();
    });

    Promise.all(emailPromises).then(() => {
      prisma.shiftExchange
        .update({
          where: { exchange_id: newExchange.exchange_id },
          data: { notification_sent: true },
        })
        .catch(console.error);
    });
  }

  return newExchange;
}

async function broadcastRequestExchange({ shiftFK_id, requester_id, reason }) {
  const shift = await prisma.shift.findUnique({
    where: { shift_id: shiftFK_id },
    include: { studentAssistant: true },
  });
  if (!shift) throw new Error("Shift not found");
  if (shift.studAssi_id !== requester_id)
    throw new Error("Shift does not belong to requester");

  const requester = await prisma.studentAssistant.findUnique({
    where: { stud_Assistance_id: requester_id },
    include: { user: true },
  });
  if (!requester) throw new Error("Requester not found");

  const newExchange = await prisma.shiftExchange.create({
    data: {
      shiftFK_id,
      requester_id,
      accepter_id: null,
      specific_assistant_id: null,
      reason,
      shift_Exchange_status: "PENDING",
      notification_sent: false,
    },
    include: {
      requester: { include: { user: { select: { email: true } } } },
    },
  });

  const students = await prisma.studentAssistant.findMany({
    where: {
      admin_id: requester.admin_id,
      stud_Assistance_id: { not: requester_id },
      status: "ACTIVE",
    },
    include: { user: { select: { email: true } } },
  });

  const emailPromises = students.map((student) => {
    if (student.user?.email) {
      return EmailService.sendShiftExchangeNotification(
        student.user.email,
        requester.name,
        shift.shift_date,
        reason
      );
    }
    return Promise.resolve();
  });

  await Promise.all(emailPromises);
  await prisma.shiftExchange.update({
    where: { exchange_id: newExchange.exchange_id },
    data: { notification_sent: true },
  });

  return newExchange;
}

/**
 * Get all students in a location, campus, AND schedule_type for broadcast
 */
async function getStudentsInLocationAndCampus(
  location_id,
  campus,
  schedule_type,
  exclude_studAssi_id
) {
  return await prisma.studentAssistant.findMany({
    where: {
      location_id,
      campus,
      schedule_type,
      stud_Assistance_id: { not: exclude_studAssi_id },
      status: "ACTIVE",
    },
    include: {
      user: {
        select: { email: true },
      },
    },
  });
}

/**
 * List all shift exchanges with related data
 */
async function listAll() {
  return await prisma.shiftExchange.findMany({
    include: {
      shifts: {
        include: {
          schedule: true,
          studentAssistant: {
            select: {
              stud_Assistance_id: true,
              name: true,
              user: { select: { email: true } },
            },
          },
        },
      },
      return_shift: {
        include: {
          schedule: true,
          studentAssistant: {
            select: {
              stud_Assistance_id: true,
              name: true,
              user: { select: { email: true } },
            },
          },
        },
      },
      requester: {
        select: {
          stud_Assistance_id: true,
          name: true,
          user: { select: { email: true } },
        },
      },
      accepter: {
        select: {
          stud_Assistance_id: true,
          name: true,
          user: { select: { email: true } },
        },
      },
      administrator: {
        select: {
          admin_id: true,
          name: true,
        },
      },
    },
    orderBy: { created_Date: "desc" },
  });
}
/**
 * Respond to a shift exchange request (ACCEPTED or REJECTED)
 */
async function respondToExchange(
  exchange_id,
  status,
  studAssi_id,
  return_shift_id = null
) {
  const validStatuses = ["ACCEPTED", "REJECTED"];
  if (!validStatuses.includes(status)) throw new Error("Invalid status");

  if (status === "ACCEPTED" && !return_shift_id) {
    throw new Error(
      "When accepting an exchange, you must provide a shift to give back to the requester"
    );
  }

  const exchange = await prisma.shiftExchange.findUnique({
    where: { exchange_id },
    include: {
      shifts: { include: { schedule: true } },
      requester: true,
    },
  });

  if (!exchange || exchange.shift_Exchange_status !== "PENDING") {
    throw new Error("Exchange not found or already processed");
  }

  if (exchange.accepter_id && exchange.accepter_id !== studAssi_id) {
    throw new Error("You are not authorized to respond to this exchange");
  }

  if (!exchange.accepter_id) {
    const student = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: studAssi_id },
    });

    if (!student) throw new Error("Student assistant not found");
    if (student.location_id !== exchange.requester.location_id)
      throw new Error("You must be in the same location");
    if (student.campus !== exchange.requester.campus)
      throw new Error("You must be in the same campus");
    if (student.schedule_type !== exchange.requester.schedule_type)
      throw new Error("You must have the same schedule type");
  }

  if (status === "ACCEPTED") {
    const returnShift = await prisma.shift.findUnique({
      where: { shift_id: return_shift_id },
    });

    if (!returnShift) throw new Error("Return shift not found");
    if (returnShift.studAssi_id !== studAssi_id)
      throw new Error("Return shift must belong to you");
    if (exchange.shiftFK_id === return_shift_id)
      throw new Error("Cannot exchange a shift with itself");

    await prisma.shift.update({
      where: { shift_id: exchange.shiftFK_id },
      data: {
        exchanged_studAssi_id: studAssi_id,
        studAssi_id: studAssi_id,
      },
    });

    await prisma.shift.update({
      where: { shift_id: return_shift_id },
      data: {
        exchanged_studAssi_id: exchange.requester_id,
        studAssi_id: exchange.requester_id,
      },
    });
  }

  const accepter = await prisma.studentAssistant.findUnique({
    where: { stud_Assistance_id: studAssi_id },
    include: { user: { select: { email: true } } },
  });

  const updatedExchange = await prisma.shiftExchange.update({
    where: { exchange_id },
    data: {
      shift_Exchange_status: status,
      accepter_id: studAssi_id,
      return_shift_id: status === "ACCEPTED" ? return_shift_id : null,
    },
    include: {
      shifts: { include: { schedule: true, studentAssistant: true } },
      return_shift: { include: { schedule: true, studentAssistant: true } },
      requester: { include: { user: { select: { email: true } } } },
      accepter: { include: { user: { select: { email: true } } } },
    },
  });

  if (status === "ACCEPTED" && updatedExchange.requester.user && accepter) {
    EmailService.sendShiftExchangeAccepted(
      updatedExchange.requester.user.email,
      accepter.name
    ).catch(console.error);
  }

  return updatedExchange;
}

/**
 * Get shift exchanges for a specific student assistant
 */
async function getMyExchanges(studAssi_id) {
  const parsedId = parseInt(studAssi_id);
  if (isNaN(parsedId))
    throw new Error(`Invalid student assistant ID: ${studAssi_id}`);

  return await prisma.shiftExchange.findMany({
    where: {
      OR: [{ requester_id: parsedId }, { accepter_id: parsedId }],
    },
    include: {
      shifts: {
        include: {
          schedule: {
            include: {
              location: {
                select: { location_id: true, name: true },
              },
            },
          },
          studentAssistant: {
            select: {
              stud_Assistance_id: true,
              name: true,
              user: { select: { email: true } },
            },
          },
        },
      },
      return_shift: {
        include: {
          schedule: {
            include: {
              location: {
                select: { location_id: true, name: true },
              },
            },
          },
          studentAssistant: {
            select: {
              stud_Assistance_id: true,
              name: true,
              user: { select: { email: true } },
            },
          },
        },
      },
      requester: {
        select: {
          stud_Assistance_id: true,
          name: true,
          user: { select: { email: true } },
        },
      },
      accepter: {
        select: {
          stud_Assistance_id: true,
          name: true,
          user: { select: { email: true } },
        },
      },
    },
    orderBy: { created_Date: "desc" },
  });
}

/**
 * Get pending shift exchange requests for a student
 */
async function getPendingRequestsForStudent(studAssi_id) {
  const student = await prisma.studentAssistant.findUnique({
    where: { stud_Assistance_id: studAssi_id },
    include: { location: true },
  });
  if (!student) throw new Error("Student assistant not found");

  return await prisma.shiftExchange.findMany({
    where: {
      shift_Exchange_status: "PENDING",
      OR: [
        { specific_assistant_id: studAssi_id },
        {
          AND: [
            { specific_assistant_id: null },
            { accepter_id: null },
            {
              requester: {
                location_id: student.location_id,
                campus: student.campus,
                schedule_type: student.schedule_type,
              },
            },
          ],
        },
      ],
      NOT: { requester_id: studAssi_id },
    },
    include: {
      shifts: {
        include: {
          schedule: true,
          studentAssistant: true,
        },
      },
      requester: {
        include: {
          user: { select: { email: true } },
          location: true,
        },
      },
    },
    orderBy: { created_Date: "desc" },
  });
}
module.exports = {
  requestExchange,
  broadcastRequestExchange,
  getStudentsInLocationAndCampus,
  listAll,
  respondToExchange,
  getMyExchanges,
  getPendingRequestsForStudent,
};
