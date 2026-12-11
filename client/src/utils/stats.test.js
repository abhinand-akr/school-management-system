import test from "node:test";
import assert from "node:assert/strict";
import {
  countPendingAssignments,
  getAttendanceBreakdown,
  getAttendanceRate,
  getOutstandingFeeBalance,
  groupSubmissionsByAssignment,
  groupResultsBySubject,
  groupSubjectsByClass,
} from "./stats.js";

test("attendance rate prefers the reported value and clamps it to a valid range", () => {
  assert.equal(getAttendanceRate({ percentage: 85.26, present: 2, total: 3 }), 85.3);
  assert.equal(getAttendanceRate({ percentage: 120 }), 100);
  assert.equal(getAttendanceRate({ percentage: -5 }), 0);
  assert.equal(getAttendanceRate(null), 0);
});

test("attendance rate derives a weighted value when no percentage is supplied", () => {
  assert.equal(getAttendanceRate({ present: 7, half_day: 2, totalClasses: 10 }), 80);
  assert.equal(getAttendanceRate({ percentage: null, present: 4, total: 5 }), 80);
  assert.equal(getAttendanceRate({ present: 4, total: 0 }), 0);
});

test("attendance breakdown keeps its categories and ignores invalid counts", () => {
  assert.deepEqual(
    getAttendanceBreakdown({ present: 2, absent: 0, late: "1", excused: "invalid" }),
    [
      { key: "present", label: "Present", value: 2 },
      { key: "absent", label: "Absent", value: 0 },
      { key: "late", label: "Late", value: 1 },
      { key: "excused", label: "Excused", value: 0 },
      { key: "half_day", label: "Half-day", value: 0 },
    ]
  );
  assert.equal(getAttendanceBreakdown(null)[0].value, 0);
});

test("pending assignments count only pending submission states", () => {
  assert.equal(
    countPendingAssignments([
      { submissionStatus: "pending" },
      { submissionStatus: "submitted" },
      { status: "PENDING" },
    ]),
    2
  );
  assert.equal(countPendingAssignments(null), 0);
});

test("subject results are aggregated as weighted percentages", () => {
  assert.deepEqual(
    groupResultsBySubject([
      { marksObtained: 8, examId: { totalMarks: 10, subjectId: { name: "Math" } } },
      { marksObtained: 18, examId: { totalMarks: 20, subjectId: { name: "Math" } } },
      { marksObtained: 7, examId: { totalMarks: 10, subjectId: { name: "Science" } } },
      { marksObtained: 5, examId: { totalMarks: 0, subjectId: { name: "Invalid" } } },
    ]),
    [
      { name: "Math", value: 86.7 },
      { name: "Science", value: 70 },
    ]
  );
});

test("outstanding fees use the summary or derive the remaining balances", () => {
  assert.equal(getOutstandingFeeBalance({ feeSummary: { balance: 150 } }), 150);
  assert.equal(
    getOutstandingFeeBalance({
      feeSummary: { balance: null },
      fees: [{ amount: 100, paidAmount: 25 }],
    }),
    75
  );
  assert.equal(
    getOutstandingFeeBalance({
      fees: [
        { amount: 100, paidAmount: 25 },
        { amount: 50, paidAmount: 60 },
      ],
    }),
    75
  );
});

test("pending submissions are grouped by their assignment", () => {
  assert.deepEqual(
    groupSubmissionsByAssignment([
      { assignmentId: { _id: "a1", title: "Fractions" } },
      { assignmentId: { _id: "a1", title: "Fractions" } },
      { assignmentId: { _id: "a2", title: "Reading" } },
      { assignmentId: "a3" },
    ]),
    [
      { name: "Fractions", value: 2 },
      { name: "Reading", value: 1 },
      { name: "Assignment", value: 1 },
    ]
  );
  assert.deepEqual(groupSubmissionsByAssignment(null), []);
});

test("subjects are grouped by class", () => {
  assert.deepEqual(
    groupSubjectsByClass([
      { className: "Class 7" },
      { className: "Class 7" },
      { className: "Class 8" },
      {},
    ]),
    [
      { name: "Class 7", value: 2 },
      { name: "Class 8", value: 1 },
      { name: "Unknown class", value: 1 },
    ]
  );
  assert.deepEqual(groupSubjectsByClass(null), []);
});
