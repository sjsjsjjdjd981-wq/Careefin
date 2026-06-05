import { Router, type Request, type Response, type NextFunction } from "express";
import { SignJWT, jwtVerify } from "jose";
import { pool } from "@workspace/db";
import crypto from "crypto";

const router = Router();

function getAdminSecret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET not set");
  return new TextEncoder().encode(s + ":admin-panel-v1");
}

async function requireAdmin(_req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = _req.headers.authorization ?? "";
  if (!header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    await jwtVerify(header.slice(7), getAdminSecret());
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

function generateCode(isAdmin: boolean): string {
  // Format: 8 random alphanumeric chars, e.g. "ehdk238g", "jd37dj80"
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const all = lower + digits;

  // Ensure at least 2 digits and 4 letters
  const letters = Array.from({ length: 5 }, () => lower[Math.floor(Math.random() * lower.length)]);
  const nums = Array.from({ length: 3 }, () => digits[Math.floor(Math.random() * digits.length)]);
  const mixed = [...letters, ...nums].sort(() => Math.random() - 0.5).join("");

  void all; // suppress unused var warning
  return isAdmin ? `ADMIN-${mixed}` : mixed;
}

// POST /api/admin/auth
router.post("/admin/auth", async (req: Request, res: Response): Promise<void> => {
  const { username, password } = req.body as { username: string; password: string };

  if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD) {
    res.status(500).json({ error: "Admin credentials not configured" });
    return;
  }

  if (username !== process.env.ADMIN_USERNAME || password !== process.env.ADMIN_PASSWORD) {
    await new Promise((r) => setTimeout(r, 600));
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }

  const token = await new SignJWT({ admin: true })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(getAdminSecret());

  res.json({ token });
});

// GET /api/admin/stats
router.get("/admin/stats", requireAdmin, async (_req: Request, res: Response): Promise<void> => {
  const client = await pool.connect();
  try {
    const [users, total, used, available, revoked] = await Promise.all([
      client.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM "User"'),
      client.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM "AccessCode"'),
      client.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM "AccessCode" WHERE status IN ('USER_USED', 'ADMIN_USED')`
      ),
      client.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM "AccessCode" WHERE status = 'AVAILABLE'`
      ),
      client.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM "AccessCode" WHERE status = 'REVOKED'`
      ),
    ]);
    res.json({
      users: users.rows[0].count,
      totalCodes: total.rows[0].count,
      usedCodes: used.rows[0].count,
      availableCodes: available.rows[0].count,
      revokedCodes: revoked.rows[0].count,
    });
  } finally {
    client.release();
  }
});

// GET /api/admin/codes
router.get("/admin/codes", requireAdmin, async (_req: Request, res: Response): Promise<void> => {
  const { rows } = await pool.query(
    `SELECT id, code, status, label, "usedAt", "createdAt"
     FROM "AccessCode"
     ORDER BY "createdAt" DESC`
  );
  res.json(rows);
});

// POST /api/admin/codes
router.post("/admin/codes", requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { code: customCode, isAdmin } = req.body as { code?: string; isAdmin?: boolean };
  const code = (customCode ?? "").trim().toUpperCase() || generateCode(!!isAdmin);

  if (code.length < 5) {
    res.status(400).json({ error: "Code must be at least 5 characters" });
    return;
  }

  const existing = await pool.query('SELECT id FROM "AccessCode" WHERE code = $1', [code]);
  if (existing.rows.length > 0) {
    res.status(400).json({ error: "This code already exists" });
    return;
  }

  const id = crypto.randomUUID();
  const { rows } = await pool.query(
    `INSERT INTO "AccessCode" (id, code, status, "createdAt")
     VALUES ($1, $2, 'AVAILABLE', NOW())
     RETURNING *`,
    [id, code]
  );
  res.status(201).json(rows[0]);
});

// PATCH /api/admin/codes/:id — revoke | restore | tag | untag
router.patch("/admin/codes/:id", requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const { action } = req.body as { action: string };

  if (!["revoke", "restore", "tag", "untag"].includes(action)) {
    res.status(400).json({ error: "Invalid action. Use revoke | restore | tag | untag" });
    return;
  }

  const existing = await pool.query('SELECT * FROM "AccessCode" WHERE id = $1', [id]);
  if (!existing.rows.length) {
    res.status(404).json({ error: "Code not found" });
    return;
  }

  const current = existing.rows[0] as { status: string };

  if (action === "revoke" && current.status !== "AVAILABLE") {
    res.status(400).json({ error: "Only available codes can be revoked" });
    return;
  }
  if (action === "restore" && current.status !== "REVOKED") {
    res.status(400).json({ error: "Only revoked codes can be restored" });
    return;
  }

  let query: string;
  let params: unknown[];

  if (action === "tag") {
    // Visual label only — status unchanged
    query = `UPDATE "AccessCode" SET label = 'admin_sold' WHERE id = $1 RETURNING *`;
    params = [id];
  } else if (action === "untag") {
    query = `UPDATE "AccessCode" SET label = NULL WHERE id = $1 RETURNING *`;
    params = [id];
  } else {
    query = `UPDATE "AccessCode" SET status = $1 WHERE id = $2 RETURNING *`;
    params = [action === "revoke" ? "REVOKED" : "AVAILABLE", id];
  }

  const { rows } = await pool.query(query, params);
  res.json(rows[0]);
});

// DELETE /api/admin/codes/:id
router.delete("/admin/codes/:id", requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;

  const existing = await pool.query('SELECT * FROM "AccessCode" WHERE id = $1', [id]);
  if (!existing.rows.length) {
    res.status(404).json({ error: "Code not found" });
    return;
  }

  const code = existing.rows[0] as { status: string; code: string };
  if (["USER_USED", "ADMIN_USED"].includes(code.status)) {
    res.status(400).json({ error: "Cannot delete a code that has been claimed by a user" });
    return;
  }

  await pool.query('DELETE FROM "AccessCode" WHERE id = $1', [id]);
  res.json({ deleted: true, id });
});

// POST /api/admin/codes/bulk — bulk actions on multiple codes
router.post("/admin/codes/bulk", requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { ids, action } = req.body as { ids?: string[]; action?: string };

  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ error: "ids must be a non-empty array" });
    return;
  }
  if (!["delete", "tag", "untag"].includes(action ?? "")) {
    res.status(400).json({ error: "Invalid action. Use delete | tag | untag" });
    return;
  }

  // Placeholders: $1, $2, ...
  const placeholders = ids.map((_, i) => `$${i + 1}`).join(", ");

  if (action === "delete") {
    // Skip codes claimed by users
    const { rows: deleted } = await pool.query(
      `DELETE FROM "AccessCode"
       WHERE id IN (${placeholders})
         AND status NOT IN ('USER_USED', 'ADMIN_USED')
       RETURNING id`,
      ids
    );
    res.json({ deleted: deleted.map((r: { id: string }) => r.id) });
    return;
  }

  const newLabel = action === "tag" ? "admin_sold" : null;
  const { rows: updated } = await pool.query(
    `UPDATE "AccessCode"
     SET label = $${ids.length + 1}
     WHERE id IN (${placeholders})
     RETURNING *`,
    [...ids, newLabel]
  );
  res.json({ updated });
});

// GET /api/admin/users
router.get("/admin/users", requireAdmin, async (_req: Request, res: Response): Promise<void> => {
  const { rows } = await pool.query(`
    SELECT u.id, u.email, u.name, u.role, u."createdAt", ac.code AS "accessCode"
    FROM "User" u
    LEFT JOIN "AccessCode" ac ON u."accessCodeId" = ac.id
    ORDER BY u."createdAt" DESC
    LIMIT 20
  `);
  res.json(rows);
});

export default router;
