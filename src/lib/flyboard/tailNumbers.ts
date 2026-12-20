const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const ALL_CHARACTERS = `${LETTERS}0123456789`;
const SUFFIX_SIZE = 601;
const BUCKET_4_SIZE = 35;
const BUCKET_3_SIZE = 10 * BUCKET_4_SIZE + SUFFIX_SIZE;
const BUCKET_2_SIZE = 10 * BUCKET_3_SIZE + SUFFIX_SIZE;
const BUCKET_1_SIZE = 10 * BUCKET_2_SIZE + SUFFIX_SIZE;
const US_BASE = 0xa00000;
const US_MAX = 0xadf7c7;

export const US_REGISTRATION_PATTERN = /^N[1-9](?:[0-9]{0,4}|[0-9]{0,3}[A-HJ-NP-Z]|[0-9]{0,2}[A-HJ-NP-Z]{2})$/;

export function normalizeUSRegistration(value: string): string {
  return value.trim().toUpperCase().replace(/^N-/, "N");
}

export function isValidUSRegistration(value: string): boolean {
  return US_REGISTRATION_PATTERN.test(normalizeUSRegistration(value));
}

export function parseCommaSeparatedUSRegistrations(value: string): string[] {
  const registrations = value.split(",").map(normalizeUSRegistration).filter(Boolean);
  for (const registration of registrations) {
    if (!isValidUSRegistration(registration)) {
      throw new Error(`${registration} doesn’t look like a US registration.`);
    }
  }
  return [...new Set(registrations)];
}

function suffixOffset(suffix: string): number {
  if (!suffix) return 0;
  const first = LETTERS.indexOf(suffix[0]);
  if (first < 0) throw new Error("Invalid suffix");
  let count = 25 * first + 1;
  if (suffix.length === 2) {
    const second = LETTERS.indexOf(suffix[1]);
    if (second < 0) throw new Error("Invalid suffix");
    count += second + 1;
  }
  return count;
}

/** Convert a valid US N-number to its allocated 24-bit transponder address. */
export function usRegistrationToIcao24(value: string): string {
  const registration = normalizeUSRegistration(value);
  if (!isValidUSRegistration(registration)) {
    throw new Error("That doesn’t look like a US registration.");
  }

  const rest = registration.slice(1);
  let count = 1;

  for (let i = 0; i < rest.length; i += 1) {
    const character = rest[i];
    if (i === 4) {
      count += ALL_CHARACTERS.indexOf(character) + 1;
      break;
    }
    if (LETTERS.includes(character)) {
      count += suffixOffset(rest.slice(i));
      break;
    }

    const digit = Number(character);
    if (i === 0) count += (digit - 1) * BUCKET_1_SIZE;
    else if (i === 1) count += digit * BUCKET_2_SIZE + SUFFIX_SIZE;
    else if (i === 2) count += digit * BUCKET_3_SIZE + SUFFIX_SIZE;
    else if (i === 3) count += digit * BUCKET_4_SIZE + SUFFIX_SIZE;
  }

  const icao = US_BASE + count;
  if (icao > US_MAX) throw new Error("Registration is outside the US allocation.");
  return icao.toString(16).padStart(6, "0");
}
