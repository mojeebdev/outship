// Country from a GitHub profile's free-text location (spec §4.3, DECISIONS.md).
// Only when it maps confidently: a country name or common alias, a flag emoji,
// or a city on a short list of big, unambiguous ones. Two-letter codes are
// ignored (CA, IN, DE are also US states), so are names that are also other
// places (Georgia), and anything that points at two countries gives nothing.
// No guessing: no country is better than a wrong one.

import { COUNTRIES } from "./countries-data";

export type Country = { code: string; name: string };

const NAMES = new Map(COUNTRIES.map(([code, name]) => [code, name]));

/** Country names that are also common places elsewhere, so never enough on their own. */
const AMBIGUOUS = new Set(["georgia", "jersey", "guinea", "chad", "jordan", "niger"]);

const ALIASES: Record<string, string> = {
  usa: "US", "u s a": "US", "u s": "US", "united states of america": "US", america: "US", "the united states": "US",
  uk: "GB", "u k": "GB", "great britain": "GB", britain: "GB", england: "GB", scotland: "GB", wales: "GB", "northern ireland": "GB",
  uae: "AE", "the netherlands": "NL", holland: "NL", "south africa": "ZA", "democratic republic of the congo": "CD", "dr congo": "CD", drc: "CD",
  "republic of the congo": "CG", "ivory coast": "CI", "cote divoire": "CI", "cote d'ivoire": "CI", turkiye: "TR", "czech republic": "CZ",
  "republic of korea": "KR", korea: "KR", "russian federation": "RU", "viet nam": "VN", burma: "MM", "the gambia": "GM", eswatini: "SZ", swaziland: "SZ",
  "cabo verde": "CV", "timor leste": "TL", "east timor": "TL", "people's republic of china": "CN", prc: "CN", "mainland china": "CN",
};

/** Big cities that point at one country with near certainty. */
const CITIES: Record<string, string> = {
  // Africa
  lagos: "NG", abuja: "NG", ibadan: "NG", "port harcourt": "NG", "benin city": "NG", ilorin: "NG", enugu: "NG", kano: "NG", "abeokuta": "NG", "uyo": "NG", "akure": "NG", "osogbo": "NG",
  accra: "GH", kumasi: "GH", nairobi: "KE", mombasa: "KE", kampala: "UG", kigali: "RW", "addis ababa": "ET", "dar es salaam": "TZ", arusha: "TZ",
  johannesburg: "ZA", "cape town": "ZA", durban: "ZA", pretoria: "ZA", cairo: "EG", alexandria: "EG", casablanca: "MA", rabat: "MA", tunis: "TN", algiers: "DZ",
  dakar: "SN", abidjan: "CI", douala: "CM", yaounde: "CM", lusaka: "ZM", harare: "ZW", kinshasa: "CD", luanda: "AO", maputo: "MZ",
  // Americas
  "new york": "US", nyc: "US", "new york city": "US", "san francisco": "US", sf: "US", "bay area": "US", "san francisco bay area": "US", "silicon valley": "US",
  seattle: "US", austin: "US", boston: "US", "los angeles": "US", chicago: "US", denver: "US", atlanta: "US", miami: "US", "washington dc": "US", "washington d c": "US",
  "san jose": "US", "palo alto": "US", "mountain view": "US", oakland: "US", brooklyn: "US", portland: "US", california: "US", texas: "US", florida: "US", "new jersey": "US",
  toronto: "CA", vancouver: "CA", montreal: "CA", ottawa: "CA", calgary: "CA", waterloo: "CA",
  "sao paulo": "BR", "rio de janeiro": "BR", "belo horizonte": "BR", "buenos aires": "AR", "mexico city": "MX", cdmx: "MX", guadalajara: "MX", monterrey: "MX",
  bogota: "CO", medellin: "CO", santiago: "CL", lima: "PE", montevideo: "UY",
  // Europe
  london: "GB", manchester: "GB", edinburgh: "GB", glasgow: "GB", bristol: "GB", cambridge: "GB", oxford: "GB", birmingham: "GB",
  berlin: "DE", munich: "DE", "munchen": "DE", hamburg: "DE", frankfurt: "DE", cologne: "DE", paris: "FR", lyon: "FR", madrid: "ES", barcelona: "ES",
  lisbon: "PT", porto: "PT", amsterdam: "NL", rotterdam: "NL", brussels: "BE", zurich: "CH", geneva: "CH", vienna: "AT", milan: "IT", rome: "IT",
  stockholm: "SE", oslo: "NO", copenhagen: "DK", helsinki: "FI", dublin: "IE", warsaw: "PL", krakow: "PL", prague: "CZ", budapest: "HU",
  bucharest: "RO", kyiv: "UA", kiev: "UA", istanbul: "TR", ankara: "TR", athens: "GR", moscow: "RU", "saint petersburg": "RU", tallinn: "EE",
  // Asia and Oceania
  bangalore: "IN", bengaluru: "IN", mumbai: "IN", delhi: "IN", "new delhi": "IN", hyderabad: "IN", pune: "IN", chennai: "IN", kolkata: "IN", noida: "IN", gurgaon: "IN", gurugram: "IN",
  beijing: "CN", shanghai: "CN", shenzhen: "CN", hangzhou: "CN", guangzhou: "CN", chengdu: "CN", tokyo: "JP", osaka: "JP", kyoto: "JP", seoul: "KR", busan: "KR",
  taipei: "TW", singapore: "SG", jakarta: "ID", bandung: "ID", manila: "PH", "ho chi minh city": "VN", hanoi: "VN", bangkok: "TH", "kuala lumpur": "MY",
  dhaka: "BD", karachi: "PK", lahore: "PK", islamabad: "PK", colombo: "LK", kathmandu: "NP", dubai: "AE", "abu dhabi": "AE", riyadh: "SA", doha: "QA",
  "tel aviv": "IL", tehran: "IR", sydney: "AU", melbourne: "AU", brisbane: "AU", perth: "AU", auckland: "NZ", wellington: "NZ",
};

