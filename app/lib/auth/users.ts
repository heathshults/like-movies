import { randomUUID } from "node:crypto";
import type { Container } from "@azure/cosmos";
import type { UserProfile } from "../../api/data/schema";
import { createCosmosClient } from "../db-clients";
import type { AuthUser, Role } from "./session";

/** A stored user. The hash and GitHub id never leave the server. */
export interface UserRecord extends UserProfile {
  role?: Role;
  passwordHash?: string;
  githubId?: string;
}

// Accounts live in Cosmos only, like sessions.
let users: Container | undefined;

function getUsers(): Container {
  const connectionString = process.env.COSMOS_CONNECTION_STRING?.trim();
  if (!connectionString) {
    throw new Error("COSMOS_CONNECTION_STRING must be set for user accounts.");
  }
  users ??= createCosmosClient(connectionString)
    .database(process.env.COSMOS_DATABASE ?? "EntertainmentSystemDB")
    .container("users");
  return users;
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export async function findUserByEmail(
  email: string,
): Promise<UserRecord | undefined> {
  const { resources } = await getUsers()
    .items.query<UserRecord>({
      query: "SELECT * FROM c WHERE LOWER(c.email) = @email",
      parameters: [{ name: "@email", value: normalizeEmail(email) }],
    })
    .fetchAll();
  return resources[0];
}

export async function findUserByGithubId(
  githubId: string,
): Promise<UserRecord | undefined> {
  const { resources } = await getUsers()
    .items.query<UserRecord>({
      query: "SELECT * FROM c WHERE c.githubId = @githubId",
      parameters: [{ name: "@githubId", value: githubId }],
    })
    .fetchAll();
  return resources[0];
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash?: string;
  githubId?: string;
  role?: Role;
}): Promise<UserRecord> {
  const user: UserRecord = {
    id: `user_${randomUUID()}`,
    name: input.name.trim(),
    email: normalizeEmail(input.email),
    favoriteGenres: [],
    createdAt: new Date().toISOString(),
    role: input.role ?? "standard",
    ...(input.passwordHash && { passwordHash: input.passwordHash }),
    ...(input.githubId && { githubId: input.githubId }),
  };
  await getUsers().items.create(user);
  return user;
}

/** Accounts created before roles existed are standard users. */
export const toAuthUser = (user: UserRecord): AuthUser => ({
  id: user.id,
  name: user.name,
  role: user.role ?? "standard",
});
