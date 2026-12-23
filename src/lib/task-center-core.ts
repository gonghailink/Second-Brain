// AI创作中心·任务中心面: one cockpit face over the existing ERP
// work-order ledger (admin_events erp_order_*) and notification inbox
// (entry_events + ack ledger) — no parallel task store. Buckets:
// scheduled (created, not yet assigned / future scheduled_at),
// running (assigned), awaiting_decision (advanced, awaiting
// approve/reject; unknown states fail closed here, never running).
// Membership switch `task_center` decides: switch off locks titles,
// counts only. price stays null, sellable untouched.
export type TaskOrder = {
  order_id: string;
  title: string;
  creator: string;
  assignee: string;
  state: string;
  updated_at: number;
  scheduled_at?: number | null;
};
export type TaskNotification = {
  id: string;
  event: string;
  created_at: number;
  read: boolean;
};

export const TASK_CENTER_FEATURE = "task_center";

export function buildTaskCenter(input: {
  orders: TaskOrder[];
  notifications: TaskNotification[];
  switchAllowed: boolean;
  now: number;
}) {
  const scheduled: TaskOrder[] = [];
  const running: TaskOrder[] = [];
  const awaiting: TaskOrder[] = [];
  let done = 0;
  for (const o of input.orders) {
    if (o.state === "erp_order_approved" || o.state === "erp_order_rejected") done++;
    else if (
      o.state === "erp_order_created" ||
      (typeof o.scheduled_at === "number" && o.scheduled_at > input.now)
    )
      scheduled.push(o);
    else if (o.state === "erp_order_assigned") running.push(o);
    else awaiting.push(o); // advanced + unknown fail-closed
  }
  const counts = {
    scheduled: scheduled.length,
    running: running.length,
    awaiting_decision: awaiting.length,
  };
  const unread = input.notifications.filter((n) => !n.read).length;
  if (!input.switchAllowed) {
    return {
      locked: true,
      feature: TASK_CENTER_FEATURE,
      reason: "needs_entitlement",
      counts,
      scheduled: [] as TaskOrder[],
      running: [] as TaskOrder[],
      awaiting_decision: [] as TaskOrder[],
      unread_notifications: unread,
      done_count: done,
      price: null,
    };
  }
  return {
    locked: false,
    feature: TASK_CENTER_FEATURE,
    counts,
    scheduled,
    running,
    awaiting_decision: awaiting,
    unread_notifications: unread,
    done_count: done,
    price: null,
  };
}
