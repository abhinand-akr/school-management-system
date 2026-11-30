const test = require("node:test");
const assert = require("node:assert/strict");
process.env.JWT_SECRET = "school-management-local-test-secret";
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
mongoose.set("bufferCommands", false);
// The suite tests HTTP authorization/validation without a database. Stub only
// the audit write so expected unauthenticated/unconnected tests stay quiet.
const AuditLog = require("../src/models/auditLog");
AuditLog.create = async () => ({ _id: "test-audit-entry" });
const Class = require("../src/models/class");
const Subject = require("../src/models/subject");
const StudyMaterial = require("../src/models/studyMaterial");
const Student = require("../src/models/student");
const Timetable = require("../src/models/timetable");
const app = require("../src/app");

function authHeader(role) {
  const token = jwt.sign(
    { userId: "507f1f77bcf86cd799439011", role },
    process.env.JWT_SECRET,
    { expiresIn: "5m" }
  );
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test("health endpoint reports the API is available", async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.match(body.message, /API is running/i);
});

test("audit logs require authentication", async () => {
  const response = await fetch(`${baseUrl}/api/audit-logs`);
  assert.equal(response.status, 401);
  const body = await response.json();
  assert.equal(body.success, false);
});

test("admin system settings require authentication", async () => {
  const response = await fetch(`${baseUrl}/api/admin/system/status`);
  assert.equal(response.status, 401);
  const body = await response.json();
  assert.equal(body.success, false);
});

