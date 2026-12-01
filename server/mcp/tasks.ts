/**
 * P4 — MCP Tasks extension (durable handles for long operations).
 * Task state is persisted as one JSON file (no queue, no new dependency):
 * the handle survives a client reconnect. Execution is cooperative; cancel
 * marks intent, it cannot interrupt an already-running HTTP call.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export type TaskStatus = 'working' | 'input_required' | 'completed' | 'failed' | 'cancelled';
export type McpTask = {
  taskId: string;
  tool: string;
  status: TaskStatus;
  createdAt: number;
  ttlMs: number;
  pollIntervalMs: number;
  message?: string;
  result?: unknown;
  error?: { code: number; message: string };
};

const DEFAULT_FILE = '.data/mcp-tasks.json';
const TTL_MS = 24 * 60 * 60_000;
const POLL_MS = 1000;

export class TaskStore {
  private readonly file: string;
  constructor(file: string = process.env.GSC_MCP_TASKS_FILE ?? DEFAULT_FILE) { this.file = file; }

  private all(): Record<string, McpTask> {
    try {
      return existsSync(this.file) ? JSON.parse(readFileSync(this.file, 'utf8')) as Record<string, McpTask> : {};
    } catch {
      return {};
    }
  }

  private save(rows: Record<string, McpTask>): void {
    mkdirSync(path.dirname(this.file), { recursive: true });
    writeFileSync(this.file, `${JSON.stringify(rows, null, 2)}\n`, 'utf8');
  }

  create(tool: string, message = 'working'): McpTask {
    const task: McpTask = {
      taskId: `task_${randomUUID()}`,
      tool, status: 'working', createdAt: Date.now(),
      ttlMs: TTL_MS, pollIntervalMs: POLL_MS, message,
    };
    const rows = this.all();
    rows[task.taskId] = task;
    this.prune(rows);
    this.save(rows);
    return task;
  }

  get(taskId: string): McpTask | null {
    const rows = this.all();
    const task = rows[taskId];
    if (!task) return null;
    if (task.status !== 'working' && task.status !== 'input_required'
      && Date.now() - task.createdAt > task.ttlMs) {
      delete rows[taskId];
      this.save(rows);
      return null;
    }
    return task;
  }

  list(): McpTask[] {
    return Object.values(this.all()).sort((a, b) => b.createdAt - a.createdAt);
  }

  update(taskId: string, patch: Partial<McpTask>): McpTask | null {
    const rows = this.all();
    const current = rows[taskId];
    if (!current) return null;
    const next = { ...current, ...patch };
    if (current.status === 'completed' || current.status === 'failed' || current.status === 'cancelled') {
      return current; // terminal states never change
    }
    rows[taskId] = next;
    this.save(rows);
    return next;
  }

  private prune(rows: Record<string, McpTask>): void {
    const cutoff = Date.now() - TTL_MS;
    for (const [id, task] of Object.entries(rows)) {
      if (task.createdAt < cutoff) delete rows[id];
    }
  }
}

export function createTaskResult(task: McpTask): Record<string, unknown> {
  return {
    resultType: 'task',
    task: {
      taskId: task.taskId, status: task.status,
      ttlMs: task.ttlMs, pollIntervalMs: task.pollIntervalMs,
      ...(task.message ? { statusMessage: task.message } : {}),
    },
  };
}

export function clientSupportsTasks(msg: { params?: Record<string, unknown> }): boolean {
  const meta = msg.params?._meta as { 'io.modelcontextprotocol/clientCapabilities'?: { extensions?: Record<string, unknown> } } | undefined;
  return Boolean(meta?.['io.modelcontextprotocol/clientCapabilities']?.extensions?.['io.modelcontextprotocol/tasks']);
}
