import { Pool } from 'pg';
import { createSeedRequests, SEED_USERS } from './seed-data';
import type { AuditEvent, ChecklistItem, MisSnapshot, RequestComment, User, WorkflowRequest } from './types';

export interface RequestStore {
  mode: 'memory' | 'postgres';
  listUsers(): Promise<User[]>;
  findUserById(id: string): Promise<User | null>;
  listRequests(): Promise<WorkflowRequest[]>;
  findRequestById(id: string): Promise<WorkflowRequest | null>;
  nextCode(): Promise<string>;
  saveRequest(req: WorkflowRequest): Promise<void>;
  getReadNotificationIds(userId: string): Promise<Set<string>>;
  markNotificationsRead(userId: string, ids: string[]): Promise<void>;
  saveMisSnapshot(snap: MisSnapshot): Promise<void>;
  findMisSnapshotByCode(code: string): Promise<MisSnapshot | null>;
  listMisSnapshots(): Promise<MisSnapshot[]>;
  resetDemo(): Promise<void>;
}

// ------------------------------------------------------------------ In-Memory Store (Zero Infra)
class MemoryStore implements RequestStore {
  readonly mode = 'memory' as const;
  private users: User[] = [...SEED_USERS];
  private requests: Map<string, WorkflowRequest> = new Map();
  private readNotifications: Map<string, Set<string>> = new Map();
  private misSnapshots: Map<string, MisSnapshot> = new Map();
  private seq = 9;

  constructor() {
    for (const r of createSeedRequests()) this.requests.set(r.id, structuredClone(r));
  }

  async listUsers(): Promise<User[]> {
    return [...this.users];
  }

  async findUserById(id: string): Promise<User | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }

  async listRequests(): Promise<WorkflowRequest[]> {
    return [...this.requests.values()]
      .map((r) => structuredClone(r))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async findRequestById(id: string): Promise<WorkflowRequest | null> {
    const found = this.requests.get(id);
    return found ? structuredClone(found) : null;
  }

  async nextCode(): Promise<string> {
    this.seq += 1;
    return `REQ-2026-${String(this.seq).padStart(3, '0')}`;
  }

  async saveRequest(req: WorkflowRequest): Promise<void> {
    this.requests.set(req.id, structuredClone(req));
  }

  async getReadNotificationIds(userId: string): Promise<Set<string>> {
    return new Set(this.readNotifications.get(userId) ?? []);
  }

  async markNotificationsRead(userId: string, ids: string[]): Promise<void> {
    const set = this.readNotifications.get(userId) ?? new Set<string>();
    for (const id of ids) set.add(id);
    this.readNotifications.set(userId, set);
  }

  async saveMisSnapshot(snap: MisSnapshot): Promise<void> {
    this.misSnapshots.set(snap.verificationCode.toUpperCase(), structuredClone(snap));
  }

  async findMisSnapshotByCode(code: string): Promise<MisSnapshot | null> {
    const found = this.misSnapshots.get(code.trim().toUpperCase());
    return found ? structuredClone(found) : null;
  }

  async listMisSnapshots(): Promise<MisSnapshot[]> {
    return [...this.misSnapshots.values()]
      .map((s) => structuredClone(s))
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
  }

  async resetDemo(): Promise<void> {
    this.requests.clear();
    this.readNotifications.clear();
    this.seq = 9;
    for (const r of createSeedRequests()) this.requests.set(r.id, structuredClone(r));
  }
}

