import { MongoClient } from "mongodb";
import {
  DEFAULT_ADMIN_SETTINGS,
  type AdminSettings,
} from "./admin-settings-shared";

export type { AdminSettings } from "./admin-settings-shared";

const mongoConnectionString = process.env.MONGO_CONNECTION_STRING?.trim();
const databaseName = process.env.MONGO_DATABASE ?? "EntertainmentSystemDB";
const settingsId = "admin-settings";

let client: MongoClient | undefined;

function getSettingsCollection() {
  if (!mongoConnectionString) {
    throw new Error("MONGO_CONNECTION_STRING must be set for admin settings.");
  }
  client ??= new MongoClient(mongoConnectionString);
  return client
    .db(databaseName)
    .collection<AdminSettings & { _id: string }>("systemSettings");
}

export async function getAdminSettings(): Promise<AdminSettings> {
  const stored = await getSettingsCollection().findOne({ _id: settingsId });
  // Documents saved before a setting existed simply fall back to its default.
  return Object.fromEntries(
    Object.entries(DEFAULT_ADMIN_SETTINGS).map(([key, fallback]) => [
      key,
      stored?.[key as keyof AdminSettings] ?? fallback,
    ]),
  ) as unknown as AdminSettings;
}

export async function saveAdminSettings(settings: AdminSettings) {
  await getSettingsCollection().updateOne(
    { _id: settingsId },
    { $set: settings },
    { upsert: true },
  );
  return settings;
}
