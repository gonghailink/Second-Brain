#!/usr/bin/env python3
"""总设置七语代码：默认英文，总设置唯一入口，服务端记忆，缺译回退英文。"""
LANGS = ["en", "zh", "es", "de", "fr", "ja", "ko"]  # 七语
DEFAULT = "en"
STRINGS = {
    "en": {"settings": "Settings", "language": "Language"},
    "zh": {"settings": "设置", "language": "语言"},
    "es": {"settings": "Ajustes", "language": "Idioma"},
    "de": {"settings": "Einstellungen", "language": "Sprache"},
    "fr": {"settings": "Paramètres", "language": "Langue"},
    "ja": {"settings": "設定", "language": "言語"},
    "ko": {"settings": "설정", "language": "언어"},
}

class LangStore:
    """服务端记忆：用户语言存服务端，跨设备一致。"""
    def __init__(self):
        self._by_user = {}
    def set(self, user, lang):
        if lang not in LANGS:
            return False
        self._by_user[user] = lang
        return True
    def get(self, user):
        return self._by_user.get(user, DEFAULT)

def t(lang, key):
    if lang not in LANGS:
        lang = DEFAULT
    return STRINGS.get(lang, {}).get(key) or STRINGS[DEFAULT].get(key, key)

def entry_points():
    return ["total-settings"]  # 唯一入口，无菜单双入口

def selftest():
    checks = []
    checks.append(len(LANGS) == 7)
    checks.append(DEFAULT == "en")
    checks.append(entry_points() == ["total-settings"])
    s = LangStore()
    checks.append(s.get("u1") == "en")
    checks.append(s.set("u1", "ja") and s.get("u1") == "ja")
    checks.append(not s.set("u1", "xx") and s.get("u1") == "ja")
    checks.append(t("zh", "language") == "语言")
    checks.append(t("xx", "language") == "Language")  # 回退英文
    checks.append(t("ko", "missing") == "missing")
    checks.append(all(t(l, "settings") for l in LANGS))
    passed = sum(checks)
    print(f"{passed}/{len(checks)}")
    return passed == len(checks)

if __name__ == "__main__":
    import sys
    sys.exit(0 if selftest() else 1)
