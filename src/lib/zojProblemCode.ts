export function normalizeZojProblemCode(value: string) {
  return value.replace(/[a-z]/g, (letter) => letter.toUpperCase());
}

export function isValidZojProblemCode(value: string) {
  return /^[A-Z0-9]{1,16}$/.test(value);
}