function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\./g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

let index: Map<string, string> | null = null;
function names(): Map<string, string> {
  if (index) return index;
  index = new Map();
  for (const [code, name] of COUNTRIES) {
    const key = normalize(name);
    if (!AMBIGUOUS.has(key)) index.set(key, code);
  }
  for (const [alias, code] of Object.entries(ALIASES)) index.set(normalize(alias), code);
  return index;
}

/** Regional-indicator flag emoji ("🇳🇬") to codes. */
function flags(value: string): string[] {
  const codes: string[] = [];
  const points = [...value].map((char) => char.codePointAt(0) ?? 0);
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i], points[i + 1]];
    if (a >= 0x1f1e6 && a <= 0x1f1ff && b >= 0x1f1e6 && b <= 0x1f1ff) {
      codes.push(String.fromCharCode(a - 0x1f1e6 + 65, b - 0x1f1e6 + 65));
      i++;
    }
  }
  return codes;
}

export function countryFromLocation(location: string | null | undefined): Country | null {
  if (!location || location.length > 120) return null;
  const found = new Set<string>(flags(location).filter((code) => NAMES.has(code)));
  const lookup = names();
  for (const part of location.split(/[,;|/()·•]+|\s[-–—]\s/)) {
    const token = normalize(part.replace(/\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]/gu, ""));
    if (!token) continue;
    const direct = lookup.get(token) ?? CITIES[token];
    if (direct) {
      found.add(direct);
      continue;
    }
    // "Lagos Nigeria", "Berlin Germany": a country name at the end of a part.
    const words = token.split(" ");
    for (let start = 1; start < words.length; start++) {
      const tail = words.slice(start).join(" ");
      const code = lookup.get(tail);
      if (code) {
        found.add(code);
        break;
      }
    }
  }
  if (found.size !== 1) return null;
  const code = [...found][0];
  return { code, name: NAMES.get(code) ?? code };
}

export function countryName(code: string): string | null {
  return NAMES.get(code.toUpperCase()) ?? null;
}
