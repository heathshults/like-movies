import { NextResponse } from "next/server";
import { getAdminSettings } from "../../../lib/admin-settings";
import { DEFAULT_ADMIN_SETTINGS } from "../../../lib/admin-settings-shared";

/** Settings the browser needs at runtime (guest cookie lifetime, fetch timeout). */
export async function GET() {
  try {
    const { sessionTtlMinutes, fetchTimeoutEnabled, fetchTimeoutSeconds } =
      await getAdminSettings();
    return NextResponse.json({
      sessionTtlMinutes,
      fetchTimeoutEnabled,
      fetchTimeoutSeconds,
    });
  } catch (error) {
    console.warn("Public settings unavailable, using defaults", error);
    const { sessionTtlMinutes, fetchTimeoutEnabled, fetchTimeoutSeconds } =
      DEFAULT_ADMIN_SETTINGS;
    return NextResponse.json({
      sessionTtlMinutes,
      fetchTimeoutEnabled,
      fetchTimeoutSeconds,
    });
  }
}
