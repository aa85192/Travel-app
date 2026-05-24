import { getAuthHash } from '../components/PasswordGate';

export interface FlightPassenger {
  name: string;
  carryOn: string;
  checked: string;
}

export interface FlightTemplate {
  airline: string;
  cabin: string;
  direction: string;
  from: { code: string; name: string };
  to: { code: string; name: string };
  departure: string;
  arrival: string;
  duration: string;
}

export interface Flight extends FlightTemplate {
  id: string;
  flightNumber: string;
  date: string;
  passengers?: FlightPassenger[];
}

const CINDY_HASH =
  'c47d6edb98152fe87bdd671364e75a8cd6d911e6b7428fa656ab834a6d3ad411';

export const FLIGHT_TEMPLATES: Record<string, FlightTemplate> = {
  BX796: {
    airline: 'Air Busan',
    cabin: '經濟艙',
    direction: '去程',
    from: { code: 'KHH', name: '高雄國際機場' },
    to: { code: 'PUS', name: '金海國際機場' },
    departure: '14:15',
    arrival: '17:55',
    duration: '2h 40m',
  },
  '7C6255': {
    airline: 'Jeju Air',
    cabin: '經濟艙',
    direction: '回程',
    from: { code: 'PUS', name: '金海國際機場' },
    to: { code: 'KHH', name: '高雄國際機場' },
    departure: '14:15',
    arrival: '16:00',
    duration: '2h 45m',
  },
};

const CINDY_DEFAULT_FLIGHTS: Flight[] = [
  {
    id: 'cindy-bx796',
    flightNumber: 'BX796',
    date: '2026.06.05',
    ...FLIGHT_TEMPLATES.BX796,
    passengers: [
      { name: 'YU-HSIN LIANG', carryOn: '10 kg', checked: '15 kg' },
      { name: 'YU-XIN LO', carryOn: '10 kg', checked: '15 kg' },
    ],
  },
  {
    id: 'cindy-7c6255',
    flightNumber: '7C6255',
    date: '2026.06.09',
    ...FLIGHT_TEMPLATES['7C6255'],
    passengers: [
      { name: 'YU-HSIN LIANG', carryOn: '10 kg', checked: '15 kg' },
      { name: 'YU-XIN LO', carryOn: '10 kg', checked: '15 kg' },
    ],
  },
];

function storageKey(): string {
  const hash = getAuthHash();
  return hash
    ? `milktea-flights-${hash.slice(0, 16)}`
    : 'milktea-flights-default';
}

export function loadFlights(): Flight[] {
  try {
    const raw = localStorage.getItem(storageKey());
    if (raw) return JSON.parse(raw) as Flight[];
    if (getAuthHash() === CINDY_HASH) {
      saveFlights(CINDY_DEFAULT_FLIGHTS);
      return CINDY_DEFAULT_FLIGHTS;
    }
    return [];
  } catch {
    return [];
  }
}

export function saveFlights(flights: Flight[]): void {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(flights));
  } catch {
    /* ignore quota errors */
  }
}

/** 將 'YYYY-MM-DD' 或 'YYYY.MM.DD' 統一格式成顯示用 'YYYY.MM.DD' */
export function formatFlightDate(input: string): string | null {
  const m = input.trim().match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/);
  if (!m) return null;
  const [, y, mo, d] = m;
  return `${y}.${mo.padStart(2, '0')}.${d.padStart(2, '0')}`;
}

/** 嘗試以代碼 + 日期建立新班機；代碼不在註冊表時回傳 null */
export function buildFlightFromCode(
  rawCode: string,
  rawDate: string,
): Flight | null {
  const code = rawCode.trim().toUpperCase().replace(/\s+/g, '');
  const date = formatFlightDate(rawDate);
  if (!code || !date) return null;
  const tmpl = FLIGHT_TEMPLATES[code];
  if (!tmpl) return null;
  return {
    id: `${code}-${date}-${Date.now()}`,
    flightNumber: code,
    date,
    ...tmpl,
  };
}
