const { GoogleGenerativeAI } = require("@google/generative-ai");
require("dotenv").config();
const { getPublicHolidays } = require("../utils/holidayUtils");
const prisma = require("../config/prisma");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

function formatTime(timeStr) {
  const match = timeStr.match(/^([0-9]{1,2})h([0-9]{2})$/);
  if (!match) return null;
  const [_, hour, minute] = match;
  return `${hour.padStart(2, "0")}:${minute}`;
}

async function generateShiftSchedule(timetableData, location_id) {
  const currentMonth = new Date().toLocaleString("default", {
    month: "long",
    year: "numeric",
  });

  const publicHolidays = await getPublicHolidays();

  const prompt = `
You are a scheduling assistant. Based on the following student timetable data, generate a complete monthly shift schedule.

CURRENT CONTEXT:
- Current month: ${currentMonth}
- Public holidays this month: ${publicHolidays.join(", ")}

CONSTRAINTS:
- Maximum 19 hours per week per student
- No class conflicts (avoid assigning shifts that overlap with student class times)
- Minimum 4-hour shifts
- One shift per day per student
- Coverage required:
  • Monday–Thursday: 08h00–22h00
  • Friday: 08h00–17h00
  • Saturday: 09h00–17h00 (only twice per month per student)
  • Sunday: Closed (no shifts)
- Ensure at least one student is working in each location during all operational hours

SHIFT STRUCTURE (daily slots):
- Monday–Thursday:
  1. 08h00–12h00
  2. 12h00–16h00
  3. 16h00–22h00
- Friday:
  1. 08h00–12h00
  2. 12h00–16h00
- Saturday:
  1. 09h00–17h00 (only twice per month per student)
- Sunday and Public Holidays: No shifts assigned

SCHEDULING PRIORITY LOGIC:
1. Prioritize students who have FEWER class hours in the week when assigning shifts.
2. Avoid assigning a shift to a student if another student at the same location is free during that time.
3. If all students at a location have class conflicts during a slot, assign the shift to any available student (they can later exchange shifts via a separate function).
4. The system should ensure every operational time slot at every location has at least one student assigned.
5. Focus only on generating the full schedule — shift exchanges or conflict resolutions are handled separately.

OUTPUT FORMAT:
Generate the monthly schedule as a JSON array using this schema:
[
  {
    "date": "YYYY-MM-DD",
    "day": "Monday",
    "location_id": ${location_id},
    "studAssistance_id": 1,
    "shiftStart": "08h00",
    "shiftEnd": "12h00",
    "hours": 4,
    "isHoliday": false,
    "isLibraryClosure": false
  }
]

IMPORTANT:
- Use actual numeric IDs for location and student assistant (based on seeded data).
- Allocate shifts to all four student assistants fairly across the full month.
- Return ONLY valid JSON.
- Do NOT include any explanation, markdown, or extra text.
- The response must start with "[" and end with "]".


Timetable data:
${JSON.stringify(timetableData, null, 2)}
`;

  try {
    // Use Gemini 2.5 Pro as the primary model
    console.log("🔄 Using Gemini 2.5 Pro...");
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-pro" });
    const result = await model.generateContent(prompt);
    const response = await result.response;

    console.log("✅ Schedule generated successfully with Gemini 2.5 Pro");

    const scheduleJson = await response.text();
    console.log("📦 Raw Gemini JSON response:", scheduleJson);
    try {
      const jsonStart = scheduleJson.indexOf("[");
      const jsonEnd = scheduleJson.lastIndexOf("]") + 1;
      const cleanJson = scheduleJson.slice(jsonStart, jsonEnd);
      const scheduleArray = JSON.parse(cleanJson);
      console.log(scheduleArray); // log the schedule to see if it works
      return scheduleArray;
    } catch (parseError) {
      console.error(
        "❌ Failed to parse Gemini response as JSON:",
        parseError.message
      );
      throw new Error("Invalid JSON format returned by Gemini.");
    }
  } catch (error) {
    console.warn(
      "⚠️ Gemini 2.5 Pro failed, trying fallback models:",
      error.message
    );

    const fallbackModels = ["gemini-1.5-pro", "gemini-2.5-flash"];

    for (const modelName of fallbackModels) {
      try {
        console.log(`🔄 Trying fallback model: ${modelName}`);
        const fallbackModel = genAI.getGenerativeModel(
          { model: modelName },
          { apiVersion: "v1" }
        );
        const fallbackResult = await fallbackModel.generateContent(prompt);
        const fallbackResponse = await fallbackResult.response;
        const fallbackText = await fallbackResponse.text();

        const jsonStart = fallbackText.indexOf("[");
        const jsonEnd = fallbackText.lastIndexOf("]") + 1;
        const cleanJson = fallbackText.slice(jsonStart, jsonEnd);
        const scheduleArray = JSON.parse(cleanJson);
        return scheduleArray;
      } catch (fallbackError) {
        console.warn(
          `⚠️ Fallback model ${modelName} failed: ${fallbackError.message}`
        );
        continue;
      }
    }

    throw new Error(
      "❌ All Gemini models failed. Please check your API key and network connection."
    );
  }
}

