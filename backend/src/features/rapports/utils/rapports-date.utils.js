export function formatDateToDb(dateString) {
  const [day, month, year] = String(dateString || "").split("/");
  return `${year}-${month}-${day}`;
}

export function formatRapportDate(value) {
  if (!value) {
    return "";
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    return String(value).split("-").reverse().join("/");
  }

  return String(value);
}

export function addDays(date, days) {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
}
