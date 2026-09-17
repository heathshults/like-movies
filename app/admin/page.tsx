"use client";

import * as React from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Slider,
  Snackbar,
  Alert,
  Switch,
  Typography,
} from "@mui/material";
import SettingsIcon from "@mui/icons-material/Settings";
import WifiIcon from "@mui/icons-material/Wifi";
import TimerIcon from "@mui/icons-material/Timer";
import BackupIcon from "@mui/icons-material/Backup";
import { styled } from "@mui/material/styles";

const Papers = styled(Paper)(({ theme }) => ({
  backgroundColor: "#fff",
  ...theme.typography.body2,
  padding: theme.spacing(1),
  textAlign: "center",
  color: (theme.vars ?? theme).palette.text.secondary,
  ...theme.applyStyles("dark", {
    backgroundColor: "#fff",
  }),
}));

const INTERNET_PROVIDERS = [
  {
    id: "viasat",
    name: "Viasat Inflight Satellite",
    latency: "650ms",
    reliability: "99.8%",
  },
  {
    id: "gogo",
    name: "Intelsat / Gogo 2Ku",
    latency: "600ms",
    reliability: "99.5%",
  },
  {
    id: "starlink",
    name: "Starlink Aviation Direct",
    latency: "45ms",
    reliability: "99.9%",
  },
  {
    id: "att",
    name: "AT&T Air-to-Ground (ATG)",
    latency: "120ms",
    reliability: "98.9%",
  },
  {
    id: "verizon",
    name: "Verizon Sky-Connect LTE",
    latency: "140ms",
    reliability: "98.7%",
  },
];

