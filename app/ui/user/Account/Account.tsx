"use client";

import * as React from "react";
import Alert from "@mui/material/Alert";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { GENRES } from "../../../config/genres";
import {
  formatMemberSince,
  getInitials,
  toFormValues,
  toggleItem,
  type AccountData,
  type AccountFormValues,
} from "./accountUtils";

export interface AccountProps {
  data: AccountData;
  onSave?: (values: AccountFormValues) => void;
  onDeleteAccount?: () => void;
}

const NOTIFICATION_OPTIONS: {
  key: keyof AccountFormValues["notifications"];
  label: string;
  description: string;
}[] = [
  {
    key: "newReleases",
    label: "New releases",
    description: "Tell me when new titles arrive in my favorite genres.",
  },
  {
    key: "sessionReminders",
    label: "Session reminders",
    description: "Remind me before my inflight session expires.",
  },
  {
    key: "offers",
    label: "Offers and news",
    description: "Occasional product updates and partner offers.",
  },
];

export default function Account({
  data,
  onSave,
  onDeleteAccount,
}: Readonly<AccountProps>) {
  const [values, setValues] = React.useState<AccountFormValues>(() =>
    toFormValues(data),
  );
  const memberSince = formatMemberSince(data.memberSince);
  const guest = Boolean(data.isGuest);

  const setField = (field: "name" | "email" | "phone", value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSave?.(values);
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
        Account
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 3 }}>
        Manage your profile, preferences and security.
      </Typography>

      {guest && (
        <Alert severity="info" sx={{ mb: 3 }}>
          You are browsing as a guest. Sign in to keep your preferences across
          sessions.
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card variant="outlined">
            <CardContent>
              <Stack spacing={1.5} sx={{ alignItems: "center", py: 1 }}>
                <Avatar sx={{ width: 96, height: 96, fontSize: 36 }}>
                  {getInitials(values.name)}
                </Avatar>
                <Box sx={{ textAlign: "center" }}>
                  <Typography variant="h6">{data.name}</Typography>
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {data.email || "No email on file"}
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  color={guest ? "default" : "primary"}
                  label={guest ? "Guest" : "Member"}
                />
                {memberSince && (
                  <Typography
                    variant="caption"
                    sx={{ color: "text.secondary" }}
                  >
                    Member since {memberSince}
                  </Typography>
                )}
                <Button variant="outlined" size="small" disabled={guest}>
                  Change photo
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 8 }}>
          <Stack spacing={3}>
            <Card variant="outlined" component="form" onSubmit={handleSubmit}>
              <CardHeader
                title="Personal information"
                subheader="Your name and contact details."
              />
              <Divider />
              <CardContent>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Full name"
                      value={values.name}
                      onChange={(e) => setField("name", e.target.value)}
                      fullWidth
                      autoComplete="name"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Email"
                      type="email"
                      value={values.email}
                      onChange={(e) => setField("email", e.target.value)}
                      fullWidth
                      autoComplete="email"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Phone"
                      type="tel"
                      value={values.phone}
                      onChange={(e) => setField("phone", e.target.value)}
                      fullWidth
                      autoComplete="tel"
                    />
                  </Grid>
                </Grid>
                <Stack
                  direction="row"
                  spacing={1.5}
                  sx={{ justifyContent: "flex-end", mt: 3 }}
                >
                  <Button
                    color="inherit"
                    onClick={() => setValues(toFormValues(data))}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="contained">
                    Save changes
                  </Button>
                </Stack>
              </CardContent>
            </Card>

            <Card variant="outlined">
              <CardHeader
                title="Favorite genres"
                subheader="Used to personalize your recommendations."
              />
              <Divider />
              <CardContent>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                  {GENRES.map((genre) => {
                    const selected = values.favoriteGenres.includes(genre);
                    return (
                      <Chip
                        key={genre}
                        label={genre}
                        color={selected ? "primary" : "default"}
                        variant={selected ? "filled" : "outlined"}
                        onClick={() =>
                          setValues((current) => ({
                            ...current,
                            favoriteGenres: toggleItem(
                              current.favoriteGenres,
                              genre,
                            ),
                          }))
                        }
                      />
                    );
                  })}
                </Box>
              </CardContent>
            </Card>

            <Card variant="outlined">
              <CardHeader
                title="Notifications"
                subheader="Choose what we send you."
              />
              <Divider />
              <CardContent>
                <Stack spacing={1.5}>
                  {NOTIFICATION_OPTIONS.map(({ key, label, description }) => (
                    <FormControlLabel
                      key={key}
                      sx={{ alignItems: "flex-start", m: 0 }}
                      control={
                        <Switch
                          checked={values.notifications[key]}
                          onChange={(e) =>
                            setValues((current) => ({
                              ...current,
                              notifications: {
                                ...current.notifications,
                                [key]: e.target.checked,
                              },
                            }))
                          }
                        />
                      }
                      label={
                        <Box>
                          <Typography variant="subtitle2">{label}</Typography>
                          <Typography
                            variant="caption"
                            sx={{ color: "text.secondary" }}
                          >
                            {description}
                          </Typography>
                        </Box>
                      }
                    />
                  ))}
                </Stack>
              </CardContent>
            </Card>

            <Card variant="outlined">
              <CardHeader
                title="Security"
                subheader="Keep your account protected."
              />
              <Divider />
              <CardContent>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                  <Button variant="outlined" disabled={guest}>
                    Change password
                  </Button>
                  <Button variant="outlined" disabled={guest}>
                    Sign out of other devices
                  </Button>
                </Stack>
              </CardContent>
            </Card>

            <Card variant="outlined" sx={{ borderColor: "error.main" }}>
              <CardHeader
                title="Danger zone"
                subheader="Deleting your account removes your preferences and history. This cannot be undone."
                slotProps={{ title: { color: "error" } }}
              />
              <Divider />
              <CardContent>
                <Button
                  variant="outlined"
                  color="error"
                  disabled={guest || !onDeleteAccount}
                  onClick={onDeleteAccount}
                >
                  Delete account
                </Button>
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>
    </Container>
  );
}
