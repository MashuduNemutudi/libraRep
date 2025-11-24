const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Starting simplified database seed...");

  // 1. Create Administrators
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
      update: { password: adminPassword },
      create: { email: campus.email, password: adminPassword, role: "ADMIN" },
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

  // 2. Create two locations linked to admin_id = 5
  console.log("Creating/updating locations (iCenter and iCentre2)...");

  const iCenter = await prisma.location.upsert({
    where: { location_id: 1 },
    update: { name: "iCenter", admin_id: admin.admin_id },
    create: { location_id: 1, name: "iCenter", admin_id: admin.admin_id },
  });

  const iCentre2 = await prisma.location.upsert({
    where: { location_id: 2 },
    update: { name: "iCentre2", admin_id: admin.admin_id },
    create: { location_id: 2, name: "iCentre2", admin_id: admin.admin_id },
  });

  console.log(
    `✅ Locations created/updated: ${iCenter.name} (ID: ${iCenter.location_id}), ${iCentre2.name} (ID: ${iCentre2.location_id})`
  );

  // 3. Create Student Assistants
  console.log("Creating student assistants...");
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
      location_id: iCentre2.location_id,
    },
    {
      name: "Shauntel Mtshweni",
      email: "223914926@tut4life.ac.za",
      password: "shauntel123",
      phone: "0823456799",
      location_id: iCenter.location_id,
    },
  ];

  for (const studentData of studentsData) {
    const hashedPassword = await bcrypt.hash(studentData.password, 12);

    const user = await prisma.user.upsert({
      where: { email: studentData.email },
      update: { password: hashedPassword },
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
        campus: admin.campus,
      },
      create: {
        user_id: user.user_id,
        createdBy: admin.admin_id,
        location_id: studentData.location_id,
        name: studentData.name,
        phone: studentData.phone,
        campus: admin.campus,
      },
    });

    console.log(
      `✅ Student created: ${student.name} (ID: ${student.stud_Assistance_id})`
    );
  }

  console.log("🎉 Seed completed successfully!");
  console.log(`Admin: ${admin.email} / admin123`);
  studentsData.forEach((student, index) => {
    console.log(`Student ${index + 1}: ${student.email} / ${student.password}`);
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
