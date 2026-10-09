import { MongoClient } from "mongodb";

const mongoConnectionString = process.env.MONGO_CONNECTION_STRING?.trim();
const databaseName = process.env.MONGO_DATABASE ?? "EntertainmentSystemDB";
const settingsId = "admin-settings";

export interface AdminSettings {
  sessionTtlMinutes: number;
  cacheTtlHours: number;
}

const defaultSettings: AdminSettings = {
  sessionTtlMinutes: 120,
  cacheTtlHours: 24,
};

function getSettingsCollection() {
  if (!mongoConnectionString) {
    throw new Error("MONGO_CONNECTION_STRING must be set for admin settings.");
  }
  return new MongoClient(mongoConnectionString)
    .db(databaseName)
    .collection<AdminSettings & { _id: string }>("systemSettings");
}

export async function getAdminSettings(): Promise<AdminSettings> {
  const settings = await getSettingsCollection().findOne({ _id: settingsId });
  return {
    sessionTtlMinutes:
      settings?.sessionTtlMinutes ?? defaultSettings.sessionTtlMinutes,
    cacheTtlHours: settings?.cacheTtlHours ?? defaultSettings.cacheTtlHours,
  };
}

export async function saveAdminSettings(settings: AdminSettings) {
  await getSettingsCollection().updateOne(
    { _id: settingsId },
    { $set: settings },
    { upsert: true },
  );
  return settings;
}
