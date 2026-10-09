import { connection, NextResponse } from "next/server";
import type { DataStore } from "@/app/lib/data-context";
import { pingStore } from "@/app/lib/dual-db-helper";
import { markStoreDown, markStoreUp } from "@/app/lib/store-health";

const DATABASES: Record<DataStore, string> = {
  mongo: process.env.MONGO_DATABASE ?? "EntertainmentSystemDB",
  cosmos: process.env.COSMOS_DATABASE ?? "EntertainmentSystemDB",
};

async function checkStore(store: DataStore) {
  try {
    await pingStore(store, DATABASES[store]);
    markStoreUp(store);
    return { up: true };
  } catch (error) {
    markStoreDown(store);
    return {
      up: false,
      error: error instanceof Error ? error.name : "UnknownError",
    };
  }
}

export async function GET() {
  // Opt out of prerendering so every call pings the databases.
  await connection();
  const [mongo, cosmos] = await Promise.all([
    checkStore("mongo"),
    checkStore("cosmos"),
  ]);
  return NextResponse.json(
    { mongo, cosmos },
    { headers: { "cache-control": "no-store" } },
  );
}
