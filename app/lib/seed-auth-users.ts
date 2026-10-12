import type { UserRecord } from "./auth/users";
import { hashPassword } from "./auth/password";
import { PASSWORD_MIN_LENGTH } from "../ui/Signin/signinUtils";

type Env = Record<string, string | undefined>;

interface SeedAccount {
  label: string;
  nameDefault: string;
  emailVar: string;
  emailDefault: string;
  passwordVar: string;
  role: "admin" | "standard";
  id: string;
}

const ACCOUNTS: SeedAccount[] = [
  {
    label: "admin",
    nameDefault: "Admin User",
    emailVar: "SEED_ADMIN_EMAIL",
    emailDefault: "admin@example.com",
    passwordVar: "SEED_ADMIN_PASSWORD",
    role: "admin",
    id: "user_admin",
  },
  {
    label: "standard",
    nameDefault: "Standard User",
    emailVar: "SEED_USER_EMAIL",
    emailDefault: "user@example.com",
    passwordVar: "SEED_USER_PASSWORD",
    role: "standard",
    id: "user_standard",
  },
];

/**
 * Sign-in accounts for the seed. Passwords come from the environment, never the
 * source; an account whose password is missing or too short is skipped.
 */
export async function buildSeedAuthUsers(
  env: Env,
  warn: (message: string) => void,
  now: () => string = () => new Date().toISOString(),
): Promise<UserRecord[]> {
  const accounts: UserRecord[] = [];
  for (const account of ACCOUNTS) {
    const password = env[account.passwordVar];
    if (!password || password.length < PASSWORD_MIN_LENGTH) {
      warn(
        `Skipping the ${account.label} account: set ${account.passwordVar} (at least ${PASSWORD_MIN_LENGTH} characters).`,
      );
      continue;
    }
    accounts.push({
      id: account.id,
      name: account.nameDefault,
      email: (env[account.emailVar] ?? account.emailDefault)
        .trim()
        .toLowerCase(),
      favoriteGenres: [],
      createdAt: now(),
      role: account.role,
      // Hashing in sequence keeps memory use flat; there are only two accounts.
      passwordHash: await hashPassword(password),
    });
  }
  return accounts;
}