// ------------------------------------------------------------------ PostgreSQL / Supabase Store
class PostgresStore implements RequestStore {
  readonly mode = 'postgres' as const;
  private pool: Pool;
  private ready: Promise<void> | null = null;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString, max: 5 });
  }

  private async ensureSchema(): Promise<void> {
    if (!this.ready) {
      this.ready = this.init().catch((err) => {
        this.ready = null;
        throw err;
      });
    }
    return this.ready;
  }

  private async init(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS portal_users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('Creator', 'Reviewer')),
        designation TEXT NOT NULL,
        department TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS portal_requests (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        priority TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('Draft', 'Submitted', 'Approved', 'Rejected', 'Cancelled')),
        created_by TEXT NOT NULL REFERENCES portal_users(id),
        created_by_name TEXT NOT NULL,
        reviewed_by TEXT REFERENCES portal_users(id),
        reviewed_by_name TEXT,
        review_remarks TEXT,
        cancellation_reason TEXT,
        estimated_cost_usd DOUBLE PRECISION,
        due_date TEXT,
        extracted_meta JSONB,
        checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
        comments JSONB NOT NULL DEFAULT '[]'::jsonb,
        events JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL,
        submitted_at TIMESTAMPTZ,
        decided_at TIMESTAMPTZ
      );

      ALTER TABLE portal_requests ADD COLUMN IF NOT EXISTS checklist JSONB NOT NULL DEFAULT '[]'::jsonb;
      ALTER TABLE portal_requests ADD COLUMN IF NOT EXISTS comments JSONB NOT NULL DEFAULT '[]'::jsonb;

      CREATE TABLE IF NOT EXISTS portal_notification_reads (
        user_id TEXT NOT NULL,
        notification_id TEXT NOT NULL,
        PRIMARY KEY (user_id, notification_id)
      );

      CREATE TABLE IF NOT EXISTS portal_mis_reports (
        verification_code TEXT PRIMARY KEY,
        payload JSONB NOT NULL,
        issued_at TIMESTAMPTZ NOT NULL
      );
    `);

    for (const u of SEED_USERS) {
      await this.pool.query(
        `INSERT INTO portal_users (id, name, email, role, designation, department)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO NOTHING`,
        [u.id, u.name, u.email, u.role, u.designation, u.department],
      );
    }

    const { rows } = await this.pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM portal_requests');
    if (Number(rows[0]?.count ?? 0) === 0) {
      for (const req of createSeedRequests()) await this.upsertRequestRow(req);
    }
  }

  private async upsertRequestRow(r: WorkflowRequest): Promise<void> {
    await this.pool.query(
      `INSERT INTO portal_requests (
        id, code, title, description, category, priority, status,
        created_by, created_by_name, reviewed_by, reviewed_by_name,
        review_remarks, cancellation_reason, estimated_cost_usd, due_date,
        extracted_meta, checklist, comments, events, created_at, updated_at, submitted_at, decided_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17::jsonb,$18::jsonb,$19::jsonb,$20,$21,$22,$23
      )
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        category = EXCLUDED.category,
        priority = EXCLUDED.priority,
        status = EXCLUDED.status,
        reviewed_by = EXCLUDED.reviewed_by,
        reviewed_by_name = EXCLUDED.reviewed_by_name,
        review_remarks = EXCLUDED.review_remarks,
        cancellation_reason = EXCLUDED.cancellation_reason,
        estimated_cost_usd = EXCLUDED.estimated_cost_usd,
        due_date = EXCLUDED.due_date,
        extracted_meta = EXCLUDED.extracted_meta,
        checklist = EXCLUDED.checklist,
        comments = EXCLUDED.comments,
        events = EXCLUDED.events,
        updated_at = EXCLUDED.updated_at,
        submitted_at = EXCLUDED.submitted_at,
        decided_at = EXCLUDED.decided_at`,
      [
        r.id,
        r.code,
        r.title,
        r.description,
        r.category,
        r.priority,
        r.status,
        r.createdBy,
        r.createdByName,
        r.reviewedBy,
        r.reviewedByName,
        r.reviewRemarks,
        r.cancellationReason,
        r.estimatedCostUsd,
        r.dueDate,
        r.extractedMeta ? JSON.stringify(r.extractedMeta) : null,
        JSON.stringify(r.checklist ?? []),
        JSON.stringify(r.comments ?? []),
        JSON.stringify(r.events),
        r.createdAt,
        r.updatedAt,
        r.submittedAt,
        r.decidedAt,
      ],
    );
  }

  private mapRow(row: Record<string, unknown>): WorkflowRequest {
    const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : v ? String(v) : null);
    return {
      id: String(row.id),
      code: String(row.code),
      title: String(row.title),
      description: String(row.description),
      category: row.category as WorkflowRequest['category'],
      priority: row.priority as WorkflowRequest['priority'],
      status: row.status as WorkflowRequest['status'],
      createdBy: String(row.created_by),
      createdByName: String(row.created_by_name),
      reviewedBy: row.reviewed_by ? String(row.reviewed_by) : null,
      reviewedByName: row.reviewed_by_name ? String(row.reviewed_by_name) : null,
      reviewRemarks: row.review_remarks ? String(row.review_remarks) : null,
      cancellationReason: row.cancellation_reason ? String(row.cancellation_reason) : null,
      estimatedCostUsd: row.estimated_cost_usd === null ? null : Number(row.estimated_cost_usd),
      dueDate: row.due_date ? String(row.due_date) : null,
      extractedMeta: (row.extracted_meta as WorkflowRequest['extractedMeta']) ?? null,
      checklist: (row.checklist as ChecklistItem[]) ?? [],
      comments: (row.comments as RequestComment[]) ?? [],
      events: (row.events as AuditEvent[]) ?? [],
      createdAt: iso(row.created_at)!,
      updatedAt: iso(row.updated_at)!,
      submittedAt: iso(row.submitted_at),
      decidedAt: iso(row.decided_at),
    };
  }

  async listUsers(): Promise<User[]> {
    await this.ensureSchema();
    const { rows } = await this.pool.query('SELECT id, name, email, role, designation, department FROM portal_users ORDER BY role, name');
    return rows as User[];
  }

  async findUserById(id: string): Promise<User | null> {
    await this.ensureSchema();
    const { rows } = await this.pool.query('SELECT id, name, email, role, designation, department FROM portal_users WHERE id = $1', [id]);
    return (rows[0] as User | undefined) ?? null;
  }

  async listRequests(): Promise<WorkflowRequest[]> {
    await this.ensureSchema();
    const { rows } = await this.pool.query('SELECT * FROM portal_requests ORDER BY updated_at DESC');
    return rows.map((r) => this.mapRow(r));
  }

  async findRequestById(id: string): Promise<WorkflowRequest | null> {
    await this.ensureSchema();
    const { rows } = await this.pool.query('SELECT * FROM portal_requests WHERE id = $1', [id]);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async nextCode(): Promise<string> {
    await this.ensureSchema();
    const { rows } = await this.pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM portal_requests');
    const n = Number(rows[0]?.count ?? 0) + 1;
    return `REQ-2026-${String(n).padStart(3, '0')}`;
  }

  async saveRequest(req: WorkflowRequest): Promise<void> {
    await this.ensureSchema();
    await this.upsertRequestRow(req);
  }

  async getReadNotificationIds(userId: string): Promise<Set<string>> {
    await this.ensureSchema();
    const { rows } = await this.pool.query<{ notification_id: string }>(
      'SELECT notification_id FROM portal_notification_reads WHERE user_id = $1',
      [userId],
    );
    return new Set(rows.map((r) => r.notification_id));
  }

  async markNotificationsRead(userId: string, ids: string[]): Promise<void> {
    await this.ensureSchema();
    for (const id of ids) {
      await this.pool.query(
        'INSERT INTO portal_notification_reads (user_id, notification_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [userId, id],
      );
    }
  }

  async saveMisSnapshot(snap: MisSnapshot): Promise<void> {
    await this.ensureSchema();
    await this.pool.query(
      `INSERT INTO portal_mis_reports (verification_code, payload, issued_at)
       VALUES ($1, $2::jsonb, $3)
       ON CONFLICT (verification_code) DO NOTHING`,
      [snap.verificationCode.toUpperCase(), JSON.stringify(snap), snap.issuedAt],
    );
  }

  async findMisSnapshotByCode(code: string): Promise<MisSnapshot | null> {
    await this.ensureSchema();
    const { rows } = await this.pool.query<{ payload: MisSnapshot }>(
      'SELECT payload FROM portal_mis_reports WHERE verification_code = $1',
      [code.trim().toUpperCase()],
    );
    return rows[0]?.payload ?? null;
  }

  async listMisSnapshots(): Promise<MisSnapshot[]> {
    await this.ensureSchema();
    const { rows } = await this.pool.query<{ payload: MisSnapshot }>(
      'SELECT payload FROM portal_mis_reports ORDER BY issued_at DESC LIMIT 20',
    );
    return rows.map((r) => r.payload);
  }

  async resetDemo(): Promise<void> {
    await this.ensureSchema();
    await this.pool.query('TRUNCATE TABLE portal_requests, portal_notification_reads');
    for (const req of createSeedRequests()) await this.upsertRequestRow(req);
  }
}

declare global {
  var __prewiseStore: RequestStore | undefined;
}

export function getStore(): RequestStore {
  if (!globalThis.__prewiseStore) {
    const dbUrl = process.env.DATABASE_URL?.trim();
    globalThis.__prewiseStore = dbUrl ? new PostgresStore(dbUrl) : new MemoryStore();
  }
  return globalThis.__prewiseStore;
}

/** Test helper to isolate an in-memory store per test suite. */
export function createIsolatedMemoryStore(): RequestStore {
  return new MemoryStore();
}
