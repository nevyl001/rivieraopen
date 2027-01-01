const yearFormatter = new Intl.DateTimeFormat("es-MX", {
  timeZone: "America/Mexico_City",
  year: "numeric",
});

export function mexicoYear(date = new Date()): string {
  return yearFormatter.format(date);
}
