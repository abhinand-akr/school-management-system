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
