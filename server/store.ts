import fs from 'node:fs';
import path from 'node:path';
import type { CommunityGroup, HotspotCategory, HotspotReport } from '../src/types/cleanbreath.ts';

interface PersistedData {
  communities: CommunityGroup[];
  hotspots: HotspotReport[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

function ensureStoreFile(): PersistedData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: PersistedData = {
      communities: [],
      hotspots: [],
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }

  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    const communities = Array.isArray(parsed.communities) ? parsed.communities : [];
    const hotspots = Array.isArray(parsed.hotspots) ? parsed.hotspots : [];
    return { communities, hotspots };
  } catch {
    const initial: PersistedData = {
      communities: [],
      hotspots: [],
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

function saveStore(data: PersistedData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function listCommunities(): CommunityGroup[] {
  return ensureStoreFile().communities;
}

export function joinCommunityByCode(
  code: string,
  householdName: string
): CommunityGroup | null {
  const store = ensureStoreFile();
  const normalized = code.trim().toUpperCase();
  const group = store.communities.find((c) => c.code.toUpperCase() === normalized);
  if (!group) return null;

  const cleanName = householdName.trim().slice(0, 48) || 'Guest Household';
  const exists = group.leaderboard.some(
    (m) => m.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (!exists) {
    group.leaderboard.push({
      id: `m-${Date.now()}`,
      name: cleanName,
      points: 0,
      co2SavedKg: 0,
      cleanAirHours: 0,
    });
    group.leaderboard.sort((a, b) => b.points - a.points);
    saveStore(store);
  }
  return group;
}

export function createCommunityGroup(input: {
  name: string;
  type: 'RWA' | 'School' | 'Office';
  city: string;
  creatorName: string;
}): CommunityGroup {
  const store = ensureStoreFile();
  const prefix = input.name
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, 'C');
  const num = Math.floor(10 + Math.random() * 89);
  const code = `${prefix}-${num}`;

  const newGroup: CommunityGroup = {
    code,
    name: input.name.trim().slice(0, 60),
    type: input.type,
    city: input.city.trim().slice(0, 40),
    atRiskMembersCount: 1,
    totalCo2SavedKg: 0,
    totalCleanAirHours: 0,
    challenges: [
      {
        id: `ch-${Date.now()}-1`,
        title: 'No-Vehicle Wednesday',
        description: 'Swap one car/motorbike commute for walking, metro, or carpool.',
        points: 50,
        participantsCount: 0,
      },
      {
        id: `ch-${Date.now()}-2`,
        title: 'Zero Waste-Burning Pledge',
        description: 'Compost dry garden leaves instead of burning.',
        points: 75,
        participantsCount: 0,
      },
    ],
    leaderboard: [
      {
        id: `m-${Date.now()}`,
        name: input.creatorName.trim().slice(0, 48) || 'Founder Family',
        points: 0,
        co2SavedKg: 0,
        cleanAirHours: 0,
      },
    ],
  };

  store.communities.unshift(newGroup);
  saveStore(store);
  return newGroup;
}

export function logCommunityChallenge(
  code: string,
  challengeId: string,
  householdName: string
): CommunityGroup | null {
  const store = ensureStoreFile();
  const group = store.communities.find(
    (c) => c.code.toUpperCase() === code.trim().toUpperCase()
  );
  if (!group) return null;

  const challenge = group.challenges.find((ch) => ch.id === challengeId);
  if (!challenge) return null;

  challenge.participantsCount += 1;
  group.totalCo2SavedKg = Math.round((group.totalCo2SavedKg + 3.2) * 10) / 10;
  group.totalCleanAirHours += 12;

  const cleanName = householdName.trim().slice(0, 48) || 'Guest Household';
  let member = group.leaderboard.find(
    (m) => m.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (!member) {
    member = {
      id: `m-${Date.now()}`,
      name: cleanName,
      points: 0,
      co2SavedKg: 0,
      cleanAirHours: 0,
    };
    group.leaderboard.push(member);
  }
  member.points += challenge.points;
  member.co2SavedKg = Math.round((member.co2SavedKg + 3.2) * 10) / 10;
  member.cleanAirHours += 12;
  group.leaderboard.sort((a, b) => b.points - a.points);

  saveStore(store);
  return group;
}

// Strip phone numbers, emails, and obvious personal identifiers from public burning reports
export function sanitizePublicHotspotText(raw: string): string {
  return raw
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/(\+?\d[\d\s-]{7,}\d)/g, '[redacted-phone]')
    .trim()
    .slice(0, 280);
}

export function listHotspots(): HotspotReport[] {
  return ensureStoreFile().hotspots;
}

export function addHotspotReport(input: {
  category: HotspotCategory;
  city: string;
  areaLabel: string;
  lat: number;
  lon: number;
  description: string;
  photoDataUrl?: string;
}): HotspotReport {
  const store = ensureStoreFile();
  const report: HotspotReport = {
    id: `hs-${Date.now()}`,
    category: input.category,
    city: input.city.trim().slice(0, 40),
    areaLabel: sanitizePublicHotspotText(input.areaLabel).slice(0, 80) || 'Neighborhood Pin',
    lat: input.lat,
    lon: input.lon,
    description: sanitizePublicHotspotText(input.description),
    reportedAt: new Date().toISOString(),
    photoDataUrl: input.photoDataUrl,
  };
  store.hotspots.unshift(report);
  if (store.hotspots.length > 50) {
    store.hotspots = store.hotspots.slice(0, 50);
  }
  saveStore(store);
  return report;
}
