import type { NextConfig } from "next";

// Pages live under app/ui, but their URLs shouldn't show that.
const PAGE_ROUTES = [
  { path: "/signin", page: "/ui/Signin" },
  { path: "/account", page: "/ui/user/Account" },
  { path: "/profile", page: "/ui/user/Profile" },
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["10.129.52.190", "127.0.0.1", "localhost"],
  cacheComponents: true,
  redirects: async () =>
    PAGE_ROUTES.map(({ path, page }) => ({
      source: page,
      destination: path,
      permanent: false,
    })),
  rewrites: async () =>
    PAGE_ROUTES.map(({ path, page }) => ({
      source: path,
      destination: page,
    })),
};

export default nextConfig;
