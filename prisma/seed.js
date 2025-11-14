const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");
const prisma = new PrismaClient();

const now = new Date();
const currentYear = now.getFullYear();
const currentMonth = now.getMonth() + 1;

async function main() {
  console.log("🌱 Starting comprehensive database seed...");
  console.log(
    "ℹ️  Note: This seed uses UPSERT operations - it will update existing data or create new records."
  );
  console.log(
    "ℹ️  Existing schedules, shifts, attendance, leaves, exchanges, and closures are preserved.\n"
  );

  // 1. Create 9 Administrators (one for each campus)
  console.log("Creating/updating administrators for all campuses...");
  const adminPassword = await bcrypt.hash("admin123", 12);

  const campuses = [
    {
      name: "Arcadia Campus",
      enum: "ARCADIA",
      email: "admin.arcadia@tut.ac.za",
    },
    { name: "Arts Campus", enum: "ARTS", email: "admin.arts@tut.ac.za" },
    {
      name: "Ga-Rankuwa Campus",
      enum: "GA_RANKUWA",
      email: "admin.garankuwa@tut.ac.za",
    },
    {
      name: "Polokwane Campus",
      enum: "POLOKWANE",
      email: "admin.polokwane@tut.ac.za",
    },
    {
      name: "Pretoria Campus",
      enum: "PRETORIA",
      email: "admin.pretoria@tut.ac.za",
    },
    {
      name: "Soshanguve North Campus",
      enum: "SOSHANGUVE_NORTH",
      email: "admin.soshanguvenorth@tut.ac.za",
    },
    {
      name: "Soshanguve South Campus",
      enum: "SOSHANGUVE_SOUTH",
      email: "admin.soshanguvesouth@tut.ac.za",
    },
    {
      name: "Mbombela Campus",
      enum: "MBOMBELA",
      email: "admin.mbombela@tut.ac.za",
    },
    {
      name: "eMalahleni Campus",
      enum: "EMALAHLENI",
      email: "admin.emalahleni@tut.ac.za",
    },
  ];

  const admins = [];
  for (const campus of campuses) {
    const adminUser = await prisma.user.upsert({
      where: { email: campus.email },
      update: {
        password: adminPassword,
      },
      create: {
        email: campus.email,
        password: adminPassword,
        role: "ADMIN",
      },
    });

    const admin = await prisma.administrator.upsert({
      where: { user_id: adminUser.user_id },
      update: {
        name: `Library Administrator - ${campus.name}`,
        campus: campus.enum,
      },
      create: {
        user_id: adminUser.user_id,
        name: `Library Administrator - ${campus.name}`,
        campus: campus.enum,
      },
    });

    admins.push(admin);
    console.log(
      `✅ Admin created: ${admin.name} (Campus: ${campus.name}, ID: ${admin.admin_id})`
    );
  }

  // Use Pretoria campus admin as default for seed data
  const admin = admins.find((a) => a.campus === "PRETORIA") || admins[0];

  // 2. Create Locations (Only iCenter and Circular2)
  console.log("Creating/updating locations (only iCenter and Circular2)...");

  // Find existing locations by name first

  const existingICenter = await prisma.location.findFirst({
    where: {
      name: {
        equals: "iCenter",
      },
    },
  });

  const existingCircular2 = await prisma.location.findFirst({
    where: {
      name: {
        equals: "Circular2",
      },
    },
  });

  // Ensure iCenter exists with ID 1
  let iCenter;
  if (existingICenter && existingICenter.location_id === 1) {
    iCenter = await prisma.location.update({
      where: { location_id: 1 },
      data: { name: "iCenter" },
    });
  } else {
    // If location with ID 1 doesn't exist, create it
    const id1Exists = await prisma.location.findUnique({
      where: { location_id: 1 },
    });
    if (!id1Exists) {
      iCenter = await prisma.location.create({
        data: { location_id: 1, name: "iCenter", admin_id: 5 },
      });
    } else {
      // ID 1 exists but with wrong name - update it
      iCenter = await prisma.location.update({
        where: { location_id: 1 },
        data: { name: "iCenter" },
      });
    }
  }

  // Ensure Circular2 exists with ID 2
  let circular2;
  if (existingCircular2 && existingCircular2.location_id === 2) {
    circular2 = await prisma.location.update({
      where: { location_id: 2 },
      data: { name: "Circular2" },
    });
  } else {
    // If location with ID 2 doesn't exist, create it
    const id2Exists = await prisma.location.findUnique({
      where: { location_id: 2 },
    });
    if (!id2Exists) {
      circular2 = await prisma.location.create({
        data: { location_id: 2, name: "Circular2" },
      });
    } else {
      // ID 2 exists but with wrong name - update it
      circular2 = await prisma.location.update({
        where: { location_id: 2 },
        data: { name: "Circular2" },
      });
    }
  }

  // Reload to get the actual objects
  iCenter = await prisma.location.findUnique({ where: { location_id: 1 } });
  circular2 = await prisma.location.findUnique({ where: { location_id: 2 } });

  // Get all locations
  const allLocations = await prisma.location.findMany();
  const validLocationIds = [iCenter.location_id, circular2.location_id];
  const validLocationNames = [
    "iCenter",
    "Circular2",
    "icenter",
    "circular2",
    "ICenter",
    "CIRCULAR2",
  ];

  // Handle invalid locations: reassign references and delete
  const invalidLocations = allLocations.filter(
    (loc) =>
      !validLocationIds.includes(loc.location_id) &&
      !validLocationNames.some(
        (validName) => loc.name.toLowerCase() === validName.toLowerCase()
      )
  );

  if (invalidLocations.length > 0) {
    console.log(
      `🗑️  Cleaning up ${
        invalidLocations.length
      } invalid location(s): ${invalidLocations
        .map((l) => `${l.name} (ID: ${l.location_id})`)
        .join(", ")}`
    );

    for (const invalidLoc of invalidLocations) {
      // Reassign student assistants to iCenter (default)
      const studentsCount = await prisma.studentAssistant.count({
        where: { location_id: invalidLoc.location_id },
      });
      if (studentsCount > 0) {
        await prisma.studentAssistant.updateMany({
          where: { location_id: invalidLoc.location_id },
          data: { location_id: iCenter.location_id },
        });
        console.log(
          `   ✅ Reassigned ${studentsCount} student(s) from ${invalidLoc.name} to iCenter`
        );
      }

      // Reassign schedules to iCenter (default)
      const schedulesCount = await prisma.schedule.count({
        where: { loc_id: invalidLoc.location_id },
      });
      if (schedulesCount > 0) {
        await prisma.schedule.updateMany({
          where: { loc_id: invalidLoc.location_id },
          data: { loc_id: iCenter.location_id },
        });
        console.log(
          `   ✅ Reassigned ${schedulesCount} schedule(s) from ${invalidLoc.name} to iCenter`
        );
      }

      // Reassign library closures to iCenter (default)
      const closuresCount = await prisma.libraryClosure.count({
        where: { loc_id: invalidLoc.location_id },
      });
      if (closuresCount > 0) {
        await prisma.libraryClosure.updateMany({
          where: { loc_id: invalidLoc.location_id },
          data: { loc_id: iCenter.location_id },
        });
        console.log(
          `   ✅ Reassigned ${closuresCount} closure(s) from ${invalidLoc.name} to iCenter`
        );
      }

      // Now delete the invalid location
      try {
        await prisma.location.delete({
          where: { location_id: invalidLoc.location_id },
        });
        console.log(
          `   ✅ Deleted location: ${invalidLoc.name} (ID: ${invalidLoc.location_id})`
        );
      } catch (error) {
        console.log(
          `   ⚠️  Could not delete location ${invalidLoc.name}: ${error.message}`
        );
      }
    }
  }

  // Delete any locations with valid names but wrong IDs (keep only IDs 1 and 2)
  const wrongIdLocations = allLocations.filter(
    (loc) =>
      validLocationNames.some(
        (validName) => loc.name.toLowerCase() === validName.toLowerCase()
      ) && !validLocationIds.includes(loc.location_id)
  );

  for (const wrongLoc of wrongIdLocations) {
    // Find the correct location ID based on name
    const correctId = wrongLoc.name.toLowerCase().includes("icenter")
      ? iCenter.location_id
      : circular2.location_id;

    // Reassign all references
    await prisma.studentAssistant.updateMany({
      where: { location_id: wrongLoc.location_id },
      data: { location_id: correctId },
    });

    await prisma.schedule.updateMany({
      where: { loc_id: wrongLoc.location_id },
      data: { loc_id: correctId },
    });

    await prisma.libraryClosure.updateMany({
      where: { loc_id: wrongLoc.location_id },
      data: { loc_id: correctId },
    });

    // Delete duplicate
    try {
      await prisma.location.delete({
        where: { location_id: wrongLoc.location_id },
      });
      console.log(
        `   ✅ Deleted duplicate location: ${wrongLoc.name} (ID: ${wrongLoc.location_id})`
      );
    } catch (error) {
      console.log(
        `   ⚠️  Could not delete duplicate location ${wrongLoc.name}: ${error.message}`
      );
    }
  }

  console.log(
    `✅ Locations created/updated: ${iCenter.name} (ID: ${iCenter.location_id}), ${circular2.name} (ID: ${circular2.location_id})`
  );

  // Verify only 2 locations exist
  const finalLocations = await prisma.location.findMany();
  if (finalLocations.length > 2) {
    console.log(
      `⚠️  Warning: ${finalLocations.length} locations still exist. Expected only 2.`
    );
    console.log(
      `   Locations: ${finalLocations
        .map((l) => `${l.name} (ID: ${l.location_id})`)
        .join(", ")}`
    );
  } else {
    console.log(
      `✅ Verified: Only ${finalLocations.length} location(s) exist in database.`
    );
  }

  // 3. Create Student Assistants
  console.log("Creating student assistants...");
  const studentAssistants = [];

  const studentsData = [
    {
      name: "John Doe",
      email: "123456789@tut4life.ac.za",
      password: "student123",
      phone: "0123456789",
      location_id: iCenter.location_id,
    },
    {
      name: "Jane Smith",
      email: "234567890@tut4life.ac.za",
      password: "student123",
      phone: "0234567890",
      location_id: iCenter.location_id,
    },
    {
      name: "Bob Johnson",
      email: "345678901@tut4life.ac.za",
      password: "student123",
      phone: "0345678901",
      location_id: iCenter.location_id,
    },
    {
      name: "Alice Williams",
      email: "456789012@tut4life.ac.za",
      password: "student123",
      phone: "0456789012",
      location_id: circular2.location_id,
    },
  ];

  for (const studentData of studentsData) {
    const hashedPassword = await bcrypt.hash(studentData.password, 12);

    const user = await prisma.user.upsert({
      where: { email: studentData.email },
      update: {
        password: hashedPassword,
      },
      create: {
        email: studentData.email,
        password: hashedPassword,
        role: "STUDENT_ASSISTANT",
      },
    });

    const student = await prisma.studentAssistant.upsert({
      where: { user_id: user.user_id },
      update: {
        createdBy: admin.admin_id,
        location_id: studentData.location_id,
        name: studentData.name,
        phone: studentData.phone,
        campus: admin.campus, // Assign same campus as admin
      },
      create: {
        user_id: user.user_id,
        createdBy: admin.admin_id,
        location_id: studentData.location_id,
        name: studentData.name,
        phone: studentData.phone,
        campus: admin.campus, // Assign same campus as admin
      },
    });

    studentAssistants.push(student);
    console.log(
      `✅ Student created: ${student.name} (ID: ${student.stud_Assistance_id})`
    );
  }

  // 5. Create some attendance records (last 7 days) - only if they don't exist
  console.log("Creating attendance records (only if missing)...");
  const attendanceCount = { created: 0, skipped: 0 };

  for (const student of studentAssistants.slice(0, 3)) {
    // First 3 students
    for (let i = 0; i < 5; i++) {
      const workDate = new Date();
      workDate.setDate(workDate.getDate() - i);
      workDate.setHours(0, 0, 0, 0);

      // Check if attendance already exists for this date
      const existingAttendance = await prisma.attendance.findFirst({
        where: {
          studAssi_id: student.stud_Assistance_id,
          work_date: workDate,
        },
      });

      if (existingAttendance) {
        attendanceCount.skipped++;
        continue;
      }

      const checkInTime = new Date(workDate);
      checkInTime.setHours(
        8 + Math.floor(Math.random() * 2),
        Math.floor(Math.random() * 60),
        0,
        0
      );

      const checkOutTime = new Date(checkInTime);
      checkOutTime.setHours(checkInTime.getHours() + 6, 0, 0, 0);

      const hoursWorked = 6;

      await prisma.attendance.create({
        data: {
          studAssi_id: student.stud_Assistance_id,
          location_id: student.location_id,
          work_date: workDate,
          check_in_time: checkInTime,
          check_out_time: checkOutTime,
          hours_worked: hoursWorked,
        },
      });

      attendanceCount.created++;
    }
  }

  console.log(
    `✅ Created ${attendanceCount.created} new attendance records (skipped ${attendanceCount.skipped} existing)`
  );

  // 6. Create leave requests
  console.log("Creating leave requests...");
  const leaveRequests = [];

  // Read PDF proof file for first student assistant
  let pdfProofContent = null;
  let pdfProofName = null;
  try {
    const pdfPath = path.join(
      "C:",
      "Users",
      "nkwan",
      "Downloads",
      "librarylogerd (1).pdf"
    );
    if (fs.existsSync(pdfPath)) {
      pdfProofContent = fs.readFileSync(pdfPath);
      pdfProofName = "librarylogerd (1).pdf";
      console.log(
        `📄 Found PDF proof file: ${pdfProofName} (${pdfProofContent.length} bytes)`
      );
    } else {
      console.log(`⚠️  PDF proof file not found at: ${pdfPath}`);
    }
  } catch (error) {
    console.log(`⚠️  Error reading PDF file: ${error.message}`);
  }

  // Create some pending leave requests
  const leaveData = [
    {
      student: studentAssistants[0],
      leave_type: "SICK",
      start_date: new Date(currentYear, currentMonth - 1, 10),
      end_date: new Date(currentYear, currentMonth - 1, 12),
      reason: "Medical appointment",
      isGranted: "PENDING",
      proof_content: pdfProofContent, // Attach PDF to first leave request
      proof_name: pdfProofName,
      proof_type: pdfProofContent ? "application/pdf" : null,
    },
    {
      student: studentAssistants[1],
      leave_type: "DAY_OFF",
      start_date: new Date(currentYear, currentMonth - 1, 15),
      end_date: new Date(currentYear, currentMonth - 1, 15),
      reason: "Personal day",
      isGranted: "APPROVED",
      proof_content: null,
      proof_name: null,
      proof_type: null,
    },
    {
      student: studentAssistants[2],
      leave_type: "SICK",
      start_date: new Date(currentYear, currentMonth - 1, 20),
      end_date: new Date(currentYear, currentMonth - 1, 22),
      reason: "Flu",
      isGranted: "DECLINED",
      proof_content: null,
      proof_name: null,
      proof_type: null,
    },
  ];

  for (const leave of leaveData) {
    // Check if leave request already exists
    const existingLeave = await prisma.leaveRequest.findFirst({
      where: {
        studAssi_id: leave.student.stud_Assistance_id,
        start_Date: leave.start_date,
        end_date: leave.end_date,
        leave_type: leave.leave_type,
      },
    });

    if (existingLeave) {
      // If leave exists but doesn't have proof, update it with proof (only for first student)
      if (
        leave.proof_content &&
        leave.student.stud_Assistance_id ===
          studentAssistants[0].stud_Assistance_id
      ) {
        // Check if proof already exists
        const leaveWithProof = await prisma.leaveRequest.findUnique({
          where: { leave_id: existingLeave.leave_id },
          select: { proof_file_content: true },
        });

        if (!leaveWithProof.proof_file_content) {
          console.log(
            `📄 Updating existing leave request for ${leave.student.name} with proof file...`
          );
          const updatedLeave = await prisma.leaveRequest.update({
            where: { leave_id: existingLeave.leave_id },
            data: {
              proof_file_content: leave.proof_content,
              proof_file_name: leave.proof_name,
              proof_file_type: leave.proof_type,
            },
          });
          leaveRequests.push(updatedLeave);
          console.log(
            `✅ Updated leave request ${existingLeave.leave_id} with proof file`
          );
        } else {
          leaveRequests.push(existingLeave);
          console.log(
            `📝 Leave request already exists with proof for ${leave.student.name} - skipping`
          );
        }
      } else {
        leaveRequests.push(existingLeave);
        console.log(
          `📝 Leave request already exists for ${leave.student.name} - skipping`
        );
      }
      continue;
    }

    const leaveRequest = await prisma.leaveRequest.create({
      data: {
        studAssi_id: leave.student.stud_Assistance_id,
        leave_type: leave.leave_type,
        start_Date: leave.start_date,
        end_date: leave.end_date,
        reason: leave.reason,
        isGranted: leave.isGranted,
        reviewed_by: leave.isGranted !== "PENDING" ? admin.admin_id : null,
        reviewed_at: leave.isGranted !== "PENDING" ? new Date() : null,
        proof_file_content: leave.proof_content || null,
        proof_file_name: leave.proof_name || null,
        proof_file_type: leave.proof_type || null,
      },
    });

    leaveRequests.push(leaveRequest);
    if (leave.proof_content) {
      console.log(
        `✅ Created leave request for ${leave.student.name} with proof file: ${leave.proof_name}`
      );
    }
  }

  console.log(`✅ Processed ${leaveRequests.length} leave requests`);

  // 8. Create library closures (only if they don't exist)
  console.log("Creating library closures (only if missing)...");
  const closures = [
    {
      loc_id: iCenter.location_id,
      closure_date: new Date(currentYear, currentMonth - 1, 5),
      closure_type: "MAINTENANCE",
      reason: "Scheduled maintenance",
      reviewed_by: admin.admin_id,
    },
    {
      loc_id: circular2.location_id,
      closure_date: new Date(currentYear, currentMonth - 1, 12),
      closure_type: "INSTITUTIONAL_STRIKE",
      reason: "Institutional strike",
      reviewed_by: admin.admin_id,
    },
  ];

  let closuresCreated = 0;
  let closuresSkipped = 0;

  for (const closure of closures) {
    // Check if closure already exists for this location and date
    const existingClosure = await prisma.libraryClosure.findFirst({
      where: {
        loc_id: closure.loc_id,
        closure_date: closure.closure_date,
      },
    });

    if (existingClosure) {
      closuresSkipped++;
      continue;
    }

    await prisma.libraryClosure.create({
      data: closure,
    });

    closuresCreated++;
  }

  console.log(
    `✅ Created ${closuresCreated} new library closures (skipped ${closuresSkipped} existing)`
  );

  // 9. Summary
  console.log("");
  console.log("🎉 Comprehensive seed completed successfully!");
  console.log("");
  console.log("📋 Summary:");
  console.log(`   - Admin: ${admin.email} (Password: admin123)`);
  console.log(`   - Locations: ${iCenter.name}, ${circular2.name}`);
  console.log(`   - Student Assistants: ${studentAssistants.length}`);

  console.log(`   - Leave Requests: ${leaveRequests.length}`);

  console.log(
    `   - Library Closures: ${closuresCreated} created (${closuresSkipped} skipped)`
  );
  console.log("");
  console.log("🔑 Login Credentials:");
  console.log(`   Admin: ${admin.email} / admin123`);
  studentsData.forEach((student, index) => {
    console.log(
      `   Student ${index + 1}: ${student.email} / ${student.password}`
    );
  });
}

main()
  .catch((e) => {
    console.error("❌ Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
