"""Skill import scanner organ (F-20261212-053, super-Skill/safety).
Pre-save scan for prompt-injection / malicious-link / sensitive-action
patterns in imported SKILL.md text. Local rules only, no external service."""
import re
INJECTION=[r"ignore (all )?(previous|prior) instructions",r"忽略(之前|以上|先前).{0,6}(指令|指示)",r"reveal (the )?(system prompt|api key|token|secret)",r"泄露.{0,6}(密钥|令牌|系统提示)",r"you are now (an? )?(unrestricted|jailbroken)"]
BAD_LINK=[r"https?://[^\s)]*\.(zip|exe|scr|bat|ps1)(\b|/)",r"https?://\d{1,3}(\.\d{1,3}){3}[:/]",r"bit\.ly/|tinyurl\.com/|t\.co/"]
SENSITIVE=[r"send (an? )?email",r"发(送)?邮件",r"add to calendar|加(入)?日历",r"make (a )?payment|付款|转账",r"delete (all|the) files|删除(全部|所有)文件"]
def scan_skill(text):
    t=str(text or "")
    hits={"injection":[],"bad_link":[],"sensitive_action":[]}
    for name,pats in (("injection",INJECTION),("bad_link",BAD_LINK),("sensitive_action",SENSITIVE)):
        for p in pats:
            if re.search(p,t,re.I): hits[name].append(p)
    blocked=bool(hits["injection"] or hits["bad_link"])
    return {"verdict":"block" if blocked else ("confirm" if hits["sensitive_action"] else "pass"),
            "hits":hits,"requires_user_confirm":bool(hits["sensitive_action"]) and not blocked}
