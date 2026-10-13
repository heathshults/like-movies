/* eslint-disable @next/next/no-img-element */
"use client";
import * as React from "react";
import { styled, alpha } from "@mui/material/styles";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Toolbar from "@mui/material/Toolbar";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import InputBase from "@mui/material/InputBase";
import Badge from "@mui/material/Badge";
import MenuItem from "@mui/material/MenuItem";
import Menu from "@mui/material/Menu";
import MenuIcon from "@mui/icons-material/Menu";
import SearchIcon from "@mui/icons-material/Search";
import AccountCircle from "@mui/icons-material/AccountCircle";
import MailIcon from "@mui/icons-material/Mail";
import NotificationsIcon from "@mui/icons-material/Notifications";
import MoreIcon from "@mui/icons-material/MoreVert";
import WifiIcon from "@mui/icons-material/Wifi";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import Chip from "@mui/material/Chip";
import Tooltip from "@mui/material/Tooltip";
import Avatar from "@mui/material/Avatar";
import Divider from "@mui/material/Divider";
import Link from "next/link";
import { useAuth } from "../../AuthContext";
import { requestSignOut } from "../../authClient";
import {
  afterSignOutUrl,
  navPagesFor,
  signinHref,
  type NavPage,
} from "../../authNav";
import { getInitials } from "../../user/Account/accountUtils";
import { useDatabaseSelection } from "../../DatabaseSelectionContext";
import { useSession } from "../../SessionContext";
import { DOCS } from "../../../docs/docsConfig";
import "./Navigation.css";

const pages: NavPage[] = [
  { name: "Home", path: "/" },
  { name: "Movies", path: "/admin/movies", adminOnly: true },
  { name: "Admin", path: "/admin", adminOnly: true },
];

const Search = styled("div")(({ theme }) => ({
  position: "relative",
  borderRadius: theme.shape.borderRadius,
  backgroundColor: alpha(theme.palette.common.white, 0.15),
  "&:hover": {
    backgroundColor: alpha(theme.palette.common.white, 0.25),
  },
  marginRight: theme.spacing(2),
  marginLeft: 0,
  width: "100%",
  [theme.breakpoints.up("sm")]: {
    marginLeft: theme.spacing(3),
    width: "auto",
  },
}));

const SearchIconWrapper = styled("div")(({ theme }) => ({
  padding: theme.spacing(0, 2),
  height: "100%",
  position: "absolute",
  pointerEvents: "none",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
}));

const StyledInputBase = styled(InputBase)(({ theme }) => ({
  color: "inherit",
  "& .MuiInputBase-input": {
    padding: theme.spacing(1, 1, 1, 0),
    // vertical padding + font size from searchIcon
    paddingLeft: `calc(1em + ${theme.spacing(4)})`,
    transition: theme.transitions.create("width"),
    width: "100%",
    [theme.breakpoints.up("md")]: {
      width: "20ch",
    },
  },
}));

export function describeServingStore(
  servingStore: "mongo" | "cosmos" | undefined,
  selected: "mongo" | "cosmos",
) {
  if (!servingStore) return { text: "No database available", color: "#f44336" };
  const name = servingStore === "mongo" ? "MongoDB" : "CosmosDB";
  if (servingStore !== selected) {
    return { text: `Serving: ${name} (fallback)`, color: "#ff9800" };
  }
  return { text: `Serving: ${name}`, color: "#4caf50" };
}

