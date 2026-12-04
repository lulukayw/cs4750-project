// Phone numbers are stored as 10 bare digits, e.g. 4345550101.

// Turn whatever the user typed into the stored form: keep the digits and drop
// a leading US country code 1. Returns null unless exactly 10 digits remain.
export function normalizePhone(input) {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  return digits.length === 10 ? digits : null;
}

// Display a phone number as (xxx) xxx-xxxx. Values that are not a US number
// (older data saved before numbers were normalized) are shown as stored.
export function formatPhone(phone) {
  const digits = normalizePhone(phone);
  if (!digits) return phone;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}
