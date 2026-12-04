// Display a phone number as (xxx) xxx-xxxx when it is a US number:
// 10 digits, or 11 digits starting with the country code 1.
// Anything else (international, extensions) is shown as stored.
// Display only: the stored value is still what the API expects.
export function formatPhone(phone) {
  const digits = phone.replace(/\D/g, '');
  const us = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  if (us.length !== 10) return phone;
  return `(${us.slice(0, 3)}) ${us.slice(3, 6)}-${us.slice(6)}`;
}
