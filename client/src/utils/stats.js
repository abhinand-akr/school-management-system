export function countByStatus(records = [], statusKey = "status") {
  const counts = {};
  records.forEach((r) => {
    const val = String(r[statusKey] || "unknown").toLowerCase();
    counts[val] = (counts[val] || 0) + 1;
  });
  return Object.entries(counts).map(([name, value]) => ({ name, value }));
}

export function groupFeesByMonth(fees = []) {
  const months = {};
  fees.forEach((f) => {
    const dateStr = f.createdAt || f.dueDate || f.date;
    const month = dateStr ? new Date(dateStr).toLocaleString("en-US", { month: "short" }) : "Recent";
    months[month] = (months[month] || 0) + Number(f.amount || f.totalAmount || 0);
  });
  return Object.entries(months).map(([name, value]) => ({ name, value }));
}

export function calculateAttendanceStats(attendanceRecords = []) {
  let present = 0, absent = 0, late = 0, excused = 0, half_day = 0;
  attendanceRecords.forEach((r) => {
    const st = String(r.status || "").toLowerCase();
    if (st === "present") present++;
    else if (st === "absent") absent++;
    else if (st === "late") late++;
    else if (st === "excused") excused++;
    else if (st === "half_day" || st === "half-day") half_day++;
  });
  const total = present + absent + late + excused + half_day || 1;
  const percentage = Number(((present + half_day * 0.5) / total) * 100).toFixed(1);
  return {
    percentage,
    breakdown: [
      { name: "Present", value: present },
      { name: "Absent", value: absent },
      { name: "Late", value: late },
      { name: "Excused", value: excused },
      { name: "Half-day", value: half_day },
    ].filter((item) => item.value > 0),
  };
}

function toNonNegativeNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
}

export function getAttendanceRate(attendance = {}) {
  attendance = attendance || {};
  const hasReportedRate =
    attendance.percentage !== null &&
    attendance.percentage !== undefined &&
    attendance.percentage !== "";
  const reportedRate = hasReportedRate ? Number(attendance.percentage) : NaN;
  if (hasReportedRate && Number.isFinite(reportedRate)) {
    return Math.round(Math.max(0, Math.min(100, reportedRate)) * 10) / 10;
  }

  const total = toNonNegativeNumber(attendance.totalClasses ?? attendance.total);
  if (total === 0) return 0;

  const attended =
    toNonNegativeNumber(attendance.present) +
    toNonNegativeNumber(attendance.half_day) * 0.5;

  return Math.round(Math.min(100, (attended / total) * 100) * 10) / 10;
}

export function getAttendanceBreakdown(attendance = {}) {
  attendance = attendance || {};
  return [
    { key: "present", label: "Present", value: toNonNegativeNumber(attendance.present) },
    { key: "absent", label: "Absent", value: toNonNegativeNumber(attendance.absent) },
    { key: "late", label: "Late", value: toNonNegativeNumber(attendance.late) },
    { key: "excused", label: "Excused", value: toNonNegativeNumber(attendance.excused) },
    { key: "half_day", label: "Half-day", value: toNonNegativeNumber(attendance.half_day) },
  ];
}

export function countPendingAssignments(assignments = []) {
  if (!Array.isArray(assignments)) return 0;

  return assignments.filter((assignment) => {
    const status = assignment?.submissionStatus || assignment?.status;
    return String(status || "").toLowerCase() === "pending";
  }).length;
}

export function groupResultsBySubject(results = []) {
  if (!Array.isArray(results)) return [];

  const subjects = new Map();
  for (const result of results) {
    const score = Number(result?.marksObtained);
    const maximum = Number(result?.examId?.totalMarks);
    if (!Number.isFinite(score) || !Number.isFinite(maximum) || maximum <= 0) {
      continue;
    }

    const name = result.examId?.subjectId?.name || "Other";
    const subject = subjects.get(name) || { name, score: 0, maximum: 0 };
    subject.score += Math.max(0, score);
    subject.maximum += maximum;
    subjects.set(name, subject);
  }

  return Array.from(subjects.values(), ({ name, score, maximum }) => ({
    name,
    value: Math.round(Math.min(100, (score / maximum) * 100) * 10) / 10,
  }));
}

export function getOutstandingFeeBalance(child = {}) {
  const rawReportedBalance = child?.feeSummary?.balance;
  const reportedBalance = Number(rawReportedBalance);
  if (
    rawReportedBalance !== null &&
    rawReportedBalance !== undefined &&
    rawReportedBalance !== "" &&
    Number.isFinite(reportedBalance)
  ) {
    return toNonNegativeNumber(reportedBalance);
  }

  if (!Array.isArray(child?.fees)) return 0;

  return child.fees.reduce((balance, fee) => {
    const feeBalance = Number(fee?.balanceAmount);
    if (Number.isFinite(feeBalance)) return balance + Math.max(0, feeBalance);

    return (
      balance +
      Math.max(
        0,
        toNonNegativeNumber(fee?.amount) -
          toNonNegativeNumber(fee?.paidAmount)
      )
    );
  }, 0);
}

export function groupSubmissionsByAssignment(submissions = []) {
  if (!Array.isArray(submissions)) return [];

  const assignments = new Map();
  for (const submission of submissions) {
    const assignment = submission?.assignmentId;
    const assignmentId =
      typeof assignment === "object" ? assignment?._id : assignment;
    const key = String(assignmentId || assignment?.title || "unknown");
    const current = assignments.get(key) || {
      name: assignment?.title || "Assignment",
      value: 0,
    };
    current.value += 1;
    assignments.set(key, current);
  }

  return Array.from(assignments.values());
}

export function groupSubjectsByClass(subjects = []) {
  if (!Array.isArray(subjects)) return [];

  const classes = new Map();
  for (const subject of subjects) {
    const name = subject?.className || "Unknown class";
    classes.set(name, (classes.get(name) || 0) + 1);
  }

  return Array.from(classes, ([name, value]) => ({ name, value }));
}
