import { CosmosClient } from "@azure/cosmos";
import { NextResponse } from "next/server";
import { clearMoviePageCache } from "../../../services/movieCatalogClient.svc";
import {
  getAdminSettings,
  saveAdminSettings,
  type AdminSettings,
} from "../../../lib/admin-settings";

const cosmosConnectionString = process.env.COSMOS_CONNECTION_STRING?.trim();
const cosmosDatabase = process.env.COSMOS_DATABASE ?? "EntertainmentSystemDB";

function isValidSettings(value: unknown): value is AdminSettings {
  if (!value || typeof value !== "object") return false;
  const settings = value as Partial<AdminSettings>;
  const sessionTtlMinutes = settings.sessionTtlMinutes;
  const cacheTtlHours = settings.cacheTtlHours;
  return (
    typeof sessionTtlMinutes === "number" &&
    Number.isInteger(sessionTtlMinutes) &&
    sessionTtlMinutes >= 15 &&
    sessionTtlMinutes <= 480 &&
    typeof cacheTtlHours === "number" &&
    Number.isInteger(cacheTtlHours) &&
    cacheTtlHours >= 1 &&
    cacheTtlHours <= 72
  );
}

async function getCosmosSessionTtlMinutes() {
  if (!cosmosConnectionString) return undefined;

  try {
    const client = new CosmosClient(cosmosConnectionString);
    const { database } = await client.databases.createIfNotExists({
      id: cosmosDatabase,
    });
    const { container } = await database.containers.createIfNotExists({
      id: "userSessions",
      partitionKey: { paths: ["/deploymentId"] },
      defaultTtl: 7_200,
    });
    const { resource } = await container.read();
    return resource?.defaultTtl && resource.defaultTtl > 0
      ? Math.round(resource.defaultTtl / 60)
      : undefined;
  } catch (error) {
    console.warn("Cosmos session TTL is unavailable", error);
    return undefined;
  }
}

async function updateCosmosSessionTtl(sessionTtlMinutes: number) {
  if (!cosmosConnectionString) return;

  const client = new CosmosClient(cosmosConnectionString);
  const { database } = await client.databases.createIfNotExists({
    id: cosmosDatabase,
  });
  const { container } = await database.containers.createIfNotExists({
    id: "userSessions",
    partitionKey: { paths: ["/deploymentId"] },
    defaultTtl: sessionTtlMinutes * 60,
  });
  const { resource } = await container.read();

  if (resource && resource.defaultTtl !== sessionTtlMinutes * 60) {
    await container.replace({
      ...resource,
      defaultTtl: sessionTtlMinutes * 60,
    });
  }
}

export async function GET() {
  try {
    const [settings, cosmosSessionTtlMinutes] = await Promise.all([
      getAdminSettings(),
      getCosmosSessionTtlMinutes(),
    ]);
    return NextResponse.json({
      ...settings,
      ...(cosmosSessionTtlMinutes === undefined
        ? {}
        : { sessionTtlMinutes: cosmosSessionTtlMinutes }),
    });
  } catch (error) {
    console.error("Failed to load admin settings", error);
    return NextResponse.json(
      { error: "Unable to load admin settings." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const settings: unknown = await request.json();
    if (!isValidSettings(settings)) {
      return NextResponse.json(
        { error: "Invalid TTL settings." },
        { status: 400 },
      );
    }

    await updateCosmosSessionTtl(settings.sessionTtlMinutes);
    await saveAdminSettings(settings);
    await clearMoviePageCache();
    return NextResponse.json(settings);
  } catch (error) {
    console.error("Failed to save admin settings", error);
    return NextResponse.json(
      { error: "Unable to save admin settings." },
      { status: 500 },
    );
  }
}
