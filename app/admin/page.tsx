"use client";

import * as React from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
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
import MovieIcon from "@mui/icons-material/Movie";
import HourglassBottomIcon from "@mui/icons-material/HourglassBottom";
import { styled } from "@mui/material/styles";
import {
  ADMIN_SETTINGS_LIMITS,
  DEFAULT_ADMIN_SETTINGS,
  type AdminSettings,
  type UplinkProviderId,
} from "../lib/admin-settings-shared";
import { resetPublicSettingsCache } from "../ui/clientFetch";
import { createAutosave, type AutosaveStatus } from "../ui/createAutosave";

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

const INTERNET_PROVIDERS: {
  id: UplinkProviderId;
  name: string;
  latency: string;
  reliability: string;
}[] = [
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

type SliderKey =
  | "sessionTtlMinutes"
  | "cacheTtlHours"
  | "fetchTimeoutSeconds"
  | "bandwidthCapMb";

// live: update the label only; commit: save after a short pause; now: save immediately.
type ChangeMode = "live" | "commit" | "now";

export default function AdminSettingsPage() {
  const [settings, setSettings] = React.useState<AdminSettings>(
    DEFAULT_ADMIN_SETTINGS,
  );
  const [loaded, setLoaded] = React.useState(false);
  const [status, setStatus] = React.useState<AutosaveStatus>("idle");
  const [errorAlert, setErrorAlert] = React.useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = React.useState(false);

  const [autosave] = React.useState(() =>
    createAutosave<AdminSettings>({
      save: async (value) => {
        const response = await fetch("/api/admin/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(value),
        });
        if (!response.ok) throw new Error("Unable to save settings.");
        resetPublicSettingsCache();
      },
      onStatus: (next, error) => {
        setStatus(next);
        if (next === "error") {
          setErrorAlert(
            error instanceof Error ? error.message : "Unable to save settings.",
          );
        }
      },
    }),
  );

  // Leaving the page shouldn't drop a change still waiting out its pause.
  React.useEffect(() => () => autosave.flush(), [autosave]);

  React.useEffect(() => {
    fetch("/api/admin/settings")
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load settings.");
        return response.json() as Promise<AdminSettings>;
      })
      .then((stored) => {
        const next = { ...DEFAULT_ADMIN_SETTINGS, ...stored };
        setSettings(next);
        setLoaded(true);
      })
      .catch((error: unknown) => {
        setErrorAlert(
          error instanceof Error ? error.message : "Unable to load settings.",
        );
      });
  }, []);

  const change = (patch: Partial<AdminSettings>, mode: ChangeMode) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    if (mode === "commit") autosave.schedule(next);
    else if (mode === "now") autosave.saveNow(next);
  };

  const sliderProps = (key: SliderKey) => ({
    value: settings[key],
    disabled: !loaded,
    valueLabelDisplay: "auto" as const,
    onChange: (_: Event, value: number | number[]) =>
      change({ [key]: value as number } as Partial<AdminSettings>, "live"),
    onChangeCommitted: (_: unknown, value: number | number[]) =>
      change({ [key]: value as number } as Partial<AdminSettings>, "commit"),
    sx: { color: "#0078D2" },
  });

  const statusChip = (() => {
    if (!loaded) return <Chip size="small" label="Loading settings…" />;
    if (status === "saving") return <Chip size="small" label="Saving…" />;
    if (status === "saved") {
      return <Chip size="small" color="success" label="All changes saved" />;
    }
    if (status === "error") {
      return (
        <Chip
          size="small"
          color="error"
          label="Save failed — retry"
          onClick={() => autosave.retry()}
        />
      );
    }
    return null;
  })();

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
            background telemetry, and offline cache backup policies. Changes
            save automatically.
          </Typography>
        </Papers>
        <Box sx={{ ml: "auto", pr: 1 }}>{statusChip}</Box>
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
                    value={settings.uplinkProvider}
                    label="Active Uplink Provider"
                    disabled={!loaded}
                    onChange={(e) =>
                      change(
                        { uplinkProvider: e.target.value as UplinkProviderId },
                        "now",
                      )
                    }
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
                      label={`Uplink: ${settings.uplinkProvider.toUpperCase()}`}
                    />
                    <Chip
                      size="small"
                      color="success"
                      label="Status: Connected"
                    />
                    <Chip
                      size="small"
                      label={`Reliability: ${INTERNET_PROVIDERS.find((p) => p.id === settings.uplinkProvider)?.reliability}`}
                    />
                  </Box>
                </Box>

                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
                  Bandwidth Throttle per Passenger: {settings.bandwidthCapMb} MB
                </Typography>
                <Slider
                  {...sliderProps("bandwidthCapMb")}
                  min={ADMIN_SETTINGS_LIMITS.bandwidthCapMb.min}
                  max={ADMIN_SETTINGS_LIMITS.bandwidthCapMb.max}
                  step={50}
                />
              </CardContent>
            </Papers>
          </Card>
        </Grid>

        {/* 2. Movie metadata cache */}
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
                  <MovieIcon color="primary" />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    Movie Metadata Edge Cache
                  </Typography>
                </Box>

                <Typography
                  variant="body2"
                  sx={{ color: "text.secondary", mb: 2 }}
                >
                  How long movie pages are served from the edge cache before
                  they are read from the database again.
                </Typography>

                <Box sx={{ mb: 2 }}>
                  <Typography
                    variant="subtitle2"
                    sx={{ mb: 1, fontWeight: 600 }}
                  >
                    Movie Metadata Edge Cache TTL: {settings.cacheTtlHours}{" "}
                    Hours
                  </Typography>
                  <Slider
                    {...sliderProps("cacheTtlHours")}
                    min={ADMIN_SETTINGS_LIMITS.cacheTtlHours.min}
                    max={ADMIN_SETTINGS_LIMITS.cacheTtlHours.max}
                    step={1}
                  />
                </Box>
              </CardContent>
            </Papers>
          </Card>
        </Grid>

        {/* 2b. Guest & passenger session lifecycle */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card variant="outlined" sx={{ height: "100%" }}>
            <Papers>
              <CardContent>
                <Box
                  sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}
                >
                  <TimerIcon color="primary" />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    Session Lifecycle
                  </Typography>
                </Box>

                <Typography
                  variant="body2"
                  sx={{ color: "text.secondary", mb: 2 }}
                >
                  Every visitor gets a guest session on arrival, even when not
                  signed in. Sessions are stored in Cosmos DB and expire this
                  long after the visitor&apos;s last activity.
                </Typography>

                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
                  Session TTL: {settings.sessionTtlMinutes} Minutes (
                  {settings.sessionTtlMinutes * 60} Seconds)
                </Typography>
                <Slider
                  {...sliderProps("sessionTtlMinutes")}
                  min={ADMIN_SETTINGS_LIMITS.sessionTtlMinutes.min}
                  max={ADMIN_SETTINGS_LIMITS.sessionTtlMinutes.max}
                  step={15}
                />
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  Applies to sessions created after the change.
                </Typography>
              </CardContent>
            </Papers>
          </Card>
        </Grid>

        {/* 2c. Request timeouts */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card variant="outlined" sx={{ height: "100%" }}>
            <Papers>
              <CardContent>
                <Box
                  sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}
                >
                  <HourglassBottomIcon color="primary" />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    Request Timeouts
                  </Typography>
                </Box>

                <Typography
                  variant="body2"
                  sx={{ color: "text.secondary", mb: 2 }}
                >
                  Abort a request when no response arrives in time. The clock
                  runs from sending the request until the response starts
                  arriving, not page load time.
                </Typography>

                <FormControlLabel
                  control={
                    <Switch
                      checked={settings.fetchTimeoutEnabled}
                      disabled={!loaded}
                      onChange={(e) =>
                        change({ fetchTimeoutEnabled: e.target.checked }, "now")
                      }
                      color="primary"
                    />
                  }
                  label="Abort unresolved requests"
                  sx={{ mb: 1 }}
                />
                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
                  Abort after: {settings.fetchTimeoutSeconds} Seconds
                </Typography>
                <Slider
                  {...sliderProps("fetchTimeoutSeconds")}
                  min={ADMIN_SETTINGS_LIMITS.fetchTimeoutSeconds.min}
                  max={ADMIN_SETTINGS_LIMITS.fetchTimeoutSeconds.max}
                  step={1}
                  disabled={!loaded || !settings.fetchTimeoutEnabled}
                />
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
                            checked={settings.backgroundSyncEnabled}
                            disabled={!loaded}
                            onChange={(e) =>
                              change(
                                { backgroundSyncEnabled: e.target.checked },
                                "now",
                              )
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
                            checked={settings.autoBackupEnabled}
                            disabled={!loaded}
                            onChange={(e) =>
                              change(
                                { autoBackupEnabled: e.target.checked },
                                "now",
                              )
                            }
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
                            checked={settings.rateLimitingEnabled}
                            disabled={!loaded}
                            onChange={(e) =>
                              change(
                                { rateLimitingEnabled: e.target.checked },
                                "now",
                              )
                            }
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
                  <Button
                    variant="outlined"
                    color="inherit"
                    disabled={!loaded}
                    onClick={() => setConfirmingReset(true)}
                  >
                    Reset to Aircraft Defaults
                  </Button>
                </Box>
              </CardContent>
            </Paper>
          </Card>
        </Grid>
      </Grid>

      <Dialog open={confirmingReset} onClose={() => setConfirmingReset(false)}>
        <DialogTitle>Reset to aircraft defaults?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Every setting on this page returns to its default value and is saved
            right away.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmingReset(false)}>Cancel</Button>
          <Button
            color="error"
            onClick={() => {
              setConfirmingReset(false);
              change(DEFAULT_ADMIN_SETTINGS, "now");
            }}
          >
            Reset
          </Button>
        </DialogActions>
      </Dialog>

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
