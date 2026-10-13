import { requirementFor } from "../lib/auth/policy";
import { buildSigninUrl } from "../lib/auth/return-to";
import type { Role } from "../lib/auth/session";

export interface NavPage {
  name: string;
  path: string;
  adminOnly?: boolean;
}

export const hasRole = (role: Role | undefined, needed: Role) =>
  role === needed;

export const navPagesFor = (pages: NavPage[], role: Role | undefined) =>
  pages.filter((page) => !page.adminOnly || hasRole(role, "admin"));

/** Sign-in link that brings the visitor back to the page they are on. */
export const signinHref = (pathname: string, search: string) =>
  buildSigninUrl(pathname + search);

/** After signing out, stay on pages a guest may see; leave ones that need a login. */
export const afterSignOutUrl = (pathname: string, search: string) =>
  requirementFor(pathname, "GET") === "public" ? pathname + search : "/";