async function saveTimetable(studentId, timetable) {
  if (!studentId || !Array.isArray(timetable) || timetable.length === 0) {
    throw new Error("Invalid student ID or timetable data.");
  }

  const studentExists = await prisma.studentAssistant.findUnique({
    where: { stud_Assistance_id: studentId },
  });

  if (!studentExists) {
    throw new Error("Student Assistant not found.");
  }

  const validDays = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const createdEntries = [];

  for (const entry of timetable) {
    const { day, start_time, end_time, module } = entry;

    if (!validDays.includes(day)) {
      throw new Error(`Invalid day: ${day}`);
    }

    if (!start_time || !end_time || start_time >= end_time) {
      throw new Error(`Invalid time range for module: ${module}`);
    }

    const newEntry = await prisma.timetable.create({
      data: {
        studAssi_id: studentId,
        day,
        start_time: new Date(`1970-01-01T${start_time}:00Z`),
        end_time: new Date(`1970-01-01T${end_time}:00Z`),
        module,
      },
    });

    createdEntries.push(newEntry);
  }

  return {
    message: `✅ ${createdEntries.length} timetable entries saved successfully.`,
    entries: createdEntries,
  };
}

async function saveGeneratedSchedule(scheduleArray, ADMIN_ID) {
  if (!Array.isArray(scheduleArray) || scheduleArray.length === 0) {
    throw new Error("Invalid or empty schedule data.");
  }

  const createdShifts = [];

  for (const entry of scheduleArray) {
    const {
      date,
      location_id,
      studAssistance_id,
      shiftStart,
      shiftEnd,
      isHoliday,
      isLibraryClosure,
    } = entry;

    const shiftDate = new Date(date);
    const formattedStart = formatTime(shiftStart);
    const formattedEnd = formatTime(shiftEnd);

    if (!formattedStart || !formattedEnd) continue;

    const startTime = new Date(`${date}T${formattedStart}:00`);
    const endTime = new Date(`${date}T${formattedEnd}:00`);

    if (
      startTime.toString() === "Invalid Date" ||
      endTime.toString() === "Invalid Date"
    )
      continue;

    const monthStart = new Date(
      shiftDate.getFullYear(),
      shiftDate.getMonth(),
      1
    );
    const monthEnd = new Date(
      shiftDate.getFullYear(),
      shiftDate.getMonth() + 1,
      0
    );

    let schedule = await prisma.schedule.findFirst({
      where: {
        studAssi_id: studAssistance_id,
        loc_id: location_id,
        month_start: monthStart,
        month_end: monthEnd,
      },
    });

    if (!schedule) {
      schedule = await prisma.schedule.create({
        data: {
          reviewed_by: ADMIN_ID,
          loc_id: location_id,
          studAssi_id: studAssistance_id,
          month_start: monthStart,
          month_end: monthEnd,
          is_generated: true,
        },
      });
    }

    const shift = await prisma.shift.create({
      data: {
        sched_id: schedule.schedule_id,
        studAssi_id: studAssistance_id,
        shift_date: shiftDate,
        start_time: startTime,
        end_time: endTime,
        shift_Status: "ACTIVE",
        is_holiday: isHoliday,
        is_library_closure: isLibraryClosure,
      },
    });

    createdShifts.push(shift);
  }

  return {
    message: `✅ ${createdShifts.length} shifts saved successfully.`,
    shifts: createdShifts,
  };
}
module.exports = {
  generateShiftSchedule,
  saveTimetable,
  saveGeneratedSchedule,
};