test("AI endpoint requires authentication before provider use", async () => {
  const response = await fetch(`${baseUrl}/api/ai/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Test prompt" }),
  });
  assert.equal(response.status, 401);
});

test("unknown routes return a structured 404", async () => {
  const response = await fetch(`${baseUrl}/api/route-does-not-exist`);
  assert.equal(response.status, 404);
  const body = await response.json();
  assert.equal(body.success, false);
  assert.match(body.message, /Route not found/);
});


test("admin, principal, clerk, and HR can reach timetable creation validation", async () => {
  for (const role of ["admin", "principal", "clerk", "hr"]) {
    const response = await fetch(`${baseUrl}/api/timetable`, {
      method: "POST",
      headers: authHeader(role),
      body: JSON.stringify({}),
    });
    assert.equal(response.status, 400, `${role} should be allowed to create timetable entries`);
    const body = await response.json();
    assert.match(body.message, /Class, section, subject/i);
  }
});

test("roles outside school timetable management cannot create entries", async () => {
  for (const role of ["student", "teacher", "parent"]) {
    const response = await fetch(`${baseUrl}/api/timetable`, {
      method: "POST",
      headers: authHeader(role),
      body: JSON.stringify({}),
    });
    assert.equal(response.status, 403, `${role} must not create timetable entries`);
  }
});

test("weekly timetable API rejects more than five period columns", async () => {
  const response = await fetch(`${baseUrl}/api/timetable/bulk`, {
    method: "POST",
    headers: authHeader("principal"),
    body: JSON.stringify({
      classId: "507f1f77bcf86cd799439011",
      sectionId: "507f1f77bcf86cd799439012",
      periods: Array.from({ length: 6 }, (_, index) => ({
        startTime: `0${index + 8}:00`,
        endTime: `0${index + 8}:45`,
      })),
      slots: [],
    }),
  });
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.match(body.message, /no more than five periods/i);
});

test("single timetable entry cannot exceed five scheduled periods in a day", async () => {
  const originalClassFindById = Class.findById;
  const originalSubjectFindById = Subject.findById;
  const originalTimetableFindOne = Timetable.findOne;
  const originalTimetableCountDocuments = Timetable.countDocuments;
  const classId = "507f1f77bcf86cd799439021";
  const sectionId = "507f1f77bcf86cd799439022";
  const subjectId = "507f1f77bcf86cd799439023";

  Class.findById = async () => ({
    _id: classId,
    status: "active",
    academicYear: "2026-2027",
    sections: { id: () => ({ _id: sectionId, name: "A" }) },
  });
  Subject.findById = async () => ({
    _id: subjectId,
    status: "active",
    classId,
    sectionId,
    academicYear: "2026-2027",
  });
  Timetable.findOne = async () => null;
  Timetable.countDocuments = async (filter) => {
    assert.equal(String(filter.classId), classId);
    assert.equal(String(filter.sectionId), sectionId);
    assert.equal(filter.dayOfWeek, "Monday");
    assert.equal(filter.status, "scheduled");
    return 5;
  };

  try {
    const response = await fetch(`${baseUrl}/api/timetable`, {
      method: "POST",
      headers: authHeader("principal"),
      body: JSON.stringify({
        classId,
        sectionId,
        subjectId,
        dayOfWeek: "Monday",
        startTime: "16:00",
        endTime: "16:45",
      }),
    });
    assert.equal(response.status, 409);
    const body = await response.json();
    assert.match(body.message, /no more than five periods per day/i);
  } finally {
    Class.findById = originalClassFindById;
    Subject.findById = originalSubjectFindById;
    Timetable.findOne = originalTimetableFindOne;
    Timetable.countDocuments = originalTimetableCountDocuments;
  }
});

test("principal can reach program expense submission validation", async () => {
  const response = await fetch(`${baseUrl}/api/operations/expenses`, {
    method: "POST",
    headers: authHeader("principal"),
    body: JSON.stringify({}),
  });
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.match(body.message, /program or event name/i);
});

test("teacher and clerk can reach program expense submission validation", async () => {
  for (const role of ["teacher", "clerk"]) {
    const response = await fetch(`${baseUrl}/api/operations/expenses`, {
      method: "POST",
      headers: authHeader(role),
      body: JSON.stringify({}),
    });
    assert.equal(response.status, 400, `${role} should be allowed to submit a claim`);
  }
});

test("only HR can review program expenses", async () => {
  for (const role of ["admin", "principal", "teacher", "clerk", "student", "parent"]) {
    const response = await fetch(`${baseUrl}/api/operations/expenses/not-an-id/review`, {
      method: "PATCH",
      headers: authHeader(role),
      body: JSON.stringify({ status: "approved" }),
    });
    assert.equal(response.status, 403, `${role} must not approve or reject an expense`);
  }

  const hrResponse = await fetch(`${baseUrl}/api/operations/expenses/not-an-id/review`, {
    method: "PATCH",
    headers: authHeader("hr"),
    body: JSON.stringify({ status: "approved" }),
  });
  assert.equal(hrResponse.status, 400);
  const body = await hrResponse.json();
  assert.match(body.message, /Invalid expense claim ID/i);
});

test("only Principal and Admin can read student progress cards", async () => {
  const clerkResponse = await fetch(`${baseUrl}/api/students/not-an-id/progress-card`, {
    headers: authHeader("clerk"),
  });
  assert.equal(clerkResponse.status, 403);

  const principalResponse = await fetch(`${baseUrl}/api/students/not-an-id/progress-card`, {
    headers: authHeader("principal"),
  });
  assert.equal(principalResponse.status, 400);
});

test("principal can reach teacher-management input validation", async () => {
  const response = await fetch(`${baseUrl}/api/operations/teachers`, {
    method: "POST",
    headers: authHeader("principal"),
    body: JSON.stringify({}),
  });
  assert.equal(response.status, 400);
});

test("clerk can create subjects but cannot create teacher accounts", async () => {
  const subjectResponse = await fetch(`${baseUrl}/api/subjects`, {
    method: "POST",
    headers: authHeader("clerk"),
    body: JSON.stringify({}),
  });
  assert.equal(subjectResponse.status, 400, "clerk should reach subject validation");

  const teacherResponse = await fetch(`${baseUrl}/api/operations/teachers`, {
    method: "POST",
    headers: authHeader("clerk"),
    body: JSON.stringify({}),
  });
  assert.equal(teacherResponse.status, 403, "clerk must not create teacher accounts");
});

test("teachers and principals can create study materials, while students and parents cannot", async () => {
  for (const role of ["teacher", "principal"]) {
    const response = await fetch(`${baseUrl}/api/study-materials`, {
      method: "POST",
      headers: authHeader(role),
      body: JSON.stringify({}),
    });
    assert.equal(response.status, 400, `${role} should reach material validation`);
  }

  for (const role of ["student", "parent"]) {
    const response = await fetch(`${baseUrl}/api/study-materials`, {
      method: "POST",
      headers: authHeader(role),
      body: JSON.stringify({}),
    });
    assert.equal(response.status, 403, `${role} must not upload materials`);
  }
});

test("parents can request material details and downloads but cannot manage publication", async () => {
  const detailsResponse = await fetch(
    `${baseUrl}/api/study-materials/not-an-id`,
    { headers: authHeader("parent") }
  );
  assert.equal(detailsResponse.status, 400);

  const downloadResponse = await fetch(
    `${baseUrl}/api/study-materials/not-an-id/download`,
    { headers: authHeader("parent") }
  );
  assert.equal(downloadResponse.status, 400);

  const statusResponse = await fetch(
    `${baseUrl}/api/study-materials/not-an-id/status`,
    {
      method: "PATCH",
      headers: authHeader("parent"),
      body: JSON.stringify({ status: "published" }),
    }
  );
  assert.equal(statusResponse.status, 403);
});

test("study material uploads reject unsupported attachment types", async () => {
  const response = await fetch(`${baseUrl}/api/study-materials`, {
    method: "POST",
    headers: authHeader("principal"),
    body: JSON.stringify({
      title: "Unsupported file",
      resourceType: "image",
      fileName: "resource.svg",
      mimeType: "image/svg+xml",
      fileData: "data:image/svg+xml;base64,PHN2Zz4=",
      classId: "507f1f77bcf86cd799439011",
      sectionId: "507f1f77bcf86cd799439012",
      subjectId: "507f1f77bcf86cd799439013",
    }),
  });
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.match(body.message, /supported file/i);
});

test("parent study material listings are scoped to linked children and published resources", async () => {
  const originalStudentFind = Student.find;
  const originalStudyMaterialFind = StudyMaterial.find;
  const classId = "507f1f77bcf86cd799439021";
  const sectionId = "507f1f77bcf86cd799439022";
  let capturedFilter;

  Student.find = () => ({
    select() {
      return this;
    },
    lean: async () => [{ classId, sectionId }],
  });
  StudyMaterial.find = (filter) => {
    capturedFilter = filter;
    return {
      populate() {
        return this;
      },
      sort: async () => [],
    };
  };

  try {
    const response = await fetch(`${baseUrl}/api/study-materials`, {
      headers: authHeader("parent"),
    });
    assert.equal(response.status, 200);
    assert.equal(capturedFilter.status, "published");
    assert.deepEqual(capturedFilter.$or, [{ classId, sectionId }]);
  } finally {
    Student.find = originalStudentFind;
    StudyMaterial.find = originalStudyMaterialFind;
  }
});

test("parents can download published material only for a linked child", async () => {
  const originalStudentFindOne = Student.findOne;
  const originalStudyMaterialFindById = StudyMaterial.findById;
  const classId = "507f1f77bcf86cd799439021";
  const sectionId = "507f1f77bcf86cd799439022";
  const material = {
    status: "published",
    classId,
    sectionId,
    fileData: "data:application/pdf;base64,AQID",
    fileName: "lesson.pdf",
    mimeType: "application/pdf",
  };
  const materialQuery = {
    select() {
      return this;
    },
    populate() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(material).then(resolve, reject);
    },
  };

  StudyMaterial.findById = () => materialQuery;
  Student.findOne = () => ({
    select: async () => ({ _id: "linked-child" }),
  });

  try {
    const allowedResponse = await fetch(
      `${baseUrl}/api/study-materials/507f1f77bcf86cd799439099/download`,
      { headers: authHeader("parent") }
    );
    assert.equal(allowedResponse.status, 200);
    assert.deepEqual(
      Array.from(new Uint8Array(await allowedResponse.arrayBuffer())),
      [1, 2, 3]
    );

    Student.findOne = () => ({
      select: async () => null,
    });
    const deniedResponse = await fetch(
      `${baseUrl}/api/study-materials/507f1f77bcf86cd799439099/download`,
      { headers: authHeader("parent") }
    );
    assert.equal(deniedResponse.status, 403);
  } finally {
    Student.findOne = originalStudentFindOne;
    StudyMaterial.findById = originalStudyMaterialFindById;
  }
});
