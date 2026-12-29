import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';

import { STORAGE_KEYS } from '@/constants/storageKeys';
import { analytics } from '@/services/analytics';
import { observePlacement, widgetFirstForeground } from '@/services/widgets/placement';
import { createSerialQueue } from '@/utils/createSerialQueue';

const key = STORAGE_KEYS.REVIEW_REMINDER_JOURNEY;
const transaction = createSerialQueue();
const REMINDER_SESSION_TIMEOUT_MS = 30 * 60_000;

interface Session {
  id: string;
  number: number;
  backgroundAt?: number;
}

async function read(): Promise<Session | undefined> {
  const raw = await AsyncStorage.getItem(key);
  return raw ? (JSON.parse(raw) as { session?: Session }).session : undefined;
}
// Only these fields: the first write after an update drops what the guided
// first review kept beside them.
async function write({ id, number, backgroundAt }: Session) {
  await AsyncStorage.setItem(key, JSON.stringify({ session: { id, number, backgroundAt } }));
}
let foreground: Session | undefined;
export const currentReminderSession = () => foreground?.id;

/** Called only from genuine foreground lifecycle transitions. Short settings trips stay attached. */
export function enterReminderSession(cold: boolean, now = Date.now()) {
  return transaction(async () => {
    const old = await read();
    const session: Session =
      !old ||
      cold ||
      (old.backgroundAt !== undefined && now - old.backgroundAt >= REMINDER_SESSION_TIMEOUT_MS)
        ? { id: randomUUID(), number: (old?.number ?? 0) + 1 }
        : { id: old.id, number: old.number };
    await write(session);
    foreground = session;
    void widgetFirstForeground(session.id, now)
      .then(() => observePlacement(currentReminderSession()))
      .catch(() => undefined);
    void analytics.registerSuperProperties({
      foreground_session_id: session.id,
      foreground_session_number: session.number,
    });
  });
}
export function backgroundReminderSession(now = Date.now()) {
  foreground = undefined;
  return transaction(async () => {
    const session = await read();
    if (session) await write({ ...session, backgroundAt: now });
    foreground = undefined;
  });
}