export default function Navigation() {
  const { dataStore, setDataStore, storeHealth, servingStore } =
    useDatabaseSelection();
  const servingLabel = describeServingStore(servingStore, dataStore);
  const { session, updateWifi } = useSession();
  const { user, loading: authLoading } = useAuth();
  const visiblePages = navPagesFor(pages, user?.role);
  const handleSignIn = () =>
    window.location.assign(
      signinHref(window.location.pathname, window.location.search),
    );
  const handleSignOut = async () => {
    setAnchorEl(null);
    setMobileMoreAnchorEl(null);
    if (await requestSignOut()) {
      window.location.assign(
        afterSignOutUrl(window.location.pathname, window.location.search),
      );
    }
  };
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const [mobileMoreAnchorEl, setMobileMoreAnchorEl] =
    React.useState<null | HTMLElement>(null);
  const [docsAnchorEl, setDocsAnchorEl] = React.useState<null | HTMLElement>(
    null,
  );

  const isMenuOpen = Boolean(anchorEl);
  const isMobileMenuOpen = Boolean(mobileMoreAnchorEl);
  const isDocsMenuOpen = Boolean(docsAnchorEl);

  const handleDocsMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setDocsAnchorEl(event.currentTarget);
  };

  const handleDocsMenuClose = () => {
    setDocsAnchorEl(null);
  };

  const toggleWifiStatus = () => {
    const nextStatus =
      session?.wifiStatus === "authenticated"
        ? "throttled"
        : session?.wifiStatus === "throttled"
          ? "unauthenticated"
          : "authenticated";
    updateWifi(nextStatus);
  };

  const handleProfileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMobileMenuClose = () => {
    setMobileMoreAnchorEl(null);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    handleMobileMenuClose();
  };

  const handleMobileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setMobileMoreAnchorEl(event.currentTarget);
  };

  const menuId = "primary-search-account-menu";
  const renderMenu = (
    <Menu
      anchorEl={anchorEl}
      anchorOrigin={{
        vertical: "top",
        horizontal: "right",
      }}
      id={menuId}
      keepMounted
      transformOrigin={{
        vertical: "top",
        horizontal: "right",
      }}
      open={isMenuOpen}
      onClose={handleMenuClose}
    >
      {visiblePages.map((page) => (
        <MenuItem
          key={page.name}
          component={Link}
          href={page.path}
          onClick={handleMenuClose}
        >
          {page.name}
        </MenuItem>
      ))}
      {user
        ? [
            <Divider key="divider" />,
            <MenuItem key="who" disabled sx={{ opacity: "1 !important" }}>
              <Box>
                <Typography variant="subtitle2">{user.name}</Typography>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  {user.role === "admin" ? "Administrator" : "Member"}
                </Typography>
              </Box>
            </MenuItem>,
            <MenuItem
              key="profile"
              component={Link}
              href="/profile"
              onClick={handleMenuClose}
            >
              Profile
            </MenuItem>,
            <MenuItem
              key="account"
              component={Link}
              href="/account"
              onClick={handleMenuClose}
            >
              My account
            </MenuItem>,
            <MenuItem key="signout" onClick={handleSignOut}>
              Sign out
            </MenuItem>,
          ]
        : [
            <Divider key="divider" />,
            <MenuItem key="signin" onClick={handleSignIn}>
              Sign in
            </MenuItem>,
          ]}
    </Menu>
  );

  const mobileMenuId = "primary-search-account-menu-mobile";
  const renderMobileMenu = (
    <Menu
      anchorEl={mobileMoreAnchorEl}
      anchorOrigin={{
        vertical: "top",
        horizontal: "right",
      }}
      id={mobileMenuId}
      keepMounted
      transformOrigin={{
        vertical: "top",
        horizontal: "right",
      }}
      open={isMobileMenuOpen}
      onClose={handleMobileMenuClose}
    >
      {visiblePages.map((page) => (
        <MenuItem
          key={page.name}
          component={Link}
          href={page.path}
          onClick={handleMenuClose}
        >
          {page.name}
        </MenuItem>
      ))}
      <MenuItem>
        <IconButton size="large" aria-label="show 4 new mails" color="inherit">
          <Badge badgeContent={4} color="error">
            <MailIcon />
          </Badge>
        </IconButton>
        <p>Messages</p>
      </MenuItem>
      <MenuItem>
        <IconButton
          size="large"
          aria-label="show 17 new notifications"
          color="inherit"
        >
          <Badge badgeContent={17} color="error">
            <NotificationsIcon />
          </Badge>
        </IconButton>
        <p>Notifications</p>
      </MenuItem>
      <MenuItem onClick={handleProfileMenuOpen}>
        <IconButton
          size="large"
          aria-label="account of current user"
          aria-controls="primary-search-account-menu"
          aria-haspopup="true"
          color="inherit"
        >
          <AccountCircle />
        </IconButton>
        <p>Profile</p>
      </MenuItem>
    </Menu>
  );

  return (
    <Box sx={{ flexGrow: 1 }}>
      <AppBar position="static" sx={{ backgroundColor: "#333", width: "100%" }}>
        <Toolbar>
          <IconButton
            size="large"
            edge="start"
            color="inherit"
            aria-label="open drawer"
            sx={{ mr: 2 }}
          >
            <MenuIcon />
          </IconButton>
          <Typography
            variant="h6"
            noWrap
            component="div"
            sx={{ display: { xs: "none", sm: "block", marginRight: "2rem" } }}
          >
            POC
          </Typography>
          {/* <Search>
            <SearchIconWrapper>
              <SearchIcon />
            </SearchIconWrapper>
            <StyledInputBase
              placeholder="Search…"
              inputProps={{ "aria-label": "search" }}
            />
          </Search> */}

          {visiblePages.map((page) => (
            <Button
              key={page.name}
              component={Link}
              href={page.path}
              onClick={handleMenuClose}
            >
              {page.name}
            </Button>
          ))}

          <Button
            id="docs-button"
            aria-controls={isDocsMenuOpen ? "docs-menu" : undefined}
            aria-haspopup="true"
            aria-expanded={isDocsMenuOpen ? "true" : undefined}
            onClick={handleDocsMenuOpen}
          >
            Docs
          </Button>
          <Menu
            id="docs-menu"
            anchorEl={docsAnchorEl}
            open={isDocsMenuOpen}
            onClose={handleDocsMenuClose}
            slotProps={{ list: { "aria-labelledby": "docs-button" } }}
          >
            {DOCS.map((doc) => (
              <MenuItem
                key={doc.slug}
                component={Link}
                href={`/docs/${doc.slug}`}
                onClick={handleDocsMenuClose}
              >
                {doc.title}
              </MenuItem>
            ))}
          </Menu>

          <Box sx={{ display: "flex", gap: 1, ml: 2, flexWrap: "wrap" }}>
            <Button
              color="inherit"
              variant={dataStore === "mongo" ? "contained" : "text"}
              onClick={() => setDataStore("mongo")}
              sx={{
                marginRight: "8px",
                textAlign: "center",
                display: "inline-block",
                backgroundColor:
                  dataStore === "mongo" ? "#091d39" : "transparent",
                "&:hover": { backgroundColor: "#1c4b8d" },
              }}
            >
              <img
                src="/img/mongo.png"
                width="18"
                height="32"
                style={{
                  height: "auto",
                  maxHeight: "32px",
                  display: "inline-block",
                }}
                alt="MongoDB Logo"
              />
              <div>MongoDB</div>
            </Button>
            <Button
              color="inherit"
              variant={dataStore === "cosmos" ? "contained" : "text"}
              onClick={() => setDataStore("cosmos")}
              sx={{
                marginRight: "8px",
                display: "inline-block",
                textAlign: "center",
                backgroundColor:
                  dataStore === "cosmos" ? "#091d39" : "transparent",
                "&:hover": { backgroundColor: "#1c4b8d" },
              }}
            >
              <img
                src="/img/cosmos.png"
                width="32"
                height="32"
                style={{
                  height: "auto",
                  maxHeight: "32px",
                  display: "inline-block",
                }}
                alt="Cosmos DB Logo"
              />
              <div>CosmosDB</div>
            </Button>
            {storeHealth && (
              <Tooltip
                title={`MongoDB: ${storeHealth.mongo ? "up" : "down"} · CosmosDB: ${storeHealth.cosmos ? "up" : "down"}`}
              >
                <Chip
                  size="small"
                  variant="outlined"
                  data-testid="serving-store"
                  label={servingLabel.text}
                  sx={{
                    alignSelf: "center",
                    color: "#fff",
                    borderColor: servingLabel.color,
                  }}
                />
              </Tooltip>
            )}
          </Box>

          <Box sx={{ flexGrow: 1 }} />

          {/* Inflight Session & Wi-Fi State Badge */}
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mr: 2 }}>
            <Tooltip
              title={`Click to toggle Wi-Fi State (Current: ${session?.wifiStatus ?? "offline"})`}
            >
              <Chip
                icon={
                  session?.wifiStatus === "authenticated" ? (
                    <WifiIcon
                      fontSize="small"
                      sx={{ color: "#4caf50 !important" }}
                    />
                  ) : (
                    <WifiOffIcon
                      fontSize="small"
                      sx={{ color: "#f44336 !important" }}
                    />
                  )
                }
                label={
                  session
                    ? `Wi-Fi: ${session.wifiStatus.toUpperCase()}`
                    : "Connecting..."
                }
                onClick={toggleWifiStatus}
                size="small"
                variant="outlined"
                sx={{
                  color: "#fff",
                  borderColor:
                    session?.wifiStatus === "authenticated"
                      ? "#4caf50"
                      : session?.wifiStatus === "throttled"
                        ? "#ff9800"
                        : "#f44336",
                  cursor: "pointer",
                  "&:hover": { backgroundColor: "rgba(255,255,255,0.08)" },
                }}
              />
            </Tooltip>
            {session?.allocatedTimeSeconds && (
              <Typography
                variant="caption"
                sx={{
                  display: { xs: "none", sm: "block" },
                  color: "text.secondary",
                  backgroundColor: "rgba(255,255,255,0.05)",
                  px: 1,
                  py: 0.5,
                  borderRadius: 1,
                }}
              >
                TTL: {Math.floor(session.allocatedTimeSeconds / 60)}m left
              </Typography>
            )}
          </Box>

          <Box
            sx={{ display: { xs: "none", md: "flex" }, alignItems: "center" }}
          >
            {!authLoading && !user && (
              <Button
                color="inherit"
                variant="outlined"
                size="small"
                onClick={handleSignIn}
                sx={{ mr: 1 }}
              >
                Sign in
              </Button>
            )}
            <IconButton
              size="large"
              aria-label="show 4 new mails"
              color="inherit"
            >
              <Badge badgeContent={4} color="error">
                <MailIcon />
              </Badge>
            </IconButton>
            <IconButton
              size="large"
              aria-label="show 17 new notifications"
              color="inherit"
            >
              <Badge badgeContent={17} color="error">
                <NotificationsIcon />
              </Badge>
            </IconButton>
            <IconButton
              size="large"
              edge="end"
              aria-label="account of current user"
              aria-controls={menuId}
              aria-haspopup="true"
              onClick={handleProfileMenuOpen}
              color="inherit"
            >
              {user ? (
                <Avatar sx={{ width: 32, height: 32, fontSize: 14 }}>
                  {getInitials(user.name)}
                </Avatar>
              ) : (
                <AccountCircle />
              )}
            </IconButton>
          </Box>
          <Box sx={{ display: { xs: "flex", md: "none" } }}>
            <IconButton
              size="large"
              aria-label="show more"
              aria-controls={mobileMenuId}
              aria-haspopup="true"
              onClick={handleMobileMenuOpen}
              color="inherit"
            >
              <MoreIcon />
            </IconButton>
          </Box>
        </Toolbar>
      </AppBar>
      {renderMobileMenu}
      {renderMenu}
    </Box>
  );
}
