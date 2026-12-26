export function passwordRequirements(value: string) {
  return {
    length: Array.from(value).length >= 12,
    uppercase: /\p{Lu}/u.test(value),
    number: /\p{Nd}/u.test(value),
    symbol: /[\p{P}\p{S}]/u.test(value)
  };
}

export function isValidNewPassword(value: string): boolean {
  return Object.values(passwordRequirements(value)).every(Boolean);
}
