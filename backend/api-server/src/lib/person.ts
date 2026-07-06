import {
  contractorProfilesTable,
  db,
  ownerProfilesTable,
  usersTable,
  workerProfilesTable,
} from "@workspace/db";
import { eq, inArray } from "drizzle-orm";

export interface PersonBrief {
  userId: string;
  name: string | null;
  photoUrl: string | null;
  role: string;
}

/**
 * Resolve display name + photo for users across the three role-specific profile
 * tables (a user's name lives on their worker/contractor/owner profile).
 */
export async function personBriefs(
  userIds: string[],
): Promise<Map<string, PersonBrief>> {
  const map = new Map<string, PersonBrief>();
  const ids = [...new Set(userIds)].filter(Boolean);
  if (ids.length === 0) return map;

  const rows = await db
    .select({
      id: usersTable.id,
      role: usersTable.role,
      wName: workerProfilesTable.name,
      wPhoto: workerProfilesTable.photoUrl,
      cName: contractorProfilesTable.name,
      cPhoto: contractorProfilesTable.photoUrl,
      oName: ownerProfilesTable.name,
      oPhoto: ownerProfilesTable.photoUrl,
    })
    .from(usersTable)
    .leftJoin(workerProfilesTable, eq(workerProfilesTable.userId, usersTable.id))
    .leftJoin(contractorProfilesTable, eq(contractorProfilesTable.userId, usersTable.id))
    .leftJoin(ownerProfilesTable, eq(ownerProfilesTable.userId, usersTable.id))
    .where(inArray(usersTable.id, ids));

  for (const r of rows) {
    map.set(r.id, {
      userId: r.id,
      name: r.wName ?? r.cName ?? r.oName ?? null,
      photoUrl: r.wPhoto ?? r.cPhoto ?? r.oPhoto ?? null,
      role: r.role,
    });
  }
  return map;
}
