export function normalizePhone(value: string) {
  let phone = value.trim().replace(/[\s()-]/g, "");
  if (/^1\d{10}$/.test(phone)) phone = `+86${phone}`;
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : null;
}