export default function AdminSettingsPage() {
  const [selectedProvider, setSelectedProvider] = React.useState("viasat");
  const [sessionTtl, setSessionTtl] = React.useState<number>(120); // 120 mins = 2 hours
  const [backgroundSync, setBackgroundSync] = React.useState(true);
  const [autoBackup, setAutoBackup] = React.useState(true);
  const [cacheTtlHours, setCacheTtlHours] = React.useState<number>(24);
  const [rateLimiting, setRateLimiting] = React.useState(true);
  const [bandwidthCapMb, setBandwidthCapMb] = React.useState(250);
  const [savedAlert, setSavedAlert] = React.useState(false);
  const [errorAlert, setErrorAlert] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/admin/settings")
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load settings.");
        return response.json();
      })
      .then((settings) => {
        setSessionTtl(settings.sessionTtlMinutes);
        setCacheTtlHours(settings.cacheTtlHours);
      })
      .catch((error: unknown) => {
        setErrorAlert(
          error instanceof Error ? error.message : "Unable to load settings.",
        );
      });
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    setErrorAlert(null);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionTtlMinutes: sessionTtl,
          cacheTtlHours,
        }),
      });
      if (!response.ok) throw new Error("Unable to save settings.");
      setSavedAlert(true);
    } catch (error: unknown) {
      setErrorAlert(
        error instanceof Error ? error.message : "Unable to save settings.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box
        sx={{
          mb: 4,
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          background: "#fff",
        }}
      >
        <SettingsIcon color="primary" sx={{ fontSize: 32 }} />
        <Papers>
          <Typography variant="h4" sx={{ fontWeight: 700, color: "#fff" }}>
            Inflight System & Wi-Fi Administration
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Configure captive-portal TTLs, internet backhaul providers,
            background telemetry, and offline cache backup policies.
          </Typography>
        </Papers>
      </Box>

      <Grid container spacing={3}>
        {/* 1. Wi-Fi & Backhaul Provider Settings */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card
            variant="outlined"
            sx={{
              height: "100%",
            }}
          >
            <Papers>
              <CardContent>
                <Box
                  sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}
                >
                  <WifiIcon color="primary" />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    Internet / Satellite Providers
                  </Typography>
                </Box>

                <Typography
                  variant="body2"
                  sx={{ color: "text.secondary", mb: 2 }}
                >
                  Active satellite uplink and captive-portal gateway routing for
                  passenger devices.
                </Typography>

                <FormControl fullWidth size="small" sx={{ mb: 3 }}>
                  <InputLabel id="provider-select-label">
                    Active Uplink Provider
                  </InputLabel>
                  <Select
                    labelId="provider-select-label"
                    value={selectedProvider}
                    label="Active Uplink Provider"
                    onChange={(e) => setSelectedProvider(e.target.value)}
                  >
                    {INTERNET_PROVIDERS.map((p) => (
                      <MenuItem key={p.id} value={p.id}>
                        {p.name} ({p.latency})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <Box
                  sx={{
                    p: 2,
                    backgroundColor: "rgba(255,255,255,0.03)",
                    borderRadius: 1.5,
                    mb: 2,
                  }}
                >
                  <Typography
                    variant="subtitle2"
                    sx={{ color: "text.secondary", mb: 0.5 }}
                  >
                    Provider Specs:
                  </Typography>
                  <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                    <Chip
                      size="small"
                      label={`Uplink: ${selectedProvider.toUpperCase()}`}
                    />
                    <Chip
                      size="small"
                      color="success"
                      label="Status: Connected"
                    />
                    <Chip
                      size="small"
                      label={`Reliability: ${INTERNET_PROVIDERS.find((p) => p.id === selectedProvider)?.reliability}`}
                    />
                  </Box>
                </Box>

                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
                  Bandwidth Throttle per Passenger: {bandwidthCapMb} MB
                </Typography>
                <Slider
                  value={bandwidthCapMb}
                  min={50}
                  max={1000}
                  step={50}
                  valueLabelDisplay="auto"
                  onChange={(_, val) => setBandwidthCapMb(val as number)}
                  sx={{ color: "#0078D2" }}
                />
              </CardContent>
            </Papers>
          </Card>
        </Grid>

        {/* 2. TTL & Session Expiration Settings */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card
            variant="outlined"
            sx={{
              height: "100%",
              backgroundColor: "rgba(18, 18, 18, 0.85)",
              borderColor: "rgba(255, 255, 255, 0.12)",
            }}
          >
            <Papers>
              <CardContent>
                <Box
                  sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}
                >
                  <TimerIcon color="primary" />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    Cosmos DB TTL & Session Lifecycle
                  </Typography>
                </Box>

                <Typography
                  variant="body2"
                  sx={{ color: "text.secondary", mb: 2 }}
                >
                  Automatic document expiration for userSessions, tokens, and
                  temporary captive-portal states.
                </Typography>

                <Box sx={{ mb: 3 }}>
                  <Typography
                    variant="subtitle2"
                    sx={{ mb: 1, fontWeight: 600 }}
                  >
                    Passenger Session TTL: {sessionTtl} Minutes (
                    {sessionTtl * 60} Seconds)
                  </Typography>
                  <Slider
                    value={sessionTtl}
                    min={15}
                    max={480}
                    step={15}
                    valueLabelDisplay="auto"
                    onChange={(_, val) => setSessionTtl(val as number)}
                    sx={{ color: "#0078D2" }}
                  />
                </Box>

                <Divider
                  sx={{ my: 2, borderColor: "rgba(255,255,255,0.08)" }}
                />

                <Box sx={{ mb: 2 }}>
                  <Typography
                    variant="subtitle2"
                    sx={{ mb: 1, fontWeight: 600 }}
                  >
                    Movie Metadata Edge Cache TTL: {cacheTtlHours} Hours
                  </Typography>
                  <Slider
                    value={cacheTtlHours}
                    min={1}
                    max={72}
                    step={1}
                    valueLabelDisplay="auto"
                    onChange={(_, val) => setCacheTtlHours(val as number)}
                    sx={{ color: "#0078D2" }}
                  />
                </Box>
              </CardContent>
            </Papers>
          </Card>
        </Grid>

        {/* 3. Background Services, Synchronization, & Backup */}
        <Grid size={{ xs: 12 }}>
          <Card
            variant="outlined"
            sx={{
              backgroundColor: "rgba(18, 18, 18, 0.85)",
              borderColor: "rgba(255, 255, 255, 0.12)",
            }}
          >
            <Paper>
              <CardContent>
                <Box
                  sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}
                >
                  <BackupIcon color="primary" />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    Background Services & Redundancy / Backup
                  </Typography>
                </Box>

                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <Paper
                      sx={{ p: 2, backgroundColor: "rgba(255,255,255,0.03)" }}
                    >
                      <FormControlLabel
                        control={
                          <Switch
                            checked={backgroundSync}
                            onChange={(e) =>
                              setBackgroundSync(e.target.checked)
                            }
                            color="primary"
                          />
                        }
                        label={
                          <Box>
                            <Typography variant="subtitle2">
                              Background State Sync
                            </Typography>
                            <Typography
                              variant="caption"
                              sx={{ color: "text.secondary" }}
                            >
                              Continuous background sync for flight status and
                              passenger session resumes.
                            </Typography>
                          </Box>
                        }
                      />
                    </Paper>
                  </Grid>

                  <Grid size={{ xs: 12, md: 4 }}>
                    <Paper
                      sx={{ p: 2, backgroundColor: "rgba(255,255,255,0.03)" }}
                    >
                      <FormControlLabel
                        control={
                          <Switch
                            checked={autoBackup}
                            onChange={(e) => setAutoBackup(e.target.checked)}
                            color="primary"
                          />
                        }
                        label={
                          <Box>
                            <Typography variant="subtitle2">
                              Automated Local Backup
                            </Typography>
                            <Typography
                              variant="caption"
                              sx={{ color: "text.secondary" }}
                            >
                              Store local aircraft disk backup of movieCatalog
                              and session logs.
                            </Typography>
                          </Box>
                        }
                      />
                    </Paper>
                  </Grid>

                  <Grid size={{ xs: 12, md: 4 }}>
                    <Paper
                      sx={{ p: 2, backgroundColor: "rgba(255,255,255,0.03)" }}
                    >
                      <FormControlLabel
                        control={
                          <Switch
                            checked={rateLimiting}
                            onChange={(e) => setRateLimiting(e.target.checked)}
                            color="primary"
                          />
                        }
                        label={
                          <Box>
                            <Typography variant="subtitle2">
                              Edge Rate Limiter
                            </Typography>
                            <Typography
                              variant="caption"
                              sx={{ color: "text.secondary" }}
                            >
                              Prevent saturating in-cabin access points during
                              high concurrent loads.
                            </Typography>
                          </Box>
                        }
                      />
                    </Paper>
                  </Grid>
                </Grid>

                <Box
                  sx={{
                    mt: 3,
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 2,
                  }}
                >
                  <Button variant="outlined" color="inherit">
                    Reset to Aircraft Defaults
                  </Button>
                  <Button
                    variant="contained"
                    onClick={handleSave}
                    disabled={isSaving}
                    sx={{
                      backgroundColor: "#0078D2",
                      "&:hover": { backgroundColor: "#005ea6" },
                    }}
                  >
                    {isSaving ? "Saving..." : "Save Inflight Configuration"}
                  </Button>
                </Box>
              </CardContent>
            </Paper>
          </Card>
        </Grid>
      </Grid>

      <Snackbar
        open={savedAlert}
        autoHideDuration={4000}
        onClose={() => setSavedAlert(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity="success"
          sx={{ width: "100%" }}
          onClose={() => setSavedAlert(false)}
        >
          Configuration updated successfully. Settings synced across in-cabin
          edge servers.
        </Alert>
      </Snackbar>
      <Snackbar
        open={errorAlert !== null}
        autoHideDuration={5000}
        onClose={() => setErrorAlert(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity="error" onClose={() => setErrorAlert(null)}>
          {errorAlert}
        </Alert>
      </Snackbar>
    </Container>
  );
}
