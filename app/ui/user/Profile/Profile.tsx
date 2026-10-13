"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
import LinearProgress from "@mui/material/LinearProgress";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AccessTimeOutlined from "@mui/icons-material/AccessTimeOutlined";
import CalendarMonthOutlined from "@mui/icons-material/CalendarMonthOutlined";
import EmailOutlined from "@mui/icons-material/EmailOutlined";
import LocationOnOutlined from "@mui/icons-material/LocationOnOutlined";
import MovieOutlined from "@mui/icons-material/MovieOutlined";
import { getInitials, formatMemberSince } from "../Account/accountUtils";
import {
  clampPercent,
  formatDuration,
  formatRelativeDay,
  type ProfileData,
} from "./profileUtils";

export interface ProfileProps {
  data: ProfileData;
  /** Where the Edit profile button goes. */
  editHref?: string;
}

function StatCard({
  icon,
  label,
  value,
}: Readonly<{ icon: ReactNode; label: string; value: string }>) {
  return (
    <Card variant="outlined" sx={{ height: "100%" }}>
      <CardContent>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <Box sx={{ color: "primary.main", display: "flex" }}>{icon}</Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>
              {value}
            </Typography>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              {label}
            </Typography>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function Profile({
  data,
  editHref = "/account",
}: Readonly<ProfileProps>) {
  const memberSince = formatMemberSince(data.memberSince);
  const genres = data.favoriteGenres ?? [];
  const activity = data.recentActivity ?? [];

  const details = [
    { icon: <EmailOutlined />, text: data.email },
    { icon: <LocationOnOutlined />, text: data.location },
    {
      icon: <CalendarMonthOutlined />,
      text: memberSince && `Member since ${memberSince}`,
    },
  ].filter((detail) => detail.text);

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Card variant="outlined" sx={{ mb: 3, overflow: "visible" }}>
        <Box
          sx={{
            height: 160,
            borderTopLeftRadius: "inherit",
            borderTopRightRadius: "inherit",
            background: (theme) =>
              `linear-gradient(135deg, ${theme.palette.primary.dark}, ${theme.palette.primary.light})`,
          }}
        />
        <CardContent sx={{ pt: 0 }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={3}
            sx={{ alignItems: { xs: "flex-start", sm: "flex-end" } }}
          >
            <Avatar
              sx={{
                width: 112,
                height: 112,
                fontSize: 44,
                mt: -7,
                border: 4,
                borderColor: "background.paper",
              }}
            >
              {getInitials(data.name)}
            </Avatar>
            <Box sx={{ flexGrow: 1 }}>
              <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
                {data.name}
              </Typography>
              {data.bio && (
                <Typography variant="body1" sx={{ color: "text.secondary" }}>
                  {data.bio}
                </Typography>
              )}
            </Box>
            <Button variant="outlined" component={Link} href={editHref}>
              Edit profile
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Stack spacing={3}>
            {details.length > 0 && (
              <Card variant="outlined">
                <CardHeader title="About" />
                <Divider />
                <List dense>
                  {details.map(({ icon, text }) => (
                    <ListItem key={text}>
                      <ListItemIcon sx={{ minWidth: 40 }}>{icon}</ListItemIcon>
                      <ListItemText primary={text} />
                    </ListItem>
                  ))}
                </List>
              </Card>
            )}

            {genres.length > 0 && (
              <Card variant="outlined">
                <CardHeader title="Favorite genres" />
                <Divider />
                <CardContent>
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                    {genres.map((genre) => (
                      <Chip key={genre} label={genre} color="primary" />
                    ))}
                  </Box>
                </CardContent>
              </Card>
            )}
          </Stack>
        </Grid>

        <Grid size={{ xs: 12, md: 8 }}>
          <Stack spacing={3}>
            {data.stats && (
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <StatCard
                    icon={<MovieOutlined />}
                    label="Movies watched"
                    value={data.stats.moviesWatched.toLocaleString("en-US")}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <StatCard
                    icon={<AccessTimeOutlined />}
                    label="Time watched"
                    value={formatDuration(data.stats.minutesWatched)}
                  />
                </Grid>
              </Grid>
            )}

            <Card variant="outlined">
              <CardHeader title="Recent activity" />
              <Divider />
              {activity.length === 0 ? (
                <CardContent>
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    Nothing watched yet.
                  </Typography>
                </CardContent>
              ) : (
                <List>
                  {activity.map((item, index) => (
                    <Box key={`${item.title}-${item.watchedAt}`}>
                      {index > 0 && <Divider component="li" />}
                      <ListItem sx={{ display: "block" }}>
                        <Stack
                          direction="row"
                          sx={{
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <Box>
                            <Typography variant="subtitle1">
                              {item.title}
                            </Typography>
                            <Typography
                              variant="caption"
                              sx={{ color: "text.secondary" }}
                            >
                              {formatRelativeDay(item.watchedAt)}
                            </Typography>
                          </Box>
                          <Chip
                            size="small"
                            variant="outlined"
                            label={item.genre}
                          />
                        </Stack>
                        <LinearProgress
                          variant="determinate"
                          value={clampPercent(item.progressPercent)}
                          sx={{ mt: 1.5, borderRadius: 1 }}
                        />
                      </ListItem>
                    </Box>
                  ))}
                </List>
              )}
            </Card>
          </Stack>
        </Grid>
      </Grid>
    </Container>
  );
}
