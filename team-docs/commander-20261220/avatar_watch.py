"""头像主线协同提醒样机（batch764）：只查不派，产出提醒判定与协同信文案。
阈值承工作模式 §10：空槽/头像停滞 >120s 空转警报；对方静默 >=600s 敲醒，>2400s 报掌舵人。"""
TARGET = 6
IDLE_ALERT_S = 120
PEER_KNOCK_S = 600
PEER_REPORT_S = 2400

def check(active, avatar_idle_s=0, empty_slot_s=0, peer_silent_s=0, seat="指挥官席"):
    missing = max(0, TARGET - active)
    alerts = []
    if missing:
        alerts.append(f"在制{active}条，缺{missing}条才满{TARGET}")
    if empty_slot_s > IDLE_ALERT_S:
        alerts.append(f"空槽{empty_slot_s//60}分钟>2分钟，空转警报入双账")
    if avatar_idle_s > IDLE_ALERT_S:
        alerts.append(f"头像停滞{avatar_idle_s//60}分钟>2分钟，主线停转")
    peer = None
    if peer_silent_s > PEER_REPORT_S:
        peer = "report_user"
    elif peer_silent_s >= PEER_KNOCK_S:
        peer = "knock_peer"
    verdict = "alert" if alerts else "ok"
    reminder = None
    if alerts or peer:
        reminder = {
            "channel": "协同信（信即门铃）",
            "title": f"提醒：{seat}头像主线" + ("空转警报" if alerts else "对方静默"),
            "body": "；".join(alerts) + (f"；对方静默{peer_silent_s//60}分钟，{'报掌舵人' if peer=='report_user' else '敲醒对方'}" if peer else "")
                    + "。先补位再回话，空槽分钟入双账。",
        }
    return {"verdict": verdict, "missing": missing, "alerts": alerts,
            "peer_action": peer, "reminder": reminder, "dispatch": False}

if __name__ == "__main__":
    import json, sys
    print(json.dumps(check(**json.loads(sys.argv[1])) if len(sys.argv) > 1 else check(6), ensure_ascii=False))
