export interface PlaybackState {
  movieId: string;
  lastPositionSeconds: number;
  updatedAt: string;
}

export interface UserSessionItem {
  id: string;
  deploymentId: string;
  macAddress: string;
  wifiStatus: "authenticated" | "unauthenticated" | "throttled";
  dataUsedBytes: number;
  allocatedTimeSeconds: number;
  currentPlayback?: PlaybackState;
  ttl: number;
}

/* Example user session object 
{
  "id": "user_mac_aa_bb_cc_dd_ee_ff",
  "deploymentId": "fleet_bus_8821",
  "macAddress": "AA:BB:CC:DD:EE:FF",
  "wifiStatus": "authenticated",
  "dataUsedBytes": 452984832,
  "allocatedTimeSeconds": 7200,
  "currentPlayback": {
    "movieId": "movie_001",
    "lastPositionSeconds": 3452,
    "updatedAt": "2026-08-28T14:55:00Z"
  },
  "ttl": 7200
}
  */
