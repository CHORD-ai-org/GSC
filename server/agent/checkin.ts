/**
 * V3.3（0023）混合主动 check-in（CONVERSATION_SYSTEM_EXEC_PLAN.md Step 13）。
 * 默认关闭：仅对 `checkin_minutes > 0` 且**仍有未完成任务**的对话，在静置超过节奏后提醒一次。
 * 「动作重置计时」= 任何新消息刷新活动时间；`last_checkin_at` 防同一静置窗口重复提醒。
 * **绝不自动写**——提醒是一条 note 块，用户自己决定继续 / 先审阅 / 停止。
 */
import type { Database } from '../persistence/client.ts';
import {
  addMessage, conversationHasActiveTask, latestActivityAt,
  listConversationsForCheckin, markConversationCheckin,
} from '../repo/chat.ts';

export type CheckinReport = { fired: number; scanned: number };

export async function runConversationCheckins(db: Database, now: Date = new Date()): Promise<CheckinReport> {
  const convs = await listConversationsForCheckin(db);
  let fired = 0;
  for (const c of convs) {
    if (!(await conversationHasActiveTask(db, c.id))) continue;
    const activity = await latestActivityAt(db, c.id);
    if (!activity) continue;
    const cadenceMs = c.checkin_minutes * 60_000;
    if (now.getTime() - activity.getTime() < cadenceMs) continue; // 仍在活动窗口
    if (c.last_checkin_at && now.getTime() - c.last_checkin_at.getTime() < cadenceMs) continue; // 本窗口已提醒
    await addMessage(db, c.id, 'agent', '', [
      {
        kind: 'note',
        content: `进度提醒：继续执行、先审阅计划，还是停止？（已静置 ${c.checkin_minutes} 分钟）`,
      },
    ]);
    await markConversationCheckin(db, c.id, now);
    fired += 1;
  }
  return { fired, scanned: convs.length };
}
