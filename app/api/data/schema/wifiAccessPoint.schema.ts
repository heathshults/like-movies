export interface WifiAccessPointProfile {
  id: string;
  deploymentId: string;
  apId: string;
  nearestMediaServerUrl: string;
}

/* Example wifi access point profile
{
  "id": "ap_001",
  "deploymentId": "fleet_bus_8821",
  "apId": "ap_001",
  "nearestMediaServerUrl": "http://media-server:8082"
}
*/
