"""Internationalisation contract for the cockpit skeleton.

The holographic Jarvis skin is attached later; this module fixes the
language contract first: the developed-country language set plus
Chinese (12 languages, default English, one switch button in general
settings), a closed message-key set for skeleton surfaces, named
fallback, and the evidence rule that a translation never impersonates
the original. Queries keep original and translated terms in parallel
(all-language gateway); answers use the user's language while the
original evidence and its language label are preserved. Preview only
resolves settings; it applies no skin and opens no camera.
"""

import cockpit_skeleton
import skeleton_chat_mode

# Same closed set as general settings; expanding it needs a chair
# ruling plus a registry row, never a silent skin-side addition.
LANGUAGES = [
    {"code": "en", "name": "English", "dir": "ltr"},
    {"code": "zh", "name": "中文", "dir": "ltr"},
    {"code": "ja", "name": "日本語", "dir": "ltr"},
    {"code": "ko", "name": "한국어", "dir": "ltr"},
    {"code": "de", "name": "Deutsch", "dir": "ltr"},
    {"code": "fr", "name": "Français", "dir": "ltr"},
    {"code": "es", "name": "Español", "dir": "ltr"},
    {"code": "pt", "name": "Português", "dir": "ltr"},
    {"code": "it", "name": "Italiano", "dir": "ltr"},
    {"code": "nl", "name": "Nederlands", "dir": "ltr"},
    {"code": "sv", "name": "Svenska", "dir": "ltr"},
    {"code": "pl", "name": "Polski", "dir": "ltr"},
]
LANGUAGE_CODES = [x["code"] for x in LANGUAGES]
DEFAULT_LANGUAGE = "en"
# Closed message keys every skeleton surface must carry in every
# language before the skin may render that language as complete.
MESSAGE_KEYS = [
    "centre_brain", "left_categories", "right_charts", "bottom_input",
    "chat_mode_toggle", "camera_consent", "camera_indicator",
    "reserved_grey", "verdict_pass", "verdict_fail", "verdict_pending",
    "named_rejection", "session_expired", "language_switch",
]
# Skeleton message catalogue: every closed key in every closed
# language (12 x 14 = 168). This completes the skeleton keys only;
# full cockpit UI copy is still untranslated and must not be
# claimed complete from this catalogue.
CATALOGUE = {
    "en": ["Centre brain", "Categories", "Charts", "Message input",
           "Text / AI face toggle", "Camera consent", "Camera on",
           "Reserved", "Pass", "Fail", "Pending",
           "Rejected: named reason", "Session expired", "Language"],
    "zh": ["中心大脑", "左栏分类", "右栏图表", "底部输入",
           "文字/AI脸切换", "摄像头同意", "摄像头已开启",
           "预留灰显", "过", "不过", "待补",
           "具名拒绝", "会话已过期", "语言切换"],
    "ja": ["中央ブレイン", "カテゴリ", "チャート", "メッセージ入力",
           "テキスト/AIフェイス切替", "カメラ同意", "カメラ使用中",
           "予約（無効）", "合格", "不合格", "保留",
           "理由付き拒否", "セッション期限切れ", "言語切替"],
    "ko": ["중앙 브레인", "카테고리", "차트", "메시지 입력",
           "텍스트/AI 얼굴 전환", "카메라 동의", "카메라 켜짐",
           "예약됨(비활성)", "통과", "실패", "보류",
           "사유 명시 거부", "세션 만료", "언어 전환"],
    "de": ["Zentrales Gehirn", "Kategorien", "Diagramme",
           "Nachrichteneingabe", "Text-/KI-Gesicht-Umschalter",
           "Kamera-Einwilligung", "Kamera aktiv", "Reserviert",
           "Bestanden", "Nicht bestanden", "Ausstehend",
           "Ablehnung mit Grund", "Sitzung abgelaufen",
           "Sprache wechseln"],
    "fr": ["Cerveau central", "Catégories", "Graphiques",
           "Saisie du message", "Bascule texte/visage IA",
           "Consentement caméra", "Caméra active", "Réservé",
           "Réussi", "Échoué", "En attente", "Refus motivé",
           "Session expirée", "Changer de langue"],
    "es": ["Cerebro central", "Categorías", "Gráficos",
           "Entrada de mensaje", "Alternar texto/rostro IA",
           "Consentimiento de cámara", "Cámara activa", "Reservado",
           "Aprobado", "No aprobado", "Pendiente",
           "Rechazo con motivo", "Sesión caducada", "Cambiar idioma"],
    "pt": ["Cérebro central", "Categorias", "Gráficos",
           "Entrada de mensagem", "Alternar texto/rosto IA",
           "Consentimento da câmara", "Câmara ativa", "Reservado",
           "Aprovado", "Reprovado", "Pendente", "Recusa com motivo",
           "Sessão expirada", "Mudar idioma"],
    "it": ["Cervello centrale", "Categorie", "Grafici",
           "Inserimento messaggio", "Interruttore testo/volto IA",
           "Consenso fotocamera", "Fotocamera attiva", "Riservato",
           "Superato", "Non superato", "In attesa", "Rifiuto motivato",
           "Sessione scaduta", "Cambia lingua"],
    "nl": ["Centraal brein", "Categorieën", "Grafieken",
           "Berichtinvoer", "Schakelaar tekst/AI-gezicht",
           "Cameratoestemming", "Camera aan", "Gereserveerd",
           "Geslaagd", "Niet geslaagd", "In behandeling",
           "Afwijzing met reden", "Sessie verlopen", "Taal wisselen"],
    "sv": ["Central hjärna", "Kategorier", "Diagram",
           "Meddelandeinmatning", "Växla text/AI-ansikte",
           "Kamerasamtycke", "Kamera på", "Reserverad",
           "Godkänd", "Ej godkänd", "Väntande", "Avslag med skäl",
           "Sessionen har gått ut", "Byt språk"],
    "pl": ["Centralny mózg", "Kategorie", "Wykresy",
           "Wpisywanie wiadomości", "Przełącznik tekst/twarz AI",
           "Zgoda na kamerę", "Kamera włączona", "Zarezerwowane",
           "Zaliczone", "Niezaliczone", "Oczekujące",
           "Odrzucenie z powodem", "Sesja wygasła", "Zmień język"],
}


# Face-label catalogue: the 34 blueprint face names in every closed
# language (12 x 34 = 408). This is the navigation layer of full UI
# copy; page body copy is still untranslated, so
# full_ui_copy_translated stays False.
FACE_IDS = [
    "membership_admin", "data_types", "teaching", "membership_shop",
    "internal_groups", "settings", "charts", "media", "appearance",
    "matrix", "market", "things", "erp", "alchemy", "junshi",
    "meaning", "aladdin", "bus", "brain", "runtime", "backup",
    "call", "safety", "engines", "office", "cloud", "licence",
    "education", "blueprint", "release", "registration", "privacy",
    "password_reset", "email_verification",
]
FACE_CATALOGUE = {
    "en": ["Member admin", "Data types", "Knowledge teaching",
           "Membership purchase in cockpit", "Two internal groups",
           "Personal settings", "Two chart types", "Media",
           "Dynamic skin & lock screen", "Matrix social",
           "Developer market", "Things interface", "ERP tickets",
           "Data alchemy shop", "Strategist dual-trend",
           "Meaning engine", "Aladdin collection", "Bus gateway",
           "Brain", "Runtime matrix", "Backup & storage", "Calls",
           "Safety & compliance", "Engine three abilities",
           "Collaborative office", "Cloud drive office",
           "Licence three locks", "Education P0",
           "Blueprint navigation map", "Deployment release gate",
           "Member registration", "User data sovereignty",
           "Password recovery", "Email verification"],
    "zh": ["会员管理员", "数据类型", "知识教学", "驾驶舱内会员购买",
           "两内部群", "个人中心设置", "线图两类", "媒体面",
           "动态皮肤锁屏", "矩阵社交", "开发者市场", "万物接口",
           "ERP工单", "数据炼金售卖部", "军师双势", "意义引擎",
           "阿拉丁采集", "总线gw", "大脑", "运行矩阵", "备份存储",
           "通话", "安全合规", "引擎三能力", "协同办公",
           "网盘云端办公", "许可三锁", "教育P0", "图纸导航总图",
           "部署放行闸", "会员注册", "用户数据主权", "找回密码",
           "邮箱验证"],
    "ja": ["会員管理", "データタイプ", "知識教育",
           "コックピット内会員購入", "内部グループ2件", "個人設定",
           "チャート2種", "メディア", "動的スキンとロック画面",
           "マトリクスソーシャル", "開発者マーケット",
           "モノのインターフェース", "ERPチケット",
           "データ錬金ショップ", "軍師双勢", "意味エンジン",
           "アラジン収集", "バスゲートウェイ", "ブレイン",
           "実行マトリクス", "バックアップとストレージ", "通話",
           "安全とコンプライアンス", "エンジン三能力", "協働オフィス",
           "クラウドドライブオフィス", "ライセンス三ロック",
           "教育P0", "設計図ナビマップ", "デプロイ解放ゲート",
           "会員登録", "ユーザーデータ主権", "パスワード復旧",
           "メール認証"],
    "ko": ["회원 관리자", "데이터 유형", "지식 교육",
           "조종석 내 회원 구매", "내부 그룹 2개", "개인 설정",
           "차트 두 종류", "미디어", "동적 스킨과 잠금 화면",
           "매트릭스 소셜", "개발자 마켓", "사물 인터페이스",
           "ERP 티켓", "데이터 연금 상점", "군사 쌍세", "의미 엔진",
           "알라딘 수집", "버스 게이트웨이", "브레인", "실행 매트릭스",
           "백업과 저장", "통화", "안전과 규정 준수", "엔진 세 능력",
           "협업 오피스", "클라우드 드라이브 오피스",
           "라이선스 세 잠금", "교육 P0", "설계도 탐색 지도",
           "배포 승인 게이트", "회원 가입", "사용자 데이터 주권",
           "비밀번호 복구", "이메일 인증"],
    "de": ["Mitgliederverwaltung", "Datentypen", "Wissenslehre",
           "Mitgliedschaftskauf im Cockpit", "Zwei interne Gruppen",
           "Persönliche Einstellungen", "Zwei Diagrammtypen", "Medien",
           "Dynamisches Design & Sperrbildschirm", "Matrix-Social",
           "Entwicklermarkt", "Dinge-Schnittstelle", "ERP-Tickets",
           "Datenalchemie-Shop", "Stratege Doppeltrend",
           "Bedeutungs-Engine", "Aladdin-Sammlung", "Bus-Gateway",
           "Gehirn", "Laufzeit-Matrix", "Sicherung & Speicher",
           "Anrufe", "Sicherheit & Compliance",
           "Engine drei Fähigkeiten", "Kollaboratives Büro",
           "Cloud-Laufwerk Büro", "Lizenz drei Schlösser",
           "Bildung P0", "Blaupausen-Navigationskarte",
           "Bereitstellungs-Freigabetor", "Mitgliederregistrierung",
           "Nutzerdaten-Souveränität", "Passwort-Wiederherstellung",
           "E-Mail-Verifizierung"],
    "fr": ["Admin des membres", "Types de données",
           "Enseignement des connaissances",
           "Achat d'adhésion dans le cockpit",
           "Deux groupes internes", "Paramètres personnels",
           "Deux types de graphiques", "Médias",
           "Thème dynamique et écran de verrouillage",
           "Social matriciel", "Marché des développeurs",
           "Interface des objets", "Tickets ERP",
           "Boutique d'alchimie des données",
           "Stratège double tendance", "Moteur de sens",
           "Collecte Aladdin", "Passerelle bus", "Cerveau",
           "Matrice d'exécution", "Sauvegarde et stockage", "Appels",
           "Sécurité et conformité", "Moteur trois capacités",
           "Bureau collaboratif", "Bureau disque cloud",
           "Licence trois verrous", "Éducation P0",
           "Carte de navigation des plans",
           "Porte de libération du déploiement",
           "Inscription des membres",
           "Souveraineté des données utilisateur",
           "Récupération du mot de passe",
           "Vérification de l'e-mail"],
    "es": ["Administrador de miembros", "Tipos de datos",
           "Enseñanza del conocimiento",
           "Compra de membresía en la cabina",
           "Dos grupos internos", "Ajustes personales",
           "Dos tipos de gráficos", "Medios",
           "Tema dinámico y pantalla de bloqueo", "Social matricial",
           "Mercado de desarrolladores", "Interfaz de cosas",
           "Tickets ERP", "Tienda de alquimia de datos",
           "Estratega doble tendencia", "Motor de significado",
           "Recolección Aladino", "Puerta de enlace bus", "Cerebro",
           "Matriz de ejecución", "Copia y almacenamiento", "Llamadas",
           "Seguridad y cumplimiento", "Motor tres capacidades",
           "Oficina colaborativa", "Oficina en la nube",
           "Licencia tres bloqueos", "Educación P0",
           "Mapa de navegación de planos",
           "Puerta de liberación de despliegue",
           "Registro de miembros",
           "Soberanía de datos del usuario",
           "Recuperación de contraseña",
           "Verificación de correo"],
    "pt": ["Administrador de membros", "Tipos de dados",
           "Ensino do conhecimento",
           "Compra de adesão no cockpit", "Dois grupos internos",
           "Definições pessoais", "Dois tipos de gráficos", "Média",
           "Tema dinâmico e ecrã de bloqueio", "Social matricial",
           "Mercado de programadores", "Interface das coisas",
           "Tickets ERP", "Loja de alquimia de dados",
           "Estratega dupla tendência", "Motor de significado",
           "Recolha Aladim", "Gateway bus", "Cérebro",
           "Matriz de execução", "Cópia e armazenamento", "Chamadas",
           "Segurança e conformidade", "Motor três capacidades",
           "Escritório colaborativo", "Escritório na nuvem",
           "Licença três bloqueios", "Educação P0",
           "Mapa de navegação de plantas",
           "Porta de libertação de implantação",
           "Registo de membros",
           "Soberania de dados do utilizador",
           "Recuperação de palavra-passe",
           "Verificação de e-mail"],
    "it": ["Amministratore membri", "Tipi di dati",
           "Insegnamento della conoscenza",
           "Acquisto abbonamento nella cabina",
           "Due gruppi interni", "Impostazioni personali",
           "Due tipi di grafici", "Media",
           "Tema dinamico e schermata di blocco",
           "Social matriciale", "Mercato sviluppatori",
           "Interfaccia delle cose", "Ticket ERP",
           "Negozio di alchimia dei dati",
           "Stratega doppia tendenza", "Motore di significato",
           "Raccolta Aladino", "Gateway bus", "Cervello",
           "Matrice di esecuzione", "Backup e archiviazione",
           "Chiamate", "Sicurezza e conformità",
           "Motore tre capacità", "Ufficio collaborativo",
           "Ufficio cloud", "Licenza tre blocchi", "Istruzione P0",
           "Mappa di navigazione progetti",
           "Cancello di rilascio distribuzione",
           "Registrazione membri",
           "Sovranità dei dati utente",
           "Recupero password", "Verifica e-mail"],
    "nl": ["Ledenbeheerder", "Gegevenstypen", "Kennisles",
           "Lidmaatschap kopen in cockpit", "Twee interne groepen",
           "Persoonlijke instellingen", "Twee grafiektypen", "Media",
           "Dynamisch thema & vergrendelscherm", "Matrix-sociaal",
           "Ontwikkelaarsmarkt", "Dingen-interface", "ERP-tickets",
           "Data-alchemiewinkel", "Strateeg dubbele trend",
           "Betekenis-engine", "Aladdin-verzameling", "Bus-gateway",
           "Brein", "Runtime-matrix", "Back-up & opslag",
           "Gesprekken", "Veiligheid & naleving",
           "Engine drie vermogens", "Samenwerkingskantoor",
           "Cloudkantoor", "Licentie drie sloten", "Onderwijs P0",
           "Blauwdruk-navigatiekaart", "Implementatievrijgavepoort",
           "Ledenregistratie", "Soevereiniteit gebruikersgegevens",
           "Wachtwoordherstel", "E-mailverificatie"],
    "sv": ["Medlemsadministratör", "Datatyper", "Kunskapsundervisning",
           "Medlemsköp i cockpit", "Två interna grupper",
           "Personliga inställningar", "Två diagramtyper", "Media",
           "Dynamiskt tema & låsskärm", "Matris-social",
           "Utvecklarmarknad", "Sakernas gränssnitt", "ERP-ärenden",
           "Dataalkemibutik", "Strateg dubbeltrend",
           "Betydelsemotor", "Aladdin-insamling", "Bussgateway",
           "Hjärna", "Körningsmatris", "Säkerhetskopia & lagring",
           "Samtal", "Säkerhet & efterlevnad",
           "Motor tre förmågor", "Samarbetskontor", "Molnkontor",
           "Licens tre lås", "Utbildning P0",
           "Ritningsnavigeringskarta", "Distributionsfrigivningsgrind",
           "Medlemsregistrering", "Användardatasuveränitet",
           "Lösenordsåterställning", "E-postverifiering"],
    "pl": ["Administrator członków", "Typy danych",
           "Nauczanie wiedzy", "Zakup członkostwa w kokpicie",
           "Dwie grupy wewnętrzne", "Ustawienia osobiste",
           "Dwa typy wykresów", "Media",
           "Dynamiczny motyw i ekran blokady",
           "Społeczność matrycowa", "Rynek programistów",
           "Interfejs rzeczy", "Zgłoszenia ERP",
           "Sklep alchemii danych", "Strateg podwójny trend",
           "Silnik znaczenia", "Zbiór Aladyna", "Brama magistrali",
           "Mózg", "Matryca wykonania", "Kopia i przechowywanie",
           "Połączenia", "Bezpieczeństwo i zgodność",
           "Silnik trzy zdolności", "Biuro współpracy",
           "Biuro w chmurze", "Licencja trzy zamki", "Edukacja P0",
           "Mapa nawigacji planów", "Brama zwolnienia wdrożenia",
           "Rejestracja członków", "Suwerenność danych użytkownika",
           "Odzyskiwanie hasła", "Weryfikacja e-mail"],
}

# Login page body copy: first page-body face translated in full
# (12 x 9 = 108). Other page bodies remain untranslated, so
# full_ui_copy_translated stays False. Banner keeps the hard-gate
# tokens sellable=0 / charging=false verbatim in every language.
LOGIN_KEYS = ["title", "banner", "email", "password", "submit",
              "demo_note", "formal_note", "register", "forgot"]
LOGIN_CATALOGUE = {
    "en": ["Member admin sign-in",
           "Local demo · not deployed · sample data · sellable=0 · charging=false",
           "Email", "Password", "Sign in",
           "Local demo password: demo-admin (production must switch to formal auth, helmsman release)",
           "Formal auth mode: demo sign-in is closed",
           "Member registration", "Forgot password"],
    "zh": ["会员管理员登录",
           "本地演示 · 未部署 · 样本数据 · sellable=0 · charging=false",
           "邮箱", "密码", "登录",
           "本地演示密码：demo-admin（生产部署须换正式鉴权，掌舵人放行）",
           "正式鉴权模式：演示登录已关死",
           "会员注册", "找回密码"],
    "ja": ["会員管理ログイン",
           "ローカルデモ · 未デプロイ · サンプルデータ · sellable=0 · charging=false",
           "メール", "パスワード", "ログイン",
           "ローカルデモパスワード：demo-admin（本番は正式認証へ切替、掌舵人の承認が必要）",
           "正式認証モード：デモログインは無効",
           "会員登録", "パスワード復旧"],
    "ko": ["회원 관리자 로그인",
           "로컬 데모 · 미배포 · 샘플 데이터 · sellable=0 · charging=false",
           "이메일", "비밀번호", "로그인",
           "로컬 데모 비밀번호: demo-admin (운영은 정식 인증으로 전환, 선장의 승인 필요)",
           "정식 인증 모드: 데모 로그인 비활성화",
           "회원 가입", "비밀번호 복구"],
    "de": ["Mitgliederverwaltung Anmeldung",
           "Lokale Demo · nicht bereitgestellt · Beispieldaten · sellable=0 · charging=false",
           "E-Mail", "Passwort", "Anmelden",
           "Lokales Demo-Passwort: demo-admin (Produktion braucht formale Authentifizierung, Freigabe des Steuermanns)",
           "Formaler Auth-Modus: Demo-Anmeldung ist geschlossen",
           "Mitgliederregistrierung", "Passwort vergessen"],
    "fr": ["Connexion admin des membres",
           "Démo locale · non déployé · données d'exemple · sellable=0 · charging=false",
           "E-mail", "Mot de passe", "Se connecter",
           "Mot de passe démo local : demo-admin (production : auth formelle requise, accord du timonier)",
           "Mode auth formelle : connexion démo fermée",
           "Inscription des membres", "Mot de passe oublié"],
    "es": ["Acceso admin de miembros",
           "Demo local · no desplegado · datos de ejemplo · sellable=0 · charging=false",
           "Correo", "Contraseña", "Iniciar sesión",
           "Contraseña demo local: demo-admin (producción requiere auth formal, aprobación del timonel)",
           "Modo auth formal: acceso demo cerrado",
           "Registro de miembros", "Recuperar contraseña"],
    "pt": ["Entrada admin de membros",
           "Demo local · não implantado · dados de exemplo · sellable=0 · charging=false",
           "E-mail", "Palavra-passe", "Entrar",
           "Palavra-passe demo local: demo-admin (produção exige auth formal, aprovação do timoneiro)",
           "Modo auth formal: entrada demo fechada",
           "Registo de membros", "Recuperar palavra-passe"],
    "it": ["Accesso admin membri",
           "Demo locale · non distribuito · dati di esempio · sellable=0 · charging=false",
           "E-mail", "Password", "Accedi",
           "Password demo locale: demo-admin (produzione: auth formale richiesta, approvazione del timoniere)",
           "Modalità auth formale: accesso demo chiuso",
           "Registrazione membri", "Password dimenticata"],
    "nl": ["Inloggen ledenbeheer",
           "Lokale demo · niet uitgerold · voorbeeldgegevens · sellable=0 · charging=false",
           "E-mail", "Wachtwoord", "Inloggen",
           "Lokaal demowachtwoord: demo-admin (productie vereist formele auth, vrijgave van de roerganger)",
           "Formele auth-modus: demo-inloggen is gesloten",
           "Ledenregistratie", "Wachtwoord vergeten"],
    "sv": ["Inloggning medlemsadmin",
           "Lokal demo · ej driftsatt · exempeldata · sellable=0 · charging=false",
           "E-post", "Lösenord", "Logga in",
           "Lokalt demolösenord: demo-admin (produktion kräver formell auth, rorsmans godkännande)",
           "Formellt auth-läge: demoinloggning är stängd",
           "Medlemsregistrering", "Glömt lösenord"],
    "pl": ["Logowanie admina członków",
           "Lokalne demo · niewdrożone · dane przykładowe · sellable=0 · charging=false",
           "E-mail", "Hasło", "Zaloguj",
           "Lokalne hasło demo: demo-admin (produkcja wymaga formalnego auth, zgoda sternika)",
           "Tryb formalnego auth: logowanie demo zamknięte",
           "Rejestracja członków", "Odzyskiwanie hasła"],
}


def login_catalogue():
    return {code: dict(zip(LOGIN_KEYS, LOGIN_CATALOGUE[code]))
            for code in LANGUAGE_CODES}


def login_catalogue_closure():
    return (set(LOGIN_CATALOGUE) == set(LANGUAGE_CODES)
            and len(LOGIN_KEYS) == len(set(LOGIN_KEYS))
            and all(len(LOGIN_CATALOGUE[c]) == len(LOGIN_KEYS)
                    and all(isinstance(v, str) and v.strip()
                            for v in LOGIN_CATALOGUE[c])
                    and "sellable=0" in LOGIN_CATALOGUE[c][1]
                    and "charging=false" in LOGIN_CATALOGUE[c][1]
                    for c in LANGUAGE_CODES))


def login_copy(language="zh"):
    """Resolve login body copy; unknown language named-fallbacks to en."""
    code = (language or "").strip()
    fallback = code not in LANGUAGE_CODES
    if fallback:
        code = DEFAULT_LANGUAGE
    return code, dict(zip(LOGIN_KEYS, LOGIN_CATALOGUE[code])), fallback


# Forgot-password page body copy: second page-body face translated
# in full (12 x 14 = 168). Other page bodies remain untranslated,
# so full_ui_copy_translated stays False. Banner keeps hard-gate
# tokens sellable=0 / charging=false verbatim in every language.
FORGOT_KEYS = ["title", "banner", "body", "email", "submit",
               "pending_heading", "empty", "col_email",
               "col_canonical", "col_state", "col_expires",
               "blockers_label", "back_cockpit", "admin_login"]
FORGOT_CATALOGUE = {
    "en": ["Password recovery (enumeration-safe \u00b7 local sample \u00b7 not deployed)",
           "Local sample demo \u00b7 not deployed \u00b7 sellable=0 \u00b7 charging=false \u00b7 true numbers 0/118",
           "Submitting only registers a pending email delivery: the same result whether the email exists or not, never revealing whether an account exists; no email is sent and no password is changed, the reset token is kept hash-only and expires in 30 minutes, and a new request voids the old token; pending records persist hash-only (0600 with MEMBER_ADMIN_PASSWORD_RESET_PATH, restored on restart; memory sample without a path). Formal reset waits for email delivery wiring, formal auth, cockpit review and helmsman release.",
           "Email", "Register password recovery",
           "Pending resets (admin visible \u00b7 not executed)",
           "No pending resets (local sample)",
           "Email", "Canonical email", "State", "Expiry timestamp",
           "Blockers", "Back to cockpit", "Admin sign-in"],
    "zh": ["\u627e\u56de\u5bc6\u7801\uff08\u9632\u679a\u4e3e \u00b7 \u672c\u5730\u6837\u672c \u00b7 \u672a\u90e8\u7f72\uff09",
           "\u672c\u5730\u6837\u672c\u6f14\u793a \u00b7 \u672a\u90e8\u7f72 \u00b7 sellable=0 \u00b7 charging=false \u00b7 \u771f\u65700/118",
           "\u63d0\u4ea4\u53ea\u767b\u8bb0\u5f85\u90ae\u4ef6\u6295\u9012\uff1a\u90ae\u7bb1\u5b58\u5728\u4e0e\u5426\u8fd4\u56de\u540c\u4e00\u7ed3\u679c\uff0c\u4e0d\u66b4\u9732\u8d26\u53f7\u662f\u5426\u5b58\u5728\uff1b\u4e0d\u53d1\u90ae\u4ef6\u3001\u4e0d\u6539\u5bc6\u7801\uff0c\u91cd\u7f6e\u4ee4\u724c\u53ea\u7559\u54c8\u5e0c\u300130\u5206\u949f\u8fc7\u671f\uff0c\u65b0\u8bf7\u6c42\u4f5c\u5e9f\u65e7\u4ee4\u724c\uff1b\u5f85\u5904\u7406\u54c8\u5e0c-only\u843d\u76d8\uff08\u7ed9 MEMBER_ADMIN_PASSWORD_RESET_PATH \u65f60600\u91cd\u542f\u6062\u590d\uff0c\u65e0\u8def\u5f84\u5185\u5b58\u6837\u672c\uff09\u3002\u6b63\u5f0f\u91cd\u7f6e\u7b49\u90ae\u4ef6\u6295\u9012\u63a5\u7ebf\u3001\u6b63\u5f0f\u9274\u6743\u3001\u9a7e\u9a76\u8231\u5b8c\u6210\u4eb2\u770b\u4e0e\u638c\u8215\u4eba\u653e\u884c\u3002",
           "\u90ae\u7bb1", "\u767b\u8bb0\u627e\u56de\u5bc6\u7801",
           "\u5f85\u6295\u9012\u91cd\u7f6e\uff08\u7ba1\u7406\u5458\u53ef\u89c1 \u00b7 \u672a\u6267\u884c\uff09",
           "\u6682\u65e0\u5f85\u6295\u9012\u91cd\u7f6e\uff08\u672c\u5730\u6837\u672c\uff09",
           "\u90ae\u7bb1", "\u5f52\u4e00\u90ae\u7bb1", "\u72b6\u6001", "\u8fc7\u671f\u65f6\u95f4\u6233",
           "\u5361\u70b9", "\u56de\u9a7e\u9a76\u8231", "\u7ba1\u7406\u5458\u767b\u5f55"],
    "ja": ["\u30d1\u30b9\u30ef\u30fc\u30c9\u5fa9\u65e7\uff08\u5217\u6319\u9632\u6b62 \u00b7 \u30ed\u30fc\u30ab\u30eb\u30b5\u30f3\u30d7\u30eb \u00b7 \u672a\u30c7\u30d7\u30ed\u30a4\uff09",
           "\u30ed\u30fc\u30ab\u30eb\u30b5\u30f3\u30d7\u30eb \u00b7 \u672a\u30c7\u30d7\u30ed\u30a4 \u00b7 sellable=0 \u00b7 charging=false \u00b7 \u771f\u6570 0/118",
           "\u9001\u4fe1\u306f\u30e1\u30fc\u30eb\u914d\u9001\u5f85\u3061\u306e\u767b\u9332\u306e\u307f\uff1a\u30e1\u30fc\u30eb\u306e\u6709\u7121\u306b\u304b\u304b\u308f\u3089\u305a\u540c\u3058\u7d50\u679c\u3092\u8fd4\u3057\u3001\u30a2\u30ab\u30a6\u30f3\u30c8\u306e\u6709\u7121\u3092\u660e\u304b\u3055\u306a\u3044\u3002\u30e1\u30fc\u30eb\u306f\u9001\u3089\u305a\u30d1\u30b9\u30ef\u30fc\u30c9\u3082\u5909\u3048\u306a\u3044\u3002\u30ea\u30bb\u30c3\u30c8\u30c8\u30fc\u30af\u30f3\u306f\u30cf\u30c3\u30b7\u30e5\u306e\u307f\u4fdd\u5b58\u305730\u5206\u3067\u671f\u9650\u5207\u308c\u3001\u65b0\u8981\u6c42\u3067\u65e7\u30c8\u30fc\u30af\u30f3\u306f\u7121\u52b9\u3002\u4fdd\u7559\u4e2d\u306f\u30cf\u30c3\u30b7\u30e5\u306e\u307f\u4fdd\u5b58\uff08MEMBER_ADMIN_PASSWORD_RESET_PATH \u6307\u5b9a\u6642 0600\u3001\u518d\u8d77\u52d5\u5f8c\u5fa9\u5143\u3002\u30d1\u30b9\u306a\u3057\u306f\u30e1\u30e2\u30ea\u30b5\u30f3\u30d7\u30eb\uff09\u3002\u6b63\u5f0f\u30ea\u30bb\u30c3\u30c8\u306f\u30e1\u30fc\u30eb\u914d\u9001\u63a5\u7d9a\u3001\u6b63\u5f0f\u8a8d\u8a3c\u3001\u30b3\u30c3\u30af\u30d4\u30c3\u30c8\u78ba\u8a8d\u3068\u64cd\u8235\u8005\u306e\u627f\u8a8d\u5f85\u3061\u3002",
           "\u30e1\u30fc\u30eb", "\u30d1\u30b9\u30ef\u30fc\u30c9\u5fa9\u65e7\u3092\u767b\u9332",
           "\u914d\u9001\u5f85\u3061\u30ea\u30bb\u30c3\u30c8\uff08\u7ba1\u7406\u8005\u306e\u307f \u00b7 \u672a\u5b9f\u884c\uff09",
           "\u914d\u9001\u5f85\u3061\u306a\u3057\uff08\u30ed\u30fc\u30ab\u30eb\u30b5\u30f3\u30d7\u30eb\uff09",
           "\u30e1\u30fc\u30eb", "\u6b63\u898f\u5316\u30e1\u30fc\u30eb", "\u72b6\u614b", "\u671f\u9650\u30bf\u30a4\u30e0\u30b9\u30bf\u30f3\u30d7",
           "\u30d6\u30ed\u30c3\u30ab\u30fc", "\u30b3\u30c3\u30af\u30d4\u30c3\u30c8\u3078\u623b\u308b", "\u7ba1\u7406\u8005\u30ed\u30b0\u30a4\u30f3"],
    "ko": ["\ube44\ubc00\ubc88\ud638 \ubcf5\uad6c (\uc5f4\uac70 \ubc29\uc9c0 \u00b7 \ub85c\uceec \uc0d8\ud50c \u00b7 \ubbf8\ubc30\ud3ec)",
           "\ub85c\uceec \uc0d8\ud50c \ub370\ubaa8 \u00b7 \ubbf8\ubc30\ud3ec \u00b7 sellable=0 \u00b7 charging=false \u00b7 \uc2e4\uc218 0/118",
           "\uc81c\ucd9c\uc740 \uc774\uba54\uc77c \ubc1c\uc1a1 \ub300\uae30 \ub4f1\ub85d\ub9cc \ud569\ub2c8\ub2e4: \uc774\uba54\uc77c \uc874\uc7ac \uc5ec\ubd80\uc640 \ubb34\uad00\ud558\uac8c \uac19\uc740 \uacb0\uacfc\ub97c \ubc18\ud658\ud558\uba70 \uacc4\uc815 \uc874\uc7ac \uc5ec\ubd80\ub97c \ub4dc\ub7ec\ub0b4\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4. \uc774\uba54\uc77c\uc744 \ubcf4\ub0b4\uc9c0 \uc54a\uace0 \ube44\ubc00\ubc88\ud638\ub3c4 \ubc14\uafb8\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4. \uc7ac\uc124\uc815 \ud1a0\ud070\uc740 \ud574\uc2dc\ub9cc \ubcf4\uad00\ud558\uba70 30\ubd84 \ud6c4 \ub9cc\ub8cc\ub418\uace0, \uc0c8 \uc694\uccad\uc740 \uc774\uc804 \ud1a0\ud070\uc744 \ubb34\ud6a8\ud654\ud569\ub2c8\ub2e4. \ub300\uae30 \uae30\ub85d\uc740 \ud574\uc2dc\ub9cc \uc800\uc7a5\ub429\ub2c8\ub2e4(MEMBER_ADMIN_PASSWORD_RESET_PATH \uc9c0\uc815 \uc2dc 0600, \uc7ac\uc2dc\uc791 \ud6c4 \ubcf5\uc6d0; \uacbd\ub85c \uc5c6\uc73c\uba74 \uba54\ubaa8\ub9ac \uc0d8\ud50c). \uc815\uc2dd \uc7ac\uc124\uc815\uc740 \uc774\uba54\uc77c \ubc1c\uc1a1 \uc5f0\uacb0, \uc815\uc2dd \uc778\uc99d, \ucf54\ud06c\ud54f \ud655\uc778\uacfc \uc120\uc7a5 \uc2b9\uc778\uc744 \uae30\ub2e4\ub9bd\ub2c8\ub2e4.",
           "\uc774\uba54\uc77c", "\ube44\ubc00\ubc88\ud638 \ubcf5\uad6c \ub4f1\ub85d",
           "\ubc1c\uc1a1 \ub300\uae30 \uc7ac\uc124\uc815 (\uad00\ub9ac\uc790\ub9cc \u00b7 \ubbf8\uc2e4\ud589)",
           "\ubc1c\uc1a1 \ub300\uae30 \uc5c6\uc74c (\ub85c\uceec \uc0d8\ud50c)",
           "\uc774\uba54\uc77c", "\uc815\uaddc\ud654 \uc774\uba54\uc77c", "\uc0c1\ud0dc", "\ub9cc\ub8cc \ud0c0\uc784\uc2a4\ud0ec\ud504",
           "\ube14\ub85c\ucee4", "\ucf54\ud06c\ud54f\uc73c\ub85c", "\uad00\ub9ac\uc790 \ub85c\uadf8\uc778"],
    "de": ["Passwort-Wiederherstellung (enumerationssicher \u00b7 lokale Probe \u00b7 nicht bereitgestellt)",
           "Lokale Demo \u00b7 nicht bereitgestellt \u00b7 sellable=0 \u00b7 charging=false \u00b7 wahre Zahlen 0/118",
           "Absenden registriert nur eine ausstehende E-Mail-Zustellung: gleiches Ergebnis, ob die E-Mail existiert oder nicht, ohne zu verraten, ob ein Konto existiert; es wird keine E-Mail gesendet und kein Passwort ge\u00e4ndert, das Reset-Token wird nur als Hash gehalten und l\u00e4uft in 30 Minuten ab, eine neue Anfrage macht das alte Token ung\u00fcltig; ausstehende Datens\u00e4tze nur als Hash gespeichert (0600 mit MEMBER_ADMIN_PASSWORD_RESET_PATH, nach Neustart wiederhergestellt; ohne Pfad Speicherprobe). Formales Zur\u00fccksetzen wartet auf E-Mail-Anbindung, formale Authentifizierung, Cockpit-Pr\u00fcfung und Freigabe des Steuermanns.",
           "E-Mail", "Passwort-Wiederherstellung registrieren",
           "Ausstehende Resets (nur Admin \u00b7 nicht ausgef\u00fchrt)",
           "Keine ausstehenden Resets (lokale Probe)",
           "E-Mail", "Kanonische E-Mail", "Status", "Ablaufzeitstempel",
           "Blocker", "Zur\u00fcck zum Cockpit", "Admin-Anmeldung"],
    "fr": ["R\u00e9cup\u00e9ration du mot de passe (anti-\u00e9num\u00e9ration \u00b7 \u00e9chantillon local \u00b7 non d\u00e9ploy\u00e9)",
           "D\u00e9mo locale \u00b7 non d\u00e9ploy\u00e9 \u00b7 sellable=0 \u00b7 charging=false \u00b7 chiffres r\u00e9els 0/118",
           "L'envoi enregistre seulement un e-mail en attente : m\u00eame r\u00e9sultat que l'adresse existe ou non, sans r\u00e9v\u00e9ler si un compte existe ; aucun e-mail n'est envoy\u00e9 et aucun mot de passe n'est chang\u00e9, le jeton de r\u00e9initialisation est gard\u00e9 en hachage seul et expire en 30 minutes, une nouvelle demande annule l'ancien jeton ; enregistrements en attente en hachage seul (0600 avec MEMBER_ADMIN_PASSWORD_RESET_PATH, restaur\u00e9s au red\u00e9marrage ; \u00e9chantillon m\u00e9moire sans chemin). La r\u00e9initialisation formelle attend l'envoi d'e-mail, l'auth formelle, la revue du cockpit et l'accord du timonier.",
           "E-mail", "Enregistrer la r\u00e9cup\u00e9ration",
           "R\u00e9initialisations en attente (admin seul \u00b7 non ex\u00e9cut\u00e9es)",
           "Aucune r\u00e9initialisation en attente (\u00e9chantillon local)",
           "E-mail", "E-mail canonique", "\u00c9tat", "Horodatage d'expiration",
           "Bloqueurs", "Retour au cockpit", "Connexion admin"],
    "es": ["Recuperaci\u00f3n de contrase\u00f1a (anti-enumeraci\u00f3n \u00b7 muestra local \u00b7 no desplegado)",
           "Demo local \u00b7 no desplegado \u00b7 sellable=0 \u00b7 charging=false \u00b7 cifras reales 0/118",
           "Enviar solo registra un correo pendiente: el mismo resultado exista o no el correo, sin revelar si existe una cuenta; no se env\u00eda correo ni se cambia la contrase\u00f1a, el token de restablecimiento se guarda solo como hash y caduca en 30 minutos, una nueva solicitud anula el token anterior; registros pendientes solo hash (0600 con MEMBER_ADMIN_PASSWORD_RESET_PATH, restaurados al reiniciar; muestra en memoria sin ruta). El restablecimiento formal espera el env\u00edo de correo, auth formal, revisi\u00f3n del cockpit y aprobaci\u00f3n del timonel.",
           "Correo", "Registrar recuperaci\u00f3n",
           "Restablecimientos pendientes (solo admin \u00b7 no ejecutados)",
           "Sin restablecimientos pendientes (muestra local)",
           "Correo", "Correo can\u00f3nico", "Estado", "Marca de caducidad",
           "Bloqueos", "Volver al cockpit", "Acceso admin"],
    "pt": ["Recupera\u00e7\u00e3o de palavra-passe (anti-enumera\u00e7\u00e3o \u00b7 amostra local \u00b7 n\u00e3o implantado)",
           "Demo local \u00b7 n\u00e3o implantado \u00b7 sellable=0 \u00b7 charging=false \u00b7 n\u00fameros reais 0/118",
           "Enviar regista apenas um e-mail pendente: o mesmo resultado exista ou n\u00e3o o e-mail, sem revelar se existe conta; n\u00e3o se envia e-mail nem se muda a palavra-passe, o token de reposi\u00e7\u00e3o fica s\u00f3 em hash e expira em 30 minutos, um novo pedido anula o token antigo; registos pendentes s\u00f3 hash (0600 com MEMBER_ADMIN_PASSWORD_RESET_PATH, restaurados ao reiniciar; amostra em mem\u00f3ria sem caminho). A reposi\u00e7\u00e3o formal aguarda envio de e-mail, auth formal, revis\u00e3o do cockpit e aprova\u00e7\u00e3o do timoneiro.",
           "E-mail", "Registar recupera\u00e7\u00e3o",
           "Reposi\u00e7\u00f5es pendentes (s\u00f3 admin \u00b7 n\u00e3o executadas)",
           "Sem reposi\u00e7\u00f5es pendentes (amostra local)",
           "E-mail", "E-mail can\u00f3nico", "Estado", "Carimbo de expira\u00e7\u00e3o",
           "Bloqueios", "Voltar ao cockpit", "Entrada admin"],
    "it": ["Recupero password (anti-enumerazione \u00b7 campione locale \u00b7 non distribuito)",
           "Demo locale \u00b7 non distribuito \u00b7 sellable=0 \u00b7 charging=false \u00b7 numeri veri 0/118",
           "L'invio registra solo un'e-mail in attesa: stesso risultato che l'e-mail esista o no, senza rivelare se esiste un account; nessuna e-mail viene inviata e nessuna password cambiata, il token di reset \u00e8 tenuto solo come hash e scade in 30 minuti, una nuova richiesta annulla il vecchio token; record in attesa solo hash (0600 con MEMBER_ADMIN_PASSWORD_RESET_PATH, ripristinati al riavvio; campione in memoria senza percorso). Il reset formale attende invio e-mail, auth formale, revisione cockpit e approvazione del timoniere.",
           "E-mail", "Registra recupero password",
           "Reset in attesa (solo admin \u00b7 non eseguiti)",
           "Nessun reset in attesa (campione locale)",
           "E-mail", "E-mail canonica", "Stato", "Timestamp di scadenza",
           "Blocchi", "Torna al cockpit", "Accesso admin"],
    "nl": ["Wachtwoordherstel (enumeratie-veilig \u00b7 lokale proef \u00b7 niet uitgerold)",
           "Lokale demo \u00b7 niet uitgerold \u00b7 sellable=0 \u00b7 charging=false \u00b7 echte cijfers 0/118",
           "Verzenden registreert alleen een wachtende e-mail: hetzelfde resultaat of het e-mailadres bestaat of niet, zonder te onthullen of er een account bestaat; er wordt geen e-mail verzonden en geen wachtwoord gewijzigd, het resettoken wordt alleen als hash bewaard en verloopt in 30 minuten, een nieuw verzoek maakt het oude token ongeldig; wachtende records alleen hash (0600 met MEMBER_ADMIN_PASSWORD_RESET_PATH, hersteld na herstart; geheugenproef zonder pad). Formeel resetten wacht op e-mailkoppeling, formele auth, cockpitcontrole en vrijgave van de roerganger.",
           "E-mail", "Wachtwoordherstel registreren",
           "Wachtende resets (alleen admin \u00b7 niet uitgevoerd)",
           "Geen wachtende resets (lokale proef)",
           "E-mail", "Canonieke e-mail", "Status", "Verloop-tijdstempel",
           "Blokkades", "Terug naar cockpit", "Admin-inloggen"],
    "sv": ["L\u00f6senords\u00e5terst\u00e4llning (enumerationss\u00e4ker \u00b7 lokalt prov \u00b7 ej driftsatt)",
           "Lokal demo \u00b7 ej driftsatt \u00b7 sellable=0 \u00b7 charging=false \u00b7 sanna tal 0/118",
           "Inskick registrerar bara ett v\u00e4ntande e-postmeddelande: samma resultat oavsett om e-posten finns, utan att avsl\u00f6ja om ett konto finns; ingen e-post skickas och inget l\u00f6senord \u00e4ndras, reset-token beh\u00e5lls bara som hash och g\u00e5r ut p\u00e5 30 minuter, en ny beg\u00e4ran ogiltigf\u00f6rklarar den gamla token; v\u00e4ntande poster bara hash (0600 med MEMBER_ADMIN_PASSWORD_RESET_PATH, \u00e5terst\u00e4llda vid omstart; minnesprov utan s\u00f6kv\u00e4g). Formell \u00e5terst\u00e4llning v\u00e4ntar p\u00e5 e-postkoppling, formell auth, cockpitgranskning och rorsmans godk\u00e4nnande.",
           "E-post", "Registrera \u00e5terst\u00e4llning",
           "V\u00e4ntande \u00e5terst\u00e4llningar (endast admin \u00b7 ej utf\u00f6rda)",
           "Inga v\u00e4ntande \u00e5terst\u00e4llningar (lokalt prov)",
           "E-post", "Kanonisk e-post", "Status", "Utg\u00e5ngstidsst\u00e4mpel",
           "Blockerare", "Tillbaka till cockpit", "Admin-inloggning"],
    "pl": ["Odzyskiwanie has\u0142a (bezpieczne przed enumeracj\u00e4 \u00b7 lokalna pr\u00f3bka \u00b7 niewdro\u017cone)",
           "Lokalne demo \u00b7 niewdro\u017cone \u00b7 sellable=0 \u00b7 charging=false \u00b7 prawdziwe liczby 0/118",
           "Wys\u0142anie rejestruje tylko oczekuj\u0105cy e-mail: ten sam wynik, czy e-mail istnieje, czy nie, bez ujawniania, czy konto istnieje; nie wysy\u0142a si\u0119 e-maila ani nie zmienia has\u0142a, token resetu jest trzymany tylko jako hash i wygasa po 30 minutach, nowe \u017c\u0105danie uniewa\u017cnia stary token; oczekuj\u0105ce rekordy tylko hash (0600 z MEMBER_ADMIN_PASSWORD_RESET_PATH, przywracane po restarcie; pr\u00f3bka w pami\u0119ci bez \u015bcie\u017cki). Formalny reset czeka na wysy\u0142k\u0119 e-mail, formalne auth, przegl\u0105d kokpitu i zgod\u0119 sternika.",
           "E-mail", "Zarejestruj odzyskiwanie",
           "Oczekuj\u0105ce resety (tylko admin \u00b7 niewykonane)",
           "Brak oczekuj\u0105cych reset\u00f3w (lokalna pr\u00f3bka)",
           "E-mail", "Kanoniczny e-mail", "Stan", "Znacznik wyga\u015bni\u0119cia",
           "Blokady", "Wr\u00f3\u0107 do kokpitu", "Logowanie admina"],
}


def forgot_catalogue():
    return {code: dict(zip(FORGOT_KEYS, FORGOT_CATALOGUE[code]))
            for code in LANGUAGE_CODES}


def forgot_catalogue_closure():
    return (set(FORGOT_CATALOGUE) == set(LANGUAGE_CODES)
            and len(FORGOT_KEYS) == len(set(FORGOT_KEYS))
            and all(len(FORGOT_CATALOGUE[c]) == len(FORGOT_KEYS)
                    and all(isinstance(v, str) and v.strip()
                            for v in FORGOT_CATALOGUE[c])
                    and "sellable=0" in FORGOT_CATALOGUE[c][1]
                    and "charging=false" in FORGOT_CATALOGUE[c][1]
                    for c in LANGUAGE_CODES))


def forgot_copy(language="zh"):
    """Resolve forgot body copy; unknown language named-fallbacks to en."""
    code = (language or "").strip()
    fallback = code not in LANGUAGE_CODES
    if fallback:
        code = DEFAULT_LANGUAGE
    return code, dict(zip(FORGOT_KEYS, FORGOT_CATALOGUE[code])), fallback


# Registration page body copy: third page-body face translated in
# full (12 x 16 = 192). Other page bodies remain untranslated, so
# full_ui_copy_translated stays False. Banner keeps hard-gate
# tokens sellable=0 / charging=false verbatim in every language.
REGISTER_KEYS = ["title", "banner", "body", "email", "password",
                 "confirm", "submit", "pending_heading", "empty",
                 "col_email", "col_canonical", "col_tier",
                 "col_state", "blockers_label", "back_cockpit",
                 "admin_login"]
REGISTER_CATALOGUE = {
    "en": ["Member registration (one email one account · local sample · not deployed)",
           "Local sample demo · not deployed · sellable=0 · charging=false · true numbers 0/118",
           "Only stops one email registering many accounts: plus aliases and Gmail dot aliases are normalised; no account farming, no WeChat. Submitting only registers a pending email verification on the free tier: no formal account is created, no email is sent, nothing is charged; the password is kept salted-hash only and audit never records it. Formal registration waits for formal auth, email verification wiring, cockpit completion seen by the helmsman, and helmsman release.",
           "Email", "Password (at least 12 characters)", "Confirm password",
           "Register pending verification",
           "Pending registrations (admin visible · not activated)",
           "No pending registrations (local sample)",
           "Email", "Canonical email", "Tier", "State",
           "Blockers", "Back to cockpit", "Admin sign-in"],
    "zh": ["会员注册（一邮箱一账号 · 本地样本 · 未部署）",
           "本地样本演示 · 未部署 · sellable=0 · charging=false · 真数0/118",
           "只防一个邮箱注册多个账号：加号别名归一，Gmail 点号别名归一；不搞养号功能，不接微信。提交只登记待邮箱验证，默认免费档，不创建正式账号、不发邮件、不收费；密码只留盐哈希，审计不记密码。正式注册等正式鉴权、邮箱验证接线、驾驶舱完成亲看与掌舵人放行。",
           "邮箱", "密码（至少12位）", "确认密码",
           "登记待验证注册",
           "待验证登记（管理员可见 · 未开通）",
           "暂无待验证注册（本地样本）",
           "邮箱", "归一邮箱", "档位", "状态",
           "卡点", "回驾驶舱", "管理员登录"],
    "ja": ["会員登録（1メール1アカウント · ローカルサンプル · 未デプロイ）",
           "ローカルサンプル · 未デプロイ · sellable=0 · charging=false · 真数 0/118",
           "1つのメールで複数アカウントを作ることだけを防ぐ：プラス別名と Gmail のドット別名を正規化し、アカウント養殖も WeChat もなし。送信は無料枠でメール確認待ちを登録するのみで、正式アカウントは作らず、メールも送らず、課金もしない。パスワードはソルト付きハッシュのみ保存し、監査に残さない。正式登録は正式認証、メール確認接続、コックピット確認と操舵者の承認待ち。",
           "メール", "パスワード（12文字以上）", "パスワード確認",
           "確認待ち登録を記録",
           "確認待ち登録（管理者のみ · 未有効化）",
           "確認待ちなし（ローカルサンプル）",
           "メール", "正規化メール", "枠", "状態",
           "ブロッカー", "コックピットへ戻る", "管理者ログイン"],
    "ko": ["회원 가입 (이메일 하나 계정 하나 · 로컬 샘플 · 미배포)",
           "로컬 샘플 데모 · 미배포 · sellable=0 · charging=false · 실수 0/118",
           "이메일 하나로 여러 계정을 만드는 것만 막습니다: 플러스 별칭과 Gmail 점 별칭을 정규화하며, 계정 양식도 WeChat도 없습니다. 제출은 무료 등급으로 이메일 인증 대기를 등록할 뿐, 정식 계정을 만들지 않고 메일도 보내지 않으며 과금도 없습니다. 비밀번호는 솔트 해시만 보관하고 감사에 남기지 않습니다. 정식 가입은 정식 인증, 이메일 인증 연결, 코크핏 확인과 선장 승인을 기다립니다.",
           "이메일", "비밀번호 (12자 이상)", "비밀번호 확인",
           "인증 대기 가입 등록",
           "인증 대기 등록 (관리자만 · 미활성화)",
           "인증 대기 없음 (로컬 샘플)",
           "이메일", "정규화 이메일", "등급", "상태",
           "블로커", "코크핏으로", "관리자 로그인"],
    "de": ["Mitgliederregistrierung (eine E-Mail ein Konto · lokale Probe · nicht bereitgestellt)",
           "Lokale Demo · nicht bereitgestellt · sellable=0 · charging=false · wahre Zahlen 0/118",
           "Verhindert nur, dass eine E-Mail viele Konten registriert: Plus-Aliase und Gmail-Punkt-Aliase werden normalisiert; kein Account-Farming, kein WeChat. Absenden registriert nur eine ausstehende E-Mail-Verifizierung in der kostenlosen Stufe: kein formales Konto, keine E-Mail, keine Kosten; das Passwort wird nur als gesalzener Hash gehalten und nie im Audit aufgezeichnet. Formale Registrierung wartet auf formale Authentifizierung, E-Mail-Verifizierung, Cockpit-Prüfung und Freigabe des Steuermanns.",
           "E-Mail", "Passwort (mindestens 12 Zeichen)", "Passwort bestätigen",
           "Ausstehende Verifizierung registrieren",
           "Ausstehende Registrierungen (nur Admin · nicht aktiviert)",
           "Keine ausstehenden Registrierungen (lokale Probe)",
           "E-Mail", "Kanonische E-Mail", "Stufe", "Status",
           "Blocker", "Zurück zum Cockpit", "Admin-Anmeldung"],
    "fr": ["Inscription des membres (un e-mail un compte · échantillon local · non déployé)",
           "Démo locale · non déployé · sellable=0 · charging=false · chiffres réels 0/118",
           "Empêche seulement un e-mail d'enregistrer plusieurs comptes : alias plus et alias à points Gmail normalisés ; pas d'élevage de comptes, pas de WeChat. L'envoi enregistre seulement une vérification d'e-mail en attente au niveau gratuit : aucun compte formel créé, aucun e-mail envoyé, rien facturé ; le mot de passe est gardé en hachage salé seul et jamais dans l'audit. L'inscription formelle attend l'auth formelle, la vérification d'e-mail, la revue du cockpit et l'accord du timonier.",
           "E-mail", "Mot de passe (12 caractères minimum)", "Confirmer le mot de passe",
           "Enregistrer l'inscription à vérifier",
           "Inscriptions en attente (admin seul · non activées)",
           "Aucune inscription en attente (échantillon local)",
           "E-mail", "E-mail canonique", "Niveau", "État",
           "Bloqueurs", "Retour au cockpit", "Connexion admin"],
    "es": ["Registro de miembros (un correo una cuenta · muestra local · no desplegado)",
           "Demo local · no desplegado · sellable=0 · charging=false · cifras reales 0/118",
           "Solo impide que un correo registre muchas cuentas: alias con más y alias con puntos de Gmail normalizados; sin granjas de cuentas, sin WeChat. Enviar solo registra una verificación de correo pendiente en el nivel gratuito: no se crea cuenta formal, no se envía correo, no se cobra; la contraseña se guarda solo como hash con sal y nunca en auditoría. El registro formal espera auth formal, verificación de correo, revisión del cockpit y aprobación del timonel.",
           "Correo", "Contraseña (al menos 12 caracteres)", "Confirmar contraseña",
           "Registrar verificación pendiente",
           "Registros pendientes (solo admin · no activados)",
           "Sin registros pendientes (muestra local)",
           "Correo", "Correo canónico", "Nivel", "Estado",
           "Bloqueos", "Volver al cockpit", "Acceso admin"],
    "pt": ["Registo de membros (um e-mail uma conta · amostra local · não implantado)",
           "Demo local · não implantado · sellable=0 · charging=false · números reais 0/118",
           "Só impede um e-mail de registar muitas contas: aliases com mais e aliases com pontos Gmail normalizados; sem criação em massa de contas, sem WeChat. Enviar regista apenas uma verificação de e-mail pendente no nível gratuito: não cria conta formal, não envia e-mail, não cobra; a palavra-passe fica só em hash com sal e nunca na auditoria. O registo formal aguarda auth formal, verificação de e-mail, revisão do cockpit e aprovação do timoneiro.",
           "E-mail", "Palavra-passe (pelo menos 12 caracteres)", "Confirmar palavra-passe",
           "Registar verificação pendente",
           "Registos pendentes (só admin · não ativados)",
           "Sem registos pendentes (amostra local)",
           "E-mail", "E-mail canónico", "Nível", "Estado",
           "Bloqueios", "Voltar ao cockpit", "Entrada admin"],
    "it": ["Registrazione membri (un'e-mail un account · campione locale · non distribuito)",
           "Demo locale · non distribuito · sellable=0 · charging=false · numeri veri 0/118",
           "Impedisce solo che un'e-mail registri molti account: alias con più e alias con punti Gmail normalizzati; niente allevamento di account, niente WeChat. L'invio registra solo una verifica e-mail in attesa al livello gratuito: nessun account formale creato, nessuna e-mail inviata, nessun addebito; la password è tenuta solo come hash salato e mai nell'audit. La registrazione formale attende auth formale, verifica e-mail, revisione cockpit e approvazione del timoniere.",
           "E-mail", "Password (almeno 12 caratteri)", "Conferma password",
           "Registra verifica in attesa",
           "Registrazioni in attesa (solo admin · non attivate)",
           "Nessuna registrazione in attesa (campione locale)",
           "E-mail", "E-mail canonica", "Livello", "Stato",
           "Blocchi", "Torna al cockpit", "Accesso admin"],
    "nl": ["Ledenregistratie (één e-mail één account · lokale proef · niet uitgerold)",
           "Lokale demo · niet uitgerold · sellable=0 · charging=false · echte cijfers 0/118",
           "Voorkomt alleen dat één e-mail veel accounts registreert: plus-aliassen en Gmail-puntaliassen genormaliseerd; geen accountkweek, geen WeChat. Verzenden registreert alleen een wachtende e-mailverificatie in de gratis laag: geen formeel account aangemaakt, geen e-mail verzonden, niets in rekening gebracht; het wachtwoord wordt alleen als gezouten hash bewaard en nooit in audit. Formele registratie wacht op formele auth, e-mailverificatie, cockpitcontrole en vrijgave van de roerganger.",
           "E-mail", "Wachtwoord (minstens 12 tekens)", "Wachtwoord bevestigen",
           "Wachtende verificatie registreren",
           "Wachtende registraties (alleen admin · niet geactiveerd)",
           "Geen wachtende registraties (lokale proef)",
           "E-mail", "Canonieke e-mail", "Laag", "Status",
           "Blokkades", "Terug naar cockpit", "Admin-inloggen"],
    "sv": ["Medlemsregistrering (en e-post ett konto · lokalt prov · ej driftsatt)",
           "Lokal demo · ej driftsatt · sellable=0 · charging=false · sanna tal 0/118",
           "Stoppar bara att en e-post registrerar många konton: plusalias och Gmail-punktalias normaliseras; ingen kontouppfödning, ingen WeChat. Inskick registrerar bara en väntande e-postverifiering på gratisnivån: inget formellt konto skapas, ingen e-post skickas, inget debiteras; lösenordet behålls bara som saltad hash och aldrig i audit. Formell registrering väntar på formell auth, e-postverifiering, cockpitgranskning och rorsmans godkännande.",
           "E-post", "Lösenord (minst 12 tecken)", "Bekräfta lösenord",
           "Registrera väntande verifiering",
           "Väntande registreringar (endast admin · ej aktiverade)",
           "Inga väntande registreringar (lokalt prov)",
           "E-post", "Kanonisk e-post", "Nivå", "Status",
           "Blockerare", "Tillbaka till cockpit", "Admin-inloggning"],
    "pl": ["Rejestracja członków (jeden e-mail jedno konto · lokalna próbka · niewdrożone)",
           "Lokalne demo · niewdrożone · sellable=0 · charging=false · prawdziwe liczby 0/118",
           "Zapobiega tylko rejestrowaniu wielu kont z jednego e-maila: aliasy z plusem i aliasy kropkowe Gmail normalizowane; bez hodowli kont, bez WeChat. Wysłanie rejestruje tylko oczekującą weryfikację e-mail na poziomie darmowym: nie tworzy formalnego konta, nie wysyła e-maila, nic nie pobiera; hasło trzymane tylko jako hash z solą i nigdy w audycie. Formalna rejestracja czeka na formalne auth, weryfikację e-mail, przegląd kokpitu i zgodę sternika.",
           "E-mail", "Hasło (co najmniej 12 znaków)", "Potwierdź hasło",
           "Zarejestruj oczekującą weryfikację",
           "Oczekujące rejestracje (tylko admin · nieaktywowane)",
           "Brak oczekujących rejestracji (lokalna próbka)",
           "E-mail", "Kanoniczny e-mail", "Poziom", "Stan",
           "Blokady", "Wróć do kokpitu", "Logowanie admina"],
}


def register_catalogue():
    return {code: dict(zip(REGISTER_KEYS, REGISTER_CATALOGUE[code]))
            for code in LANGUAGE_CODES}


def register_catalogue_closure():
    return (set(REGISTER_CATALOGUE) == set(LANGUAGE_CODES)
            and len(REGISTER_KEYS) == len(set(REGISTER_KEYS))
            and all(len(REGISTER_CATALOGUE[c]) == len(REGISTER_KEYS)
                    and all(isinstance(v, str) and v.strip()
                            for v in REGISTER_CATALOGUE[c])
                    and "sellable=0" in REGISTER_CATALOGUE[c][1]
                    and "charging=false" in REGISTER_CATALOGUE[c][1]
                    for c in LANGUAGE_CODES))


def register_copy(language="zh"):
    """Resolve register body copy; unknown language named-fallbacks to en."""
    code = (language or "").strip()
    fallback = code not in LANGUAGE_CODES
    if fallback:
        code = DEFAULT_LANGUAGE
    return code, dict(zip(REGISTER_KEYS, REGISTER_CATALOGUE[code])), fallback

# Email-verification page body copy: fourth page-body face
# translated in full (12 x 17 = 204). Other page bodies remain
# untranslated, so full_ui_copy_translated stays False. Banner
# keeps hard-gate tokens sellable=0 / charging=false verbatim.
VERIFY_EMAIL_KEYS = ["title", "banner", "body", "email", "token",
                     "submit", "resend_submit", "pending_heading",
                     "empty", "col_email", "col_canonical",
                     "col_state", "pending_label", "verified_label",
                     "blockers_label", "back_cockpit", "register_link"]
VERIFY_EMAIL_CATALOGUE = {
    "en": ["Email verification (enumeration-safe · local sample · not deployed)",
           "Local sample demo · not deployed · sellable=0 · charging=false · true numbers 0/118",
           "The token is kept hash-only, expires in 24 hours, and is single-use; whether the email exists or the token is right, the same result returns and account existence is never exposed. Passing only registers verified-pending-release: no formal account is created, no email is sent, nothing is charged; resend only rotates the token and sends nothing while email is unwired. Formal opening waits for email delivery, formal auth, cockpit review and helmsman release.",
           "Email", "Verification token", "Register email verification",
           "Register resend (no email sent)",
           "Verification registrations (admin visible · not activated)",
           "No verification registrations (local sample)",
           "Email", "Canonical email", "State",
           "Pending", "Verified pending release",
           "Blockers", "Back to cockpit", "Member registration"],
    "zh": ["邮箱验证（防枚举 · 本地样本 · 未部署）",
           "本地样本演示 · 未部署 · sellable=0 · charging=false · 真数0/118",
           "验证令牌只留哈希、24小时过期、单次使用；邮箱存在与否、令牌对错返回同一结果，不暴露账号是否存在。验证通过只登记为已验证待放行，不创建正式账号、不发邮件、不收费；重发只轮换令牌，邮件未接线不发送。正式开通等邮件投递接线、正式鉴权、驾驶舱完成亲看与掌舵人放行。",
           "邮箱", "验证令牌", "登记邮箱验证",
           "登记重发（未发邮件）",
           "验证登记（管理员可见 · 未开通）",
           "暂无验证登记（本地样本）",
           "邮箱", "归一邮箱", "状态",
           "待验证", "已验证待放行",
           "卡点", "回驾驶舱", "会员注册"],
    "ja": ["メール確認（列挙防止 · ローカルサンプル · 未デプロイ）",
           "ローカルサンプル · 未デプロイ · sellable=0 · charging=false · 真数 0/118",
           "トークンはハッシュのみ保存、24時間で失効、単回使用。メールが存在するかトークンが正しいかに関わらず同じ結果を返し、アカウントの有無は明かさない。通過は確認済み・承認待ちとして登録するのみで、正式アカウントは作らず、メールも送らず、課金もしない。再送はトークンを回転するだけで、メール未接続のため送信しない。正式開始はメール配信、正式認証、コックピット確認と操舵者の承認待ち。",
           "メール", "確認トークン", "メール確認を登録",
           "再送を登録（メール未送信）",
           "確認登録（管理者のみ · 未有効化）",
           "確認登録なし（ローカルサンプル）",
           "メール", "正規化メール", "状態",
           "確認待ち", "確認済み・承認待ち",
           "ブロッカー", "コックピットへ戻る", "会員登録"],
    "ko": ["이메일 인증 (열거 방지 · 로컬 샘플 · 미배포)",
           "로컬 샘플 데모 · 미배포 · sellable=0 · charging=false · 실수 0/118",
           "토큰은 해시만 보관하고 24시간 후 만료되며 한 번만 씁니다. 이메일 존재 여부나 토큰 정오와 관계없이 같은 결과를 반환해 계정 존재를 드러내지 않습니다. 통과는 인증 완료·승인 대기로만 등록하며 정식 계정을 만들지 않고 메일도 보내지 않으며 과금도 없습니다. 재발송은 토큰만 교체하고 메일 미연결이라 보내지 않습니다. 정식 개통은 메일 배송, 정식 인증, 코크핏 확인과 선장 승인을 기다립니다.",
           "이메일", "인증 토큰", "이메일 인증 등록",
           "재발송 등록 (메일 미발송)",
           "인증 등록 (관리자만 · 미활성화)",
           "인증 등록 없음 (로컬 샘플)",
           "이메일", "정규화 이메일", "상태",
           "인증 대기", "인증 완료·승인 대기",
           "블로커", "코크핏으로", "회원 가입"],
    "de": ["E-Mail-Verifizierung (enumerationssicher · lokale Probe · nicht bereitgestellt)",
           "Lokale Demo · nicht bereitgestellt · sellable=0 · charging=false · wahre Zahlen 0/118",
           "Das Token wird nur als Hash gehalten, läuft in 24 Stunden ab und ist einmalig; ob die E-Mail existiert oder das Token stimmt, es kommt dasselbe Ergebnis zurück und Kontoexistenz wird nie offengelegt. Bestehen registriert nur verifiziert-ausstehend: kein formales Konto, keine E-Mail, keine Kosten; erneutes Senden rotiert nur das Token und sendet nichts, solange E-Mail nicht verdrahtet ist. Formale Öffnung wartet auf E-Mail-Zustellung, formale Authentifizierung, Cockpit-Prüfung und Freigabe des Steuermanns.",
           "E-Mail", "Verifizierungstoken", "E-Mail-Verifizierung registrieren",
           "Erneut senden registrieren (keine E-Mail gesendet)",
           "Verifizierungsregistrierungen (nur Admin · nicht aktiviert)",
           "Keine Verifizierungsregistrierungen (lokale Probe)",
           "E-Mail", "Kanonische E-Mail", "Status",
           "Ausstehend", "Verifiziert, Freigabe ausstehend",
           "Blocker", "Zurück zum Cockpit", "Mitgliederregistrierung"],
    "fr": ["Vérification d'e-mail (anti-énumération · échantillon local · non déployé)",
           "Démo locale · non déployé · sellable=0 · charging=false · chiffres réels 0/118",
           "Le jeton est gardé en hachage seul, expire en 24 heures et est à usage unique ; que l'e-mail existe ou que le jeton soit juste, le même résultat revient et l'existence du compte n'est jamais exposée. Réussir enregistre seulement vérifié-en-attente : aucun compte formel créé, aucun e-mail envoyé, rien facturé ; le renvoi fait seulement tourner le jeton et n'envoie rien tant que l'e-mail n'est pas câblé. L'ouverture formelle attend la livraison d'e-mail, l'auth formelle, la revue du cockpit et l'accord du timonier.",
           "E-mail", "Jeton de vérification", "Enregistrer la vérification d'e-mail",
           "Enregistrer le renvoi (aucun e-mail envoyé)",
           "Enregistrements de vérification (admin seul · non activés)",
           "Aucun enregistrement de vérification (échantillon local)",
           "E-mail", "E-mail canonique", "État",
           "En attente", "Vérifié en attente de libération",
           "Bloqueurs", "Retour au cockpit", "Inscription des membres"],
    "es": ["Verificación de correo (antienumeración · muestra local · no desplegado)",
           "Demo local · no desplegado · sellable=0 · charging=false · cifras reales 0/118",
           "El token se guarda solo como hash, caduca en 24 horas y es de un solo uso; exista o no el correo o acierte el token, vuelve el mismo resultado y nunca se expone si la cuenta existe. Pasar solo registra verificado-pendiente: no se crea cuenta formal, no se envía correo, no se cobra; reenviar solo rota el token y no envía nada mientras el correo no esté conectado. La apertura formal espera entrega de correo, auth formal, revisión del cockpit y aprobación del timonel.",
           "Correo", "Token de verificación", "Registrar verificación de correo",
           "Registrar reenvío (sin correo enviado)",
           "Registros de verificación (solo admin · no activados)",
           "Sin registros de verificación (muestra local)",
           "Correo", "Correo canónico", "Estado",
           "Pendiente", "Verificado pendiente de liberación",
           "Bloqueos", "Volver al cockpit", "Registro de miembros"],
    "pt": ["Verificação de e-mail (antienumeração · amostra local · não implantado)",
           "Demo local · não implantado · sellable=0 · charging=false · números reais 0/118",
           "O token fica só em hash, expira em 24 horas e é de uso único; exista ou não o e-mail ou acerte o token, volta o mesmo resultado e nunca se expõe se a conta existe. Passar regista apenas verificado-pendente: não cria conta formal, não envia e-mail, não cobra; reenviar só roda o token e não envia nada enquanto o e-mail não estiver ligado. A abertura formal aguarda entrega de e-mail, auth formal, revisão do cockpit e aprovação do timoneiro.",
           "E-mail", "Token de verificação", "Registar verificação de e-mail",
           "Registar reenvio (sem e-mail enviado)",
           "Registos de verificação (só admin · não ativados)",
           "Sem registos de verificação (amostra local)",
           "E-mail", "E-mail canónico", "Estado",
           "Pendente", "Verificado pendente de libertação",
           "Bloqueios", "Voltar ao cockpit", "Registo de membros"],
    "it": ["Verifica e-mail (anti-enumerazione · campione locale · non distribuito)",
           "Demo locale · non distribuito · sellable=0 · charging=false · numeri veri 0/118",
           "Il token è tenuto solo come hash, scade in 24 ore ed è monouso; che l'e-mail esista o il token sia giusto, torna lo stesso risultato e l'esistenza dell'account non è mai esposta. Passare registra solo verificato-in-attesa: nessun account formale creato, nessuna e-mail inviata, nessun addebito; il rinvio ruota solo il token e non invia nulla finché l'e-mail non è cablata. L'apertura formale attende consegna e-mail, auth formale, revisione cockpit e approvazione del timoniere.",
           "E-mail", "Token di verifica", "Registra verifica e-mail",
           "Registra rinvio (nessuna e-mail inviata)",
           "Registrazioni di verifica (solo admin · non attivate)",
           "Nessuna registrazione di verifica (campione locale)",
           "E-mail", "E-mail canonica", "Stato",
           "In attesa", "Verificato in attesa di rilascio",
           "Blocchi", "Torna al cockpit", "Registrazione membri"],
    "nl": ["E-mailverificatie (anti-enumeratie · lokale proef · niet uitgerold)",
           "Lokale demo · niet uitgerold · sellable=0 · charging=false · echte cijfers 0/118",
           "Het token wordt alleen als hash bewaard, verloopt in 24 uur en is eenmalig; of de e-mail bestaat of het token klopt, hetzelfde resultaat komt terug en accountexistentie wordt nooit blootgelegd. Slagen registreert alleen geverifieerd-wachtend: geen formeel account aangemaakt, geen e-mail verzonden, niets in rekening gebracht; opnieuw verzenden roteert alleen het token en verzendt niets zolang e-mail niet is aangesloten. Formele opening wacht op e-mailbezorging, formele auth, cockpitcontrole en vrijgave van de roerganger.",
           "E-mail", "Verificatietoken", "E-mailverificatie registreren",
           "Opnieuw verzenden registreren (geen e-mail verzonden)",
           "Verificatieregistraties (alleen admin · niet geactiveerd)",
           "Geen verificatieregistraties (lokale proef)",
           "E-mail", "Canonieke e-mail", "Status",
           "Wachtend", "Geverifieerd wachtend op vrijgave",
           "Blokkades", "Terug naar cockpit", "Ledenregistratie"],
    "sv": ["E-postverifiering (anti-uppräkning · lokalt prov · ej driftsatt)",
           "Lokal demo · ej driftsatt · sellable=0 · charging=false · sanna tal 0/118",
           "Token behålls bara som hash, går ut på 24 timmar och är engångs; oavsett om e-posten finns eller token stämmer kommer samma resultat tillbaka och kontots existens avslöjas aldrig. Godkänt registrerar bara verifierad-väntande: inget formellt konto skapas, ingen e-post skickas, inget debiteras; omsändning roterar bara token och skickar inget medan e-post inte är kopplad. Formell öppning väntar på e-postleverans, formell auth, cockpitgranskning och rorsmans godkännande.",
           "E-post", "Verifieringstoken", "Registrera e-postverifiering",
           "Registrera omsändning (ingen e-post skickad)",
           "Verifieringsregistreringar (endast admin · ej aktiverade)",
           "Inga verifieringsregistreringar (lokalt prov)",
           "E-post", "Kanonisk e-post", "Status",
           "Väntande", "Verifierad väntande på frigivning",
           "Blockerare", "Tillbaka till cockpit", "Medlemsregistrering"],
    "pl": ["Weryfikacja e-mail (antyenumeracja · lokalna próbka · niewdrożone)",
           "Lokalne demo · niewdrożone · sellable=0 · charging=false · prawdziwe liczby 0/118",
           "Token trzymany tylko jako hash, wygasa po 24 godzinach i jest jednorazowy; czy e-mail istnieje czy token się zgadza, wraca ten sam wynik i istnienie konta nigdy nie jest ujawniane. Zdanie rejestruje tylko zweryfikowane-oczekujące: nie tworzy formalnego konta, nie wysyła e-maila, nic nie pobiera; ponowne wysłanie tylko rotuje token i nic nie wysyła, dopóki e-mail nie jest podłączony. Formalne otwarcie czeka na dostawę e-mail, formalne auth, przegląd kokpitu i zgodę sternika.",
           "E-mail", "Token weryfikacji", "Zarejestruj weryfikację e-mail",
           "Zarejestruj ponowne wysłanie (nie wysłano e-maila)",
           "Rejestracje weryfikacji (tylko admin · nieaktywowane)",
           "Brak rejestracji weryfikacji (lokalna próbka)",
           "E-mail", "Kanoniczny e-mail", "Stan",
           "Oczekujące", "Zweryfikowane oczekujące na zwolnienie",
           "Blokady", "Wróć do kokpitu", "Rejestracja członków"],
}


def verify_email_catalogue():
    return {code: dict(zip(VERIFY_EMAIL_KEYS,
                            VERIFY_EMAIL_CATALOGUE[code]))
            for code in LANGUAGE_CODES}


def verify_email_catalogue_closure():
    return (set(VERIFY_EMAIL_CATALOGUE) == set(LANGUAGE_CODES)
            and len(VERIFY_EMAIL_KEYS) == len(set(VERIFY_EMAIL_KEYS))
            and all(len(VERIFY_EMAIL_CATALOGUE[c])
                    == len(VERIFY_EMAIL_KEYS)
                    and all(isinstance(v, str) and v.strip()
                            for v in VERIFY_EMAIL_CATALOGUE[c])
                    and "sellable=0" in VERIFY_EMAIL_CATALOGUE[c][1]
                    and "charging=false" in VERIFY_EMAIL_CATALOGUE[c][1]
                    for c in LANGUAGE_CODES))


def verify_email_copy(language="zh"):
    """Resolve verify-email body copy; unknown named-fallbacks to en."""
    code = (language or "").strip()
    fallback = code not in LANGUAGE_CODES
    if fallback:
        code = DEFAULT_LANGUAGE
    return code, dict(zip(VERIFY_EMAIL_KEYS,
                          VERIFY_EMAIL_CATALOGUE[code])), fallback



# Knowledge-teaching page body copy: fifth page-body face
# translated in full (12 x 15 = 180). Other page bodies remain
# untranslated, so full_ui_copy_translated stays False. Banner
# keeps hard-gate tokens sellable=0 / charging=false verbatim;
# body keeps {total}/{grey} cell-count placeholders. Country /
# grade / subject option labels are data labels, not body copy.
TEACHING_KEYS = ["title", "banner", "body", "select_country",
                 "select_grade", "select_subject", "submit",
                 "cell_label", "grey_gap", "permission_label",
                 "blockers_label", "headline_label",
                 "rejected_label", "back_cockpit", "back_users"]
TEACHING_CATALOGUE = {
    "en": ["Knowledge teaching (in preparation \u00b7 OFF_RESERVED)",
           "Local sample demo \u00b7 not deployed \u00b7 admin grey too \u00b7 fused into membership, no separate charge \u00b7 sellable=0 \u00b7 charging=false",
           "Choose country \u00d7 grade \u00d7 subject. Education supply: 9 global cards, 0 country cards, 0 grade/subject granularity; {total} cells in total, 0 lit, {grey} grey, zero fake courses. Supply chain: education row \u2192 bus gw \u2192 membership judgment \u2192 user chooses by tier.",
           "Select country", "Select grade", "Select subject",
           "View", "Cell", "grey gap", "permission", "Blockers",
           "Catalogue headline (not fully selected",
           "Named rejection", "Cockpit", "Back to user list"],
    "zh": ["\u77e5\u8bc6\u6559\u5b66\uff08\u7b79\u5907\u4e2d \u00b7 OFF_RESERVED\uff09",
           "\u672c\u5730\u6837\u672c\u6f14\u793a \u00b7 \u672a\u90e8\u7f72 \u00b7 \u7ba1\u7406\u5458\u540c\u7070 \u00b7 \u878d\u5408\u4f1a\u5458\u4e0d\u5355\u72ec\u6536\u8d39 \u00b7 sellable=0 \u00b7 charging=false",
           "\u56fd\u5bb6 \u00d7 \u5e74\u7ea7 \u00d7 \u79d1\u76ee\u9009\u62e9\u3002\u6559\u80b2\u4f9b\u7ed9\uff1a\u5168\u7403\u53619\u3001\u56fd\u5bb6\u53610\u3001\u5e74\u7ea7/\u79d1\u76ee\u7c92\u5ea60\uff1b\u683c\u5b50\u5171{total}\uff0c\u70b9\u4eae0\uff0c\u7070\u663e{grey}\uff0c\u96f6\u5047\u8bfe\u7a0b\u3002\u4f9b\u7ed9\u94fe\uff1a\u6559\u80b2\u884c \u2192 \u603b\u7ebfgw \u2192 \u4f1a\u5458\u5224\u5b9a \u2192 \u7528\u6237\u6309\u7b49\u7ea7\u9009\u62e9\u3002",
           "\u9009\u56fd\u5bb6", "\u9009\u5e74\u7ea7", "\u9009\u79d1\u76ee",
           "\u67e5\u770b", "\u683c\u5b50", "\u7070\u663e\u7f3a\u53e3", "\u6743\u9650", "\u5361\u70b9",
           "\u76ee\u5f55headline\uff08\u672a\u9009\u9f50",
           "\u5177\u540d\u62d2\u7edd", "\u9a7e\u9a76\u8231", "\u56de\u7528\u6237\u5217\u8868"],
    "ja": ["\u77e5\u8b58\u6559\u80b2\uff08\u6e96\u5099\u4e2d \u00b7 OFF_RESERVED\uff09",
           "\u30ed\u30fc\u30ab\u30eb\u30b5\u30f3\u30d7\u30eb \u00b7 \u672a\u30c7\u30d7\u30ed\u30a4 \u00b7 \u7ba1\u7406\u8005\u3082\u30b0\u30ec\u30fc \u00b7 \u4f1a\u54e1\u306b\u7d71\u5408\u3001\u5225\u6599\u91d1\u306a\u3057 \u00b7 sellable=0 \u00b7 charging=false",
           "\u56fd \u00d7 \u5b66\u5e74 \u00d7 \u79d1\u76ee\u3092\u9078\u629e\u3002\u6559\u80b2\u4f9b\u7d66\uff1a\u30b0\u30ed\u30fc\u30d0\u30eb\u30ab\u30fc\u30c99\u3001\u56fd\u30ab\u30fc\u30c90\u3001\u5b66\u5e74/\u79d1\u76ee\u7c92\u5ea60\uff1b\u30bb\u30eb\u5408\u8a08{total}\u3001\u70b9\u706f0\u3001\u30b0\u30ec\u30fc{grey}\u3001\u507d\u30b3\u30fc\u30b9\u30bc\u30ed\u3002\u4f9b\u7d66\u30c1\u30a7\u30fc\u30f3\uff1a\u6559\u80b2\u884c \u2192 \u30d0\u30b9gw \u2192 \u4f1a\u54e1\u5224\u5b9a \u2192 \u30e6\u30fc\u30b6\u30fc\u304c\u7b49\u7d1a\u3067\u9078\u629e\u3002",
           "\u56fd\u3092\u9078\u629e", "\u5b66\u5e74\u3092\u9078\u629e", "\u79d1\u76ee\u3092\u9078\u629e",
           "\u8868\u793a", "\u30bb\u30eb", "\u30b0\u30ec\u30fc\u6b20\u843d", "\u6a29\u9650", "\u30d6\u30ed\u30c3\u30ab\u30fc",
           "\u30ab\u30bf\u30ed\u30b0\u898b\u51fa\u3057\uff08\u672a\u9078\u629e",
           "\u7406\u7531\u4ed8\u304d\u62d2\u5426", "\u30b3\u30c3\u30af\u30d4\u30c3\u30c8", "\u30e6\u30fc\u30b6\u30fc\u30ea\u30b9\u30c8\u306b\u623b\u308b"],
    "ko": ["\uc9c0\uc2dd \uad50\uc721 (\uc900\ube44 \uc911 \u00b7 OFF_RESERVED)",
           "\ub85c\uceec \uc0d8\ud50c \u00b7 \ubbf8\ubc30\ud3ec \u00b7 \uad00\ub9ac\uc790\ub3c4 \ud68c\uc0c9 \u00b7 \ud68c\uc6d0\uc5d0 \ud1b5\ud569, \ubcc4\ub3c4 \uc694\uae08 \uc5c6\uc74c \u00b7 sellable=0 \u00b7 charging=false",
           "\uad6d\uac00 \u00d7 \ud559\ub144 \u00d7 \uacfc\ubaa9 \uc120\ud0dd. \uad50\uc721 \uacf5\uae09: \uae00\ub85c\ubc8c \uce74\ub4dc 9, \uad6d\uac00 \uce74\ub4dc 0, \ud559\ub144/\uacfc\ubaa9 \uc138\ubd84\ud654 0; \uc140 \ucd1d {total}, \uc810\ub4f1 0, \ud68c\uc0c9 {grey}, \uac00\uc9dc \uac15\uc758 \uc81c\ub85c. \uacf5\uae09 \uccb4\uc778: \uad50\uc721 \ud589 \u2192 \ubc84\uc2a4 gw \u2192 \ud68c\uc6d0 \ud310\uc815 \u2192 \uc0ac\uc6a9\uc790\uac00 \ub4f1\uae09\uc73c\ub85c \uc120\ud0dd.",
           "\uad6d\uac00 \uc120\ud0dd", "\ud559\ub144 \uc120\ud0dd", "\uacfc\ubaa9 \uc120\ud0dd",
           "\ubcf4\uae30", "\uc140", "\ud68c\uc0c9 \uacf5\ubc31", "\uad8c\ud55c", "\ucc28\ub2e8 \uc694\uc778",
           "\uce74\ud0c8\ub85c\uadf8 \ud5e4\ub4dc\ub77c\uc778 (\ubbf8\uc644\uc131 \uc120\ud0dd",
           "\uc0ac\uc720 \uba85\uc2dc \uac70\ubd80", "\ucf55\ud54f", "\uc0ac\uc6a9\uc790 \ubaa9\ub85d\uc73c\ub85c \ub3cc\uc544\uac00\uae30"],
    "de": ["Wissensvermittlung (in Vorbereitung \u00b7 OFF_RESERVED)",
           "Lokale Demo \u00b7 nicht bereitgestellt \u00b7 Admin ebenfalls grau \u00b7 in Mitgliedschaft integriert, keine Zusatzgeb\u00fchr \u00b7 sellable=0 \u00b7 charging=false",
           "Land \u00d7 Klassenstufe \u00d7 Fach w\u00e4hlen. Bildungsangebot: 9 globale Karten, 0 L\u00e4nderkarten, 0 Stufen-/Fachgranularit\u00e4t; {total} Zellen gesamt, 0 aktiv, {grey} grau, null gef\u00e4lschte Kurse. Kette: Bildungszeile \u2192 Bus gw \u2192 Mitgliedschaftsurteil \u2192 Nutzer w\u00e4hlt nach Stufe.",
           "Land w\u00e4hlen", "Stufe w\u00e4hlen", "Fach w\u00e4hlen",
           "Ansehen", "Zelle", "graue L\u00fccke", "Berechtigung", "Blocker",
           "Katalog-\u00dcberschrift (nicht vollst\u00e4ndig gew\u00e4hlt",
           "Benannte Ablehnung", "Cockpit", "Zur\u00fcck zur Nutzerliste"],
    "fr": ["Enseignement des connaissances (en pr\u00e9paration \u00b7 OFF_RESERVED)",
           "D\u00e9mo locale \u00b7 non d\u00e9ploy\u00e9e \u00b7 admin aussi en gris \u00b7 int\u00e9gr\u00e9 \u00e0 l'adh\u00e9sion, sans frais s\u00e9par\u00e9s \u00b7 sellable=0 \u00b7 charging=false",
           "Choisissez pays \u00d7 niveau \u00d7 mati\u00e8re. Offre \u00e9ducative : 9 cartes mondiales, 0 carte par pays, 0 granularit\u00e9 niveau/mati\u00e8re ; {total} cellules au total, 0 allum\u00e9e, {grey} en gris, z\u00e9ro faux cours. Cha\u00eene : ligne \u00e9ducation \u2192 bus gw \u2192 jugement d'adh\u00e9sion \u2192 l'utilisateur choisit selon son niveau.",
           "Choisir le pays", "Choisir le niveau", "Choisir la mati\u00e8re",
           "Voir", "Cellule", "lacune en gris", "autorisation", "Bloqueurs",
           "Titre du catalogue (s\u00e9lection incompl\u00e8te",
           "Refus nomm\u00e9", "Cockpit", "Retour \u00e0 la liste des utilisateurs"],
    "es": ["Ense\u00f1anza del conocimiento (en preparaci\u00f3n \u00b7 OFF_RESERVED)",
           "Demo local \u00b7 no desplegada \u00b7 admin tambi\u00e9n en gris \u00b7 integrado en la membres\u00eda, sin cargo separado \u00b7 sellable=0 \u00b7 charging=false",
           "Elige pa\u00eds \u00d7 curso \u00d7 asignatura. Oferta educativa: 9 tarjetas globales, 0 por pa\u00eds, 0 granularidad curso/asignatura; {total} celdas en total, 0 encendidas, {grey} en gris, cero cursos falsos. Cadena: fila de educaci\u00f3n \u2192 bus gw \u2192 juicio de membres\u00eda \u2192 el usuario elige por nivel.",
           "Elegir pa\u00eds", "Elegir curso", "Elegir asignatura",
           "Ver", "Celda", "hueco en gris", "permiso", "Bloqueos",
           "Titular del cat\u00e1logo (selecci\u00f3n incompleta",
           "Rechazo nombrado", "Cabina", "Volver a la lista de usuarios"],
    "pt": ["Ensino de conhecimento (em prepara\u00e7\u00e3o \u00b7 OFF_RESERVED)",
           "Demo local \u00b7 n\u00e3o implantada \u00b7 admin tamb\u00e9m em cinza \u00b7 integrado \u00e0 assinatura, sem taxa separada \u00b7 sellable=0 \u00b7 charging=false",
           "Escolha pa\u00eds \u00d7 ano \u00d7 disciplina. Oferta educacional: 9 cart\u00f5es globais, 0 por pa\u00eds, 0 granularidade ano/disciplina; {total} c\u00e9lulas no total, 0 acesas, {grey} em cinza, zero cursos falsos. Cadeia: linha de educa\u00e7\u00e3o \u2192 barramento gw \u2192 julgamento de assinatura \u2192 usu\u00e1rio escolhe por n\u00edvel.",
           "Escolher pa\u00eds", "Escolher ano", "Escolher disciplina",
           "Ver", "C\u00e9lula", "lacuna em cinza", "permiss\u00e3o", "Bloqueios",
           "T\u00edtulo do cat\u00e1logo (sele\u00e7\u00e3o incompleta",
           "Recusa nomeada", "Cockpit", "Voltar \u00e0 lista de usu\u00e1rios"],
    "it": ["Insegnamento della conoscenza (in preparazione \u00b7 OFF_RESERVED)",
           "Demo locale \u00b7 non distribuita \u00b7 admin anche in grigio \u00b7 integrato nell'abbonamento, nessun costo separato \u00b7 sellable=0 \u00b7 charging=false",
           "Scegli paese \u00d7 classe \u00d7 materia. Offerta educativa: 9 schede globali, 0 per paese, 0 granularit\u00e0 classe/materia; {total} celle in totale, 0 accese, {grey} in grigio, zero corsi falsi. Catena: riga istruzione \u2192 bus gw \u2192 giudizio di abbonamento \u2192 l'utente sceglie per livello.",
           "Scegli paese", "Scegli classe", "Scegli materia",
           "Vedi", "Cella", "lacuna in grigio", "autorizzazione", "Blocchi",
           "Titolo del catalogo (selezione incompleta",
           "Rifiuto nominato", "Cockpit", "Torna all'elenco utenti"],
    "nl": ["Kennisoverdracht (in voorbereiding \u00b7 OFF_RESERVED)",
           "Lokale demo \u00b7 niet uitgerold \u00b7 admin ook grijs \u00b7 in lidmaatschap opgenomen, geen aparte kosten \u00b7 sellable=0 \u00b7 charging=false",
           "Kies land \u00d7 leerjaar \u00d7 vak. Onderwijsaanbod: 9 mondiale kaarten, 0 landkaarten, 0 leerjaar-/vakgranulariteit; {total} cellen totaal, 0 actief, {grey} grijs, nul nep-cursussen. Keten: onderwijsrij \u2192 bus gw \u2192 lidmaatschapsoordeel \u2192 gebruiker kiest op niveau.",
           "Kies land", "Kies leerjaar", "Kies vak",
           "Bekijken", "Cel", "grijze leemte", "toestemming", "Blokkades",
           "Cataloguskop (niet volledig gekozen",
           "Benoemde afwijzing", "Cockpit", "Terug naar gebruikerslijst"],
    "sv": ["Kunskapsundervisning (under f\u00f6rberedelse \u00b7 OFF_RESERVED)",
           "Lokal demo \u00b7 ej driftsatt \u00b7 admin ocks\u00e5 gr\u00e5 \u00b7 integrerat i medlemskapet, ingen separat avgift \u00b7 sellable=0 \u00b7 charging=false",
           "V\u00e4lj land \u00d7 \u00e5rskurs \u00d7 \u00e4mne. Utbildningsutbud: 9 globala kort, 0 landkort, 0 \u00e5rskurs-/\u00e4mnesgranularitet; {total} celler totalt, 0 t\u00e4nda, {grey} gr\u00e5, noll falska kurser. Kedja: utbildningsrad \u2192 buss gw \u2192 medlemskapsbed\u00f6mning \u2192 anv\u00e4ndaren v\u00e4ljer efter niv\u00e5.",
           "V\u00e4lj land", "V\u00e4lj \u00e5rskurs", "V\u00e4lj \u00e4mne",
           "Visa", "Cell", "gr\u00e5 lucka", "beh\u00f6righet", "Blockerare",
           "Katalogrubrik (inte fullt vald",
           "Namngiven avvisning", "Cockpit", "Tillbaka till anv\u00e4ndarlistan"],
    "pl": ["Nauczanie wiedzy (w przygotowaniu \u00b7 OFF_RESERVED)",
           "Lokalne demo \u00b7 niewdro\u017cone \u00b7 admin te\u017c na szaro \u00b7 wliczone w cz\u0142onkostwo, bez osobnej op\u0142aty \u00b7 sellable=0 \u00b7 charging=false",
           "Wybierz kraj \u00d7 klas\u0119 \u00d7 przedmiot. Oferta edukacyjna: 9 kart globalnych, 0 kart krajowych, 0 granularno\u015bci klasa/przedmiot; {total} kom\u00f3rek \u0142\u0105cznie, 0 zapalonych, {grey} szarych, zero fa\u0142szywych kurs\u00f3w. \u0141a\u0144cuch: wiersz edukacji \u2192 magistrala gw \u2192 os\u0105d cz\u0142onkostwa \u2192 u\u017cytkownik wybiera wed\u0142ug poziomu.",
           "Wybierz kraj", "Wybierz klas\u0119", "Wybierz przedmiot",
           "Zobacz", "Kom\u00f3rka", "szara luka", "uprawnienie", "Blokady",
           "Nag\u0142\u00f3wek katalogu (niepe\u0142ny wyb\u00f3r",
           "Nazwana odmowa", "Kokpit", "Wr\u00f3\u0107 do listy u\u017cytkownik\u00f3w"],
}


def teaching_catalogue():
    return {code: dict(zip(TEACHING_KEYS, TEACHING_CATALOGUE[code]))
            for code in LANGUAGE_CODES}


def teaching_catalogue_closure():
    return (set(TEACHING_CATALOGUE) == set(LANGUAGE_CODES)
            and len(TEACHING_KEYS) == len(set(TEACHING_KEYS))
            and all(len(TEACHING_CATALOGUE[c]) == len(TEACHING_KEYS)
                    and all(isinstance(v, str) and v.strip()
                            for v in TEACHING_CATALOGUE[c])
                    and "sellable=0" in TEACHING_CATALOGUE[c][1]
                    and "charging=false" in TEACHING_CATALOGUE[c][1]
                    and "{total}" in TEACHING_CATALOGUE[c][2]
                    and "{grey}" in TEACHING_CATALOGUE[c][2]
                    for c in LANGUAGE_CODES))


def teaching_copy(language="zh"):
    """Resolve teaching body copy; unknown named-fallbacks to en."""
    code = (language or "").strip()
    fallback = code not in LANGUAGE_CODES
    if fallback:
        code = DEFAULT_LANGUAGE
    return code, dict(zip(TEACHING_KEYS,
                          TEACHING_CATALOGUE[code])), fallback


# Data-types page body copy: sixth page-body face translated in
# full (12 x 19 = 228). Sale unit is the data type; tier quota and
# gap-grey wording hold in every language, banner keeps hard-gate
# tokens sellable=0 / charging=false verbatim, body keeps
# {rows}/{bridged}/{cards}/{gap} placeholders. Data-type row labels
# are registry data labels, not body copy, and stay untranslated.
DATA_TYPES_KEYS = ["title", "banner", "body", "quota_title",
                   "tier_col", "catalogue_col", "deep_col",
                   "depth_col", "headline_all", "deep_select",
                   "types_title", "type_col", "cards_col",
                   "state_col", "bridged", "gap_grey", "gap_label",
                   "back_cockpit", "back_users"]
DATA_TYPES_CATALOGUE = {
    "en": ["Data-type catalogue (sale unit = data type)",
           "Local sample demo \u00b7 not deployed \u00b7 sellable=0 \u00b7 charging=false \u00b7 price reserved to the helmsman",
           "Chain: data source \u2192 classification \u2192 bus gw \u2192 membership-tier judgment \u2192 user chooses by tier. Registry {rows} rows, {bridged} bridged / {cards} cards, {gap} gap rows grey; INTERNAL_ONLY/HOLD never enter the sale face.",
           "Four-tier quota", "Tier", "Catalogue", "Deep-select quota",
           "Depth", "All {rows} rows headline", "Deep-select {n}",
           "Data types", "Type", "Cards", "State", "Bridged",
           "Gap grey, not selectable",
           "Registry gap row (real name pending sync)",
           "Cockpit", "Back to user list"],
    "zh": ["\u6570\u636e\u7c7b\u578b\u76ee\u5f55\uff08\u552e\u5356\u5355\u4f4d=\u6570\u636e\u7c7b\u578b\uff09",
           "\u672c\u5730\u6837\u672c\u6f14\u793a \u00b7 \u672a\u90e8\u7f72 \u00b7 sellable=0 \u00b7 charging=false \u00b7 \u4ef7\u683c\u4fdd\u7559\u638c\u8235\u4eba",
           "\u94fe\uff1a\u6570\u636e\u6e90 \u2192 \u5206\u7c7b \u2192 \u603b\u7ebfgw \u2192 \u4f1a\u5458\u7b49\u7ea7\u5224\u5b9a \u2192 \u7528\u6237\u6309\u7b49\u7ea7\u9009\u62e9\u3002\u767b\u8bb0\u518c{rows}\u884c\uff0c\u5df2\u6865\u63a5{bridged}\u884c/{cards}\u5361\uff0cgap{gap}\u884c\u7070\u663e\uff1bINTERNAL_ONLY/HOLD\u4e0d\u5165\u552e\u5356\u9762\u3002",
           "\u56db\u6863\u914d\u989d", "\u6863\u4f4d", "\u76ee\u5f55", "\u6df1\u9009\u914d\u989d",
           "\u6df1\u5ea6", "\u5168{rows}\u884c headline", "\u6df1\u9009 {n}",
           "\u6570\u636e\u7c7b\u578b", "\u7c7b\u578b", "\u5361\u6570", "\u72b6\u6001", "\u5df2\u6865\u63a5",
           "gap\u7070\u663e\u4e0d\u53ef\u9009",
           "\u767b\u8bb0\u518cgap\u884c\uff08\u5b9e\u540d\u5f85\u540c\u6b65\uff09",
           "\u9a7e\u9a76\u8231", "\u56de\u7528\u6237\u5217\u8868"],
    "ja": ["\u30c7\u30fc\u30bf\u7a2e\u5225\u30ab\u30bf\u30ed\u30b0\uff08\u8ca9\u58f2\u5358\u4f4d=\u30c7\u30fc\u30bf\u7a2e\u5225\uff09",
           "\u30ed\u30fc\u30ab\u30eb\u30b5\u30f3\u30d7\u30eb \u00b7 \u672a\u30c7\u30d7\u30ed\u30a4 \u00b7 sellable=0 \u00b7 charging=false \u00b7 \u4fa1\u683c\u306f\u64cd\u8235\u8005\u4fdd\u7559",
           "\u30c1\u30a7\u30fc\u30f3\uff1a\u30c7\u30fc\u30bf\u30bd\u30fc\u30b9 \u2192 \u5206\u985e \u2192 \u30d0\u30b9gw \u2192 \u4f1a\u54e1\u7b49\u7d1a\u5224\u5b9a \u2192 \u30e6\u30fc\u30b6\u30fc\u304c\u7b49\u7d1a\u3067\u9078\u629e\u3002\u767b\u9332{rows}\u884c\u3001\u30d6\u30ea\u30c3\u30b8\u6e08{bridged}\u884c/{cards}\u30ab\u30fc\u30c9\u3001gap{gap}\u884c\u30b0\u30ec\u30fc\uff1bINTERNAL_ONLY/HOLD\u306f\u8ca9\u58f2\u9762\u306b\u5165\u3089\u306a\u3044\u3002",
           "4\u7b49\u7d1a\u30af\u30a9\u30fc\u30bf", "\u7b49\u7d1a", "\u30ab\u30bf\u30ed\u30b0", "\u6df1\u9078\u30af\u30a9\u30fc\u30bf",
           "\u6df1\u3055", "\u5168{rows}\u884c headline", "\u6df1\u9078 {n}",
           "\u30c7\u30fc\u30bf\u7a2e\u5225", "\u7a2e\u5225", "\u30ab\u30fc\u30c9\u6570", "\u72b6\u614b", "\u30d6\u30ea\u30c3\u30b8\u6e08",
           "gap\u30b0\u30ec\u30fc\u9078\u629e\u4e0d\u53ef",
           "\u767b\u9332gap\u884c\uff08\u5b9f\u540d\u540c\u671f\u5f85\u3061\uff09",
           "\u30b3\u30c3\u30af\u30d4\u30c3\u30c8", "\u30e6\u30fc\u30b6\u30fc\u30ea\u30b9\u30c8\u306b\u623b\u308b"],
    "ko": ["\ub370\uc774\ud130 \uc720\ud615 \uce74\ud0c8\ub85c\uadf8 (\ud310\ub9e4 \ub2e8\uc704=\ub370\uc774\ud130 \uc720\ud615)",
           "\ub85c\uceec \uc0d8\ud50c \u00b7 \ubbf8\ubc30\ud3ec \u00b7 sellable=0 \u00b7 charging=false \u00b7 \uac00\uaca9\uc740 \uc870\ud0c0\uc218 \ubcf4\ub958",
           "\uccb4\uc778: \ub370\uc774\ud130 \uc6d0\ucc9c \u2192 \ubd84\ub958 \u2192 \ubc84\uc2a4 gw \u2192 \ud68c\uc6d0 \ub4f1\uae09 \ud310\uc815 \u2192 \uc0ac\uc6a9\uc790\uac00 \ub4f1\uae09\uc73c\ub85c \uc120\ud0dd. \ub4f1\ub85d {rows}\ud589, \ub0a8\uc740\ub9ac {bridged}\ud589/{cards}\uce74\ub4dc, gap {gap}\ud589 \ud68c\uc0c9; INTERNAL_ONLY/HOLD\ub294 \ud310\ub9e4\uba74\uc5d0 \ub4e4\uc5b4\uac00\uc9c0 \uc54a\uc74c.",
           "4\ub4f1\uae09 \ud560\ub2f9", "\ub4f1\uae09", "\uce74\ud0c8\ub85c\uadf8", "\uc2ec\uce35 \uc120\ud0dd \ud560\ub2f9",
           "\uae4a\uc774", "\uc804\uccb4 {rows}\ud589 headline", "\uc2ec\uce35 \uc120\ud0dd {n}",
           "\ub370\uc774\ud130 \uc720\ud615", "\uc720\ud615", "\uce74\ub4dc \uc218", "\uc0c1\ud0dc", "\ub0a8\uc740\ub9ac \uc644\ub8cc",
           "gap \ud68c\uc0c9 \uc120\ud0dd \ubd88\uac00",
           "\ub4f1\ub85d gap \ud589 (\uc2e4\uba85 \ub3d9\uae30\ud654 \ub300\uae30)",
           "\ucf55\ud54f", "\uc0ac\uc6a9\uc790 \ubaa9\ub85d\uc73c\ub85c \ub3cc\uc544\uac00\uae30"],
    "de": ["Datentyp-Katalog (Verkaufseinheit = Datentyp)",
           "Lokale Demo \u00b7 nicht bereitgestellt \u00b7 sellable=0 \u00b7 charging=false \u00b7 Preis dem Steuermann vorbehalten",
           "Kette: Datenquelle \u2192 Klassifikation \u2192 Bus gw \u2192 Mitgliedschaftsstufen-Urteil \u2192 Nutzer w\u00e4hlt nach Stufe. Register {rows} Zeilen, {bridged} verbunden / {cards} Karten, {gap} Gap-Zeilen grau; INTERNAL_ONLY/HOLD nie auf der Verkaufsfl\u00e4che.",
           "Vier-Stufen-Kontingent", "Stufe", "Katalog", "Tiefenauswahl-Kontingent",
           "Tiefe", "Alle {rows} Zeilen headline", "Tiefenauswahl {n}",
           "Datentypen", "Typ", "Karten", "Status", "Verbunden",
           "Gap grau, nicht w\u00e4hlbar",
           "Register-Gap-Zeile (echter Name wartet auf Sync)",
           "Cockpit", "Zur\u00fcck zur Nutzerliste"],
    "fr": ["Catalogue des types de donn\u00e9es (unit\u00e9 de vente = type de donn\u00e9es)",
           "D\u00e9mo locale \u00b7 non d\u00e9ploy\u00e9e \u00b7 sellable=0 \u00b7 charging=false \u00b7 prix r\u00e9serv\u00e9 au timonier",
           "Cha\u00eene : source de donn\u00e9es \u2192 classification \u2192 bus gw \u2192 jugement de niveau d'adh\u00e9sion \u2192 l'utilisateur choisit selon son niveau. Registre {rows} lignes, {bridged} reli\u00e9es / {cards} cartes, {gap} lignes gap en gris ; INTERNAL_ONLY/HOLD jamais sur la face de vente.",
           "Quota quatre niveaux", "Niveau", "Catalogue", "Quota de s\u00e9lection profonde",
           "Profondeur", "Toutes les {rows} lignes headline", "S\u00e9lection profonde {n}",
           "Types de donn\u00e9es", "Type", "Cartes", "Statut", "Reli\u00e9",
           "Gap en gris, non s\u00e9lectionnable",
           "Ligne gap du registre (nom r\u00e9el en attente de sync)",
           "Cockpit", "Retour \u00e0 la liste des utilisateurs"],
    "es": ["Cat\u00e1logo de tipos de datos (unidad de venta = tipo de datos)",
           "Demo local \u00b7 no desplegada \u00b7 sellable=0 \u00b7 charging=false \u00b7 precio reservado al timonel",
           "Cadena: fuente de datos \u2192 clasificaci\u00f3n \u2192 bus gw \u2192 juicio de nivel de membres\u00eda \u2192 el usuario elige por nivel. Registro {rows} filas, {bridged} enlazadas / {cards} tarjetas, {gap} filas gap en gris; INTERNAL_ONLY/HOLD nunca en la cara de venta.",
           "Cuota de cuatro niveles", "Nivel", "Cat\u00e1logo", "Cuota de selecci\u00f3n profunda",
           "Profundidad", "Las {rows} filas headline", "Selecci\u00f3n profunda {n}",
           "Tipos de datos", "Tipo", "Tarjetas", "Estado", "Enlazado",
           "Gap en gris, no seleccionable",
           "Fila gap del registro (nombre real pendiente de sync)",
           "Cabina", "Volver a la lista de usuarios"],
    "pt": ["Cat\u00e1logo de tipos de dados (unidade de venda = tipo de dados)",
           "Demo local \u00b7 n\u00e3o implantada \u00b7 sellable=0 \u00b7 charging=false \u00b7 pre\u00e7o reservado ao timoneiro",
           "Cadeia: fonte de dados \u2192 classifica\u00e7\u00e3o \u2192 barramento gw \u2192 julgamento de n\u00edvel de assinatura \u2192 usu\u00e1rio escolhe por n\u00edvel. Registro {rows} linhas, {bridged} ligadas / {cards} cart\u00f5es, {gap} linhas gap em cinza; INTERNAL_ONLY/HOLD nunca na face de venda.",
           "Quota de quatro n\u00edveis", "N\u00edvel", "Cat\u00e1logo", "Quota de sele\u00e7\u00e3o profunda",
           "Profundidade", "Todas as {rows} linhas headline", "Sele\u00e7\u00e3o profunda {n}",
           "Tipos de dados", "Tipo", "Cart\u00f5es", "Estado", "Ligado",
           "Gap em cinza, n\u00e3o selecion\u00e1vel",
           "Linha gap do registro (nome real aguardando sync)",
           "Cockpit", "Voltar \u00e0 lista de usu\u00e1rios"],
    "it": ["Catalogo dei tipi di dati (unit\u00e0 di vendita = tipo di dati)",
           "Demo locale \u00b7 non distribuita \u00b7 sellable=0 \u00b7 charging=false \u00b7 prezzo riservato al timoniere",
           "Catena: fonte dati \u2192 classificazione \u2192 bus gw \u2192 giudizio di livello di abbonamento \u2192 l'utente sceglie per livello. Registro {rows} righe, {bridged} collegate / {cards} schede, {gap} righe gap in grigio; INTERNAL_ONLY/HOLD mai sulla faccia di vendita.",
           "Quota quattro livelli", "Livello", "Catalogo", "Quota di selezione profonda",
           "Profondit\u00e0", "Tutte le {rows} righe headline", "Selezione profonda {n}",
           "Tipi di dati", "Tipo", "Schede", "Stato", "Collegato",
           "Gap in grigio, non selezionabile",
           "Riga gap del registro (nome reale in attesa di sync)",
           "Cockpit", "Torna all'elenco utenti"],
    "nl": ["Datatypecatalogus (verkoopeenheid = datatype)",
           "Lokale demo \u00b7 niet uitgerold \u00b7 sellable=0 \u00b7 charging=false \u00b7 prijs voorbehouden aan de roerganger",
           "Keten: gegevensbron \u2192 classificatie \u2192 bus gw \u2192 lidmaatschapsniveau-oordeel \u2192 gebruiker kiest op niveau. Register {rows} rijen, {bridged} verbonden / {cards} kaarten, {gap} gap-rijen grijs; INTERNAL_ONLY/HOLD nooit op het verkoopvlak.",
           "Quota vier niveaus", "Niveau", "Catalogus", "Diepeselectie-quota",
           "Diepte", "Alle {rows} rijen headline", "Diepeselectie {n}",
           "Datatypen", "Type", "Kaarten", "Status", "Verbonden",
           "Gap grijs, niet selecteerbaar",
           "Register-gap-rij (echte naam wacht op sync)",
           "Cockpit", "Terug naar gebruikerslijst"],
    "sv": ["Datatypskatalog (f\u00f6rs\u00e4ljningsenhet = datatyp)",
           "Lokal demo \u00b7 ej driftsatt \u00b7 sellable=0 \u00b7 charging=false \u00b7 pris reserverat f\u00f6r rorsmannen",
           "Kedja: datak\u00e4lla \u2192 klassificering \u2192 buss gw \u2192 medlemskapsniv\u00e5bed\u00f6mning \u2192 anv\u00e4ndaren v\u00e4ljer efter niv\u00e5. Register {rows} rader, {bridged} kopplade / {cards} kort, {gap} gap-rader gr\u00e5; INTERNAL_ONLY/HOLD aldrig p\u00e5 f\u00f6rs\u00e4ljningsytan.",
           "Kvot fyra niv\u00e5er", "Niv\u00e5", "Katalog", "Djupvalskvot",
           "Djup", "Alla {rows} rader headline", "Djupval {n}",
           "Datatyper", "Typ", "Kort", "Status", "Kopplad",
           "Gap gr\u00e5, ej valbar",
           "Register-gap-rad (verkligt namn v\u00e4ntar p\u00e5 sync)",
           "Cockpit", "Tillbaka till anv\u00e4ndarlistan"],
    "pl": ["Katalog typ\u00f3w danych (jednostka sprzeda\u017cy = typ danych)",
           "Lokalne demo \u00b7 niewdro\u017cone \u00b7 sellable=0 \u00b7 charging=false \u00b7 cena zastrze\u017cona dla sternika",
           "\u0141a\u0144cuch: \u017ar\u00f3d\u0142o danych \u2192 klasyfikacja \u2192 magistrala gw \u2192 os\u0105d poziomu cz\u0142onkostwa \u2192 u\u017cytkownik wybiera wed\u0142ug poziomu. Rejestr {rows} wierszy, {bridged} po\u0142\u0105czonych / {cards} kart, {gap} wierszy gap na szaro; INTERNAL_ONLY/HOLD nigdy na powierzchni sprzeda\u017cy.",
           "Limit czterech poziom\u00f3w", "Poziom", "Katalog", "Limit wyboru g\u0142\u0119bokiego",
           "G\u0142\u0119boko\u015b\u0107", "Wszystkie {rows} wierszy headline", "Wyb\u00f3r g\u0142\u0119boki {n}",
           "Typy danych", "Typ", "Karty", "Status", "Po\u0142\u0105czony",
           "Gap na szaro, niewybieralny",
           "Wiersz gap rejestru (prawdziwa nazwa czeka na sync)",
           "Kokpit", "Wr\u00f3\u0107 do listy u\u017cytkownik\u00f3w"],
}


def data_types_catalogue():
    return {code: dict(zip(DATA_TYPES_KEYS, DATA_TYPES_CATALOGUE[code]))
            for code in LANGUAGE_CODES}


def data_types_catalogue_closure():
    return (set(DATA_TYPES_CATALOGUE) == set(LANGUAGE_CODES)
            and len(DATA_TYPES_KEYS) == len(set(DATA_TYPES_KEYS))
            and all(len(DATA_TYPES_CATALOGUE[c]) == len(DATA_TYPES_KEYS)
                    and all(isinstance(v, str) and v.strip()
                            for v in DATA_TYPES_CATALOGUE[c])
                    and "sellable=0" in DATA_TYPES_CATALOGUE[c][1]
                    and "charging=false" in DATA_TYPES_CATALOGUE[c][1]
                    and "{rows}" in DATA_TYPES_CATALOGUE[c][2]
                    and "{gap}" in DATA_TYPES_CATALOGUE[c][2]
                    for c in LANGUAGE_CODES))


def data_types_copy(language="zh"):
    """Resolve data-types body copy; unknown named-fallbacks to en."""
    code = (language or "").strip()
    fallback = code not in LANGUAGE_CODES
    if fallback:
        code = DEFAULT_LANGUAGE
    return code, dict(zip(DATA_TYPES_KEYS,
                          DATA_TYPES_CATALOGUE[code])), fallback

# Membership-shop page-body catalogue (skeleton gap 4, seventh
# face): 12 languages x 19 keys = 228. Buy-inside-cockpit, no
# standalone page, address never exposed and checkout-closed
# wording hold in every language; banner keeps hard-gate tokens.
MEMBERSHIP_KEYS = ['title', 'banner', 'storage', 'sources', 'devices', 'groups', 'deep_select', 'checkout_closed', 'from_tier', 'to_tier', 'preview_btn', 'preview_line', 'added', 'removed', 'none', 'blockers', 'back_cockpit', 'data_types_link', 'rejected']
MEMBERSHIP_CATALOGUE = {
    'en': [
           'Membership (buy inside the cockpit)',
           'Local sample demo · not deployed · buy only inside the cockpit · no standalone purchase page · membership address never exposed · sellable=0 · charging=false · checkout closed',
           'Storage',
           'sources',
           'devices',
           'groups',
           'Data deep-select',
           'Checkout closed purchasable=false',
           'Current tier',
           'Target tier',
           'Preview difference',
           'Preview {from_tier} → {to_tier} ({direction}): price ${price_from} → ${price_to} (diff ${price_diff}), data deep-select {deep_from} → {deep_to}, applied=false, no tier change, no charge.',
           'Features added',
           'Features removed',
           'none',
           'Opening blockers: {blockers} (first charge waits for helmsman release + legal review)',
           'Back to cockpit',
           'Data types',
           'Named rejection',
           ],
    'zh': [
           '会员（驾驶舱内购买面）',
           '本地样本演示 · 未部署 · 只在驾驶舱内买 · 无独立购买页 · 会员地址不暴露 · sellable=0 · charging=false · 结账关死',
           '存储',
           '源',
           '设备',
           '群',
           '数据深选',
           '结账关死 purchasable=false',
           '现档',
           '目标档',
           '预览差异',
           '预览 {from_tier} → {to_tier}（{direction}）：价格 ${price_from} → ${price_to}（差 ${price_diff}），数据深选 {deep_from} → {deep_to}，applied=false 不落档不收费。',
           '新增权益',
           '移除权益',
           '无',
           '开通卡点：{blockers}（首次收费等掌舵人放行+法律复核）',
           '回驾驶舱',
           '数据类型',
           '具名拒绝',
           ],
    'ja': [
           '会員（コックピット内購入面）',
           'ローカルサンプル · 未デプロイ · コックピット内でのみ購入 · 独立購入ページなし · 会員アドレス非公開 · sellable=0 · charging=false · チェックアウト閉鎖',
           'ストレージ',
           'ソース',
           'デバイス',
           'グループ',
           'データ深選',
           'チェックアウト閉鎖 purchasable=false',
           '現在等級',
           '目標等級',
           '差分プレビュー',
           'プレビュー {from_tier} → {to_tier}（{direction}）：価格 ${price_from} → ${price_to}（差 ${price_diff}）、データ深選 {deep_from} → {deep_to}、applied=false 等級変更なし・課金なし。',
           '追加特典',
           '削除特典',
           'なし',
           '開始ブロッカー：{blockers}（初回課金は操舵者承認+法務レビュー待ち）',
           'コックピットに戻る',
           'データ種別',
           '具名拒否',
           ],
    'ko': [
           '회원 (콕핏 내 구매면)',
           '로컬 샘플 · 미배포 · 콕핏 안에서만 구매 · 독립 구매 페이지 없음 · 회원 주소 비공개 · sellable=0 · charging=false · 결제 닫힘',
           '저장',
           '소스',
           '기기',
           '그룹',
           '데이터 심층 선택',
           '결제 닫힘 purchasable=false',
           '현재 등급',
           '목표 등급',
           '차이 미리보기',
           '미리보기 {from_tier} → {to_tier} ({direction}): 가격 ${price_from} → ${price_to} (차이 ${price_diff}), 데이터 심층 선택 {deep_from} → {deep_to}, applied=false 등급 변경 없음·과금 없음.',
           '추가 혜택',
           '제거 혜택',
           '없음',
           '개통 차단: {blockers} (첫 과금은 조타수 승인+법률 검토 대기)',
           '콕핏으로 돌아가기',
           '데이터 유형',
           '명명 거부',
           ],
    'de': [
           'Mitgliedschaft (Kauf im Cockpit)',
           'Lokale Demo · nicht bereitgestellt · Kauf nur im Cockpit · keine eigenständige Kaufseite · Mitgliedschaftsadresse nie offengelegt · sellable=0 · charging=false · Checkout geschlossen',
           'Speicher',
           'Quellen',
           'Geräte',
           'Gruppen',
           'Daten-Tiefenauswahl',
           'Checkout geschlossen purchasable=false',
           'Aktuelle Stufe',
           'Zielstufe',
           'Differenz vorschauen',
           'Vorschau {from_tier} → {to_tier} ({direction}): Preis ${price_from} → ${price_to} (Diff. ${price_diff}), Daten-Tiefenauswahl {deep_from} → {deep_to}, applied=false, kein Stufenwechsel, keine Gebühr.',
           'Hinzugefügte Leistungen',
           'Entfernte Leistungen',
           'keine',
           'Öffnungsblocker: {blockers} (erste Gebühr wartet auf Steuermann-Freigabe + Rechtsprüfung)',
           'Zurück zum Cockpit',
           'Datentypen',
           'Benannte Ablehnung',
           ],
    'fr': [
           'Adhésion (achat dans le cockpit)',
           "Démo locale · non déployée · achat uniquement dans le cockpit · aucune page d'achat autonome · adresse d'adhésion jamais exposée · sellable=0 · charging=false · paiement fermé",
           'Stockage',
           'sources',
           'appareils',
           'groupes',
           'Sélection profonde de données',
           'Paiement fermé purchasable=false',
           'Niveau actuel',
           'Niveau cible',
           'Prévisualiser la différence',
           'Aperçu {from_tier} → {to_tier} ({direction}) : prix ${price_from} → ${price_to} (diff. ${price_diff}), sélection profonde {deep_from} → {deep_to}, applied=false, aucun changement de niveau, aucun frais.',
           'Avantages ajoutés',
           'Avantages retirés',
           'aucun',
           "Bloqueurs d'ouverture : {blockers} (premier frais en attente de l'accord du timonier + revue juridique)",
           'Retour au cockpit',
           'Types de données',
           'Refus nommé',
           ],
    'es': [
           'Membresía (compra dentro de la cabina)',
           'Demo local · no desplegada · compra solo dentro de la cabina · sin página de compra independiente · dirección de membresía nunca expuesta · sellable=0 · charging=false · pago cerrado',
           'Almacenamiento',
           'fuentes',
           'dispositivos',
           'grupos',
           'Selección profunda de datos',
           'Pago cerrado purchasable=false',
           'Nivel actual',
           'Nivel objetivo',
           'Previsualizar diferencia',
           'Vista previa {from_tier} → {to_tier} ({direction}): precio ${price_from} → ${price_to} (dif. ${price_diff}), selección profunda {deep_from} → {deep_to}, applied=false, sin cambio de nivel ni cargo.',
           'Beneficios añadidos',
           'Beneficios retirados',
           'ninguno',
           'Bloqueos de apertura: {blockers} (primer cargo espera aprobación del timonel + revisión legal)',
           'Volver a la cabina',
           'Tipos de datos',
           'Rechazo nombrado',
           ],
    'pt': [
           'Assinatura (compra dentro do cockpit)',
           'Demo local · não implantada · compra apenas dentro do cockpit · sem página de compra independente · endereço de assinatura nunca exposto · sellable=0 · charging=false · checkout fechado',
           'Armazenamento',
           'fontes',
           'dispositivos',
           'grupos',
           'Seleção profunda de dados',
           'Checkout fechado purchasable=false',
           'Nível atual',
           'Nível alvo',
           'Pré-visualizar diferença',
           'Pré-visualização {from_tier} → {to_tier} ({direction}): preço ${price_from} → ${price_to} (dif. ${price_diff}), seleção profunda {deep_from} → {deep_to}, applied=false, sem mudança de nível nem cobrança.',
           'Benefícios adicionados',
           'Benefícios removidos',
           'nenhum',
           'Bloqueios de abertura: {blockers} (primeira cobrança aguarda aprovação do timoneiro + revisão jurídica)',
           'Voltar ao cockpit',
           'Tipos de dados',
           'Recusa nomeada',
           ],
    'it': [
           'Abbonamento (acquisto nel cockpit)',
           'Demo locale · non distribuita · acquisto solo nel cockpit · nessuna pagina di acquisto autonoma · indirizzo abbonamento mai esposto · sellable=0 · charging=false · checkout chiuso',
           'Archiviazione',
           'fonti',
           'dispositivi',
           'gruppi',
           'Selezione profonda dati',
           'Checkout chiuso purchasable=false',
           'Livello attuale',
           'Livello obiettivo',
           'Anteprima differenza',
           'Anteprima {from_tier} → {to_tier} ({direction}): prezzo ${price_from} → ${price_to} (diff. ${price_diff}), selezione profonda {deep_from} → {deep_to}, applied=false, nessun cambio livello, nessun addebito.',
           'Vantaggi aggiunti',
           'Vantaggi rimossi',
           'nessuno',
           'Blocchi di apertura: {blockers} (primo addebito in attesa di approvazione del timoniere + revisione legale)',
           'Torna al cockpit',
           'Tipi di dati',
           'Rifiuto nominato',
           ],
    'nl': [
           'Lidmaatschap (kopen in de cockpit)',
           'Lokale demo · niet uitgerold · koop alleen in de cockpit · geen aparte kooppagina · lidmaatschapsadres nooit blootgesteld · sellable=0 · charging=false · afrekenen gesloten',
           'Opslag',
           'bronnen',
           'apparaten',
           'groepen',
           'Diepeselectie gegevens',
           'Afrekenen gesloten purchasable=false',
           'Huidig niveau',
           'Doelniveau',
           'Verschil bekijken',
           'Voorbeeld {from_tier} → {to_tier} ({direction}): prijs ${price_from} → ${price_to} (verschil ${price_diff}), diepeselectie {deep_from} → {deep_to}, applied=false, geen niveauwijziging, geen kosten.',
           'Toegevoegde voordelen',
           'Verwijderde voordelen',
           'geen',
           'Openingsblokkades: {blockers} (eerste kosten wachten op goedkeuring roerganger + juridische toets)',
           'Terug naar cockpit',
           'Datatypen',
           'Benoemde afwijzing',
           ],
    'sv': [
           'Medlemskap (köp i cockpiten)',
           'Lokal demo · ej driftsatt · köp endast i cockpiten · ingen fristående köpsida · medlemskapsadress aldrig exponerad · sellable=0 · charging=false · kassa stängd',
           'Lagring',
           'källor',
           'enheter',
           'grupper',
           'Djupval data',
           'Kassa stängd purchasable=false',
           'Nuvarande nivå',
           'Målnivå',
           'Förhandsvisa skillnad',
           'Förhandsvisning {from_tier} → {to_tier} ({direction}): pris ${price_from} → ${price_to} (diff. ${price_diff}), djupval {deep_from} → {deep_to}, applied=false, ingen nivåändring, ingen avgift.',
           'Tillagda förmåner',
           'Borttagna förmåner',
           'inga',
           'Öppningsblockerare: {blockers} (första avgift väntar på rorsmans godkännande + juridisk granskning)',
           'Tillbaka till cockpit',
           'Datatyper',
           'Namngiven avvisning',
           ],
    'pl': [
           'Członkostwo (zakup w kokpicie)',
           'Lokalne demo · niewdrożone · zakup tylko w kokpicie · brak osobnej strony zakupu · adres członkostwa nigdy nieujawniony · sellable=0 · charging=false · kasa zamknięta',
           'Pamięć',
           'źródła',
           'urządzenia',
           'grupy',
           'Wybór głęboki danych',
           'Kasa zamknięta purchasable=false',
           'Obecny poziom',
           'Poziom docelowy',
           'Podgląd różnicy',
           'Podgląd {from_tier} → {to_tier} ({direction}): cena ${price_from} → ${price_to} (różnica ${price_diff}), wybór głęboki {deep_from} → {deep_to}, applied=false, bez zmiany poziomu i opłaty.',
           'Dodane korzyści',
           'Usunięte korzyści',
           'brak',
           'Blokady otwarcia: {blockers} (pierwsza opłata czeka na zgodę sternika + przegląd prawny)',
           'Wróć do kokpitu',
           'Typy danych',
           'Nazwana odmowa',
           ],
}


def membership_catalogue():
    return {code: dict(zip(MEMBERSHIP_KEYS, MEMBERSHIP_CATALOGUE[code]))
            for code in LANGUAGE_CODES}


def membership_catalogue_closure():
    return (set(MEMBERSHIP_CATALOGUE) == set(LANGUAGE_CODES)
            and len(MEMBERSHIP_KEYS) == len(set(MEMBERSHIP_KEYS))
            and all(len(MEMBERSHIP_CATALOGUE[c]) == len(MEMBERSHIP_KEYS)
                    and all(isinstance(v, str) and v.strip()
                            for v in MEMBERSHIP_CATALOGUE[c])
                    and "sellable=0" in MEMBERSHIP_CATALOGUE[c][1]
                    and "charging=false" in MEMBERSHIP_CATALOGUE[c][1]
                    and "{from_tier}" in MEMBERSHIP_CATALOGUE[c][11]
                    for c in LANGUAGE_CODES))


def membership_copy(language="zh"):
    """Resolve membership-shop body copy; unknown named-fallbacks."""
    code = (language or "").strip()
    fallback = code not in LANGUAGE_CODES
    if fallback:
        code = DEFAULT_LANGUAGE
    return code, dict(zip(MEMBERSHIP_KEYS,
                          MEMBERSHIP_CATALOGUE[code])), fallback

SETTINGS_KEYS = ['title', 'banner', 'personal', 'salutation', 'account', 'role', 'tier', 'status', 'storage_line', 'password', 'general', 'language_line', 'save', 'byo_title', 'byo_body', 'none', 'auto', 'placeholder', 'validate', 'back_cockpit']
SETTINGS_CATALOGUE = {'de': ['Persönliches Zentrum · Allgemeine Einstellungen',
        'Lokale Probe · nicht bereitgestellt · sellable=0 · charging=false · echte Zahlen 0/118',
        'Persönliches Zentrum',
        'Anrede',
        'Konto',
        'Rolle',
        'Stufe',
        'Status',
        'Speicher genutzt {used} / Kontingent {quota} (Probe)',
        'Passwort ändern: Produktionsauthentifizierung nicht umgeschaltet, geschlossen '
        '(production_auth_not_switched)',
        'Allgemeine Einstellungen · Sprache',
        'Standard Englisch; Sprachen entwickelter Länder plus Chinesisch, insgesamt {count}, ein '
        'Schalter; aktuell {current}',
        'Speichern (lokale Probe)',
        'Eigener Schlüssel (BYO-Key)',
        'Eine Eingabe mit Hinweis: Claude (sk-ant-…) oder OpenAI-kompatibel (sk-…); der Schlüssel '
        'bleibt in der Nutzerebene, kommt nie in den Bus, nur Sitzung. Diese Seite prüft nur das '
        'Format und verwirft ihn: nicht gespeichert, nicht angezeigt, nicht protokolliert. '
        'Konfiguriert: {configured} Schnittstelle: {provider}',
        'keine',
        'Automatisch erkennen',
        'Schlüssel einfügen (nur prüfen, nicht speichern)',
        'Konfiguration prüfen',
        'Zurück zum Cockpit'],
 'en': ['Personal centre · General settings',
        'Local sample demo · not deployed · sellable=0 · charging=false · true numbers 0/118',
        'Personal centre',
        'Salutation',
        'Account',
        'Role',
        'Tier',
        'Status',
        'Storage used {used} / quota {quota} (sample)',
        'Change password: production auth not switched, closed (production_auth_not_switched)',
        'General settings · Language',
        'Default English; developed-country languages plus Chinese, {count} in total, one-button '
        'switch; current {current}',
        'Save (local sample)',
        'Bring your own key (BYO-Key)',
        'One input with hint: Claude (sk-ant-…) or OpenAI-compatible (sk-…); the key stays in the '
        'user layer, never enters the bus, session only. This page only validates format then '
        'discards it: not stored, not echoed, not audited. Configured: {configured} Interface: '
        '{provider}',
        'none',
        'Auto-detect',
        'Paste your key (validate only, not saved)',
        'Validate configuration',
        'Back to cockpit'],
 'es': ['Centro personal · Ajustes generales',
        'Muestra local · no desplegado · sellable=0 · charging=false · cifras reales 0/118',
        'Centro personal',
        'Tratamiento',
        'Cuenta',
        'Rol',
        'Nivel',
        'Estado',
        'Almacenamiento usado {used} / cuota {quota} (muestra)',
        'Cambiar contraseña: autenticación de producción no cambiada, cerrado '
        '(production_auth_not_switched)',
        'Ajustes generales · Idioma',
        'Inglés por defecto; idiomas de países desarrollados más chino, {count} en total, un '
        'botón; actual {current}',
        'Guardar (muestra local)',
        'Tu propia clave (BYO-Key)',
        'Una entrada con pista: Claude (sk-ant-…) o compatible con OpenAI (sk-…); la clave queda '
        'en la capa de usuario, nunca entra en el bus, solo sesión. Esta página solo valida el '
        'formato y la descarta: no se guarda, no se muestra, no se audita. Configurada: '
        '{configured} Interfaz: {provider}',
        'ninguna',
        'Detección automática',
        'Pega tu clave (solo validar, no guardar)',
        'Validar configuración',
        'Volver a la cabina'],
 'fr': ['Centre personnel · Paramètres généraux',
        'Exemple local · non déployé · sellable=0 · charging=false · chiffres réels 0/118',
        'Centre personnel',
        'Appellation',
        'Compte',
        'Rôle',
        'Niveau',
        'Statut',
        'Stockage utilisé {used} / quota {quota} (exemple)',
        'Changer le mot de passe : authentification de production non basculée, fermé '
        '(production_auth_not_switched)',
        'Paramètres généraux · Langue',
        'Anglais par défaut ; langues des pays développés plus chinois, {count} au total, bascule '
        'en un bouton ; actuel {current}',
        'Enregistrer (exemple local)',
        'Votre propre clé (BYO-Key)',
        'Une saisie avec indice : Claude (sk-ant-…) ou compatible OpenAI (sk-…) ; la clé reste '
        'dans la couche utilisateur, jamais dans le bus, session uniquement. Cette page valide le '
        'format puis la jette : non stockée, non affichée, non auditée. Configurée : {configured} '
        'Interface : {provider}',
        'aucune',
        'Détection auto',
        'Collez votre clé (validation seule, non enregistrée)',
        'Valider la configuration',
        'Retour au cockpit'],
 'it': ['Centro personale · Impostazioni generali',
        'Campione locale · non distribuito · sellable=0 · charging=false · numeri reali 0/118',
        'Centro personale',
        'Appellativo',
        'Account',
        'Ruolo',
        'Livello',
        'Stato',
        'Archiviazione usata {used} / quota {quota} (campione)',
        'Cambia password: autenticazione di produzione non commutata, chiuso '
        '(production_auth_not_switched)',
        'Impostazioni generali · Lingua',
        'Inglese predefinito; lingue dei paesi sviluppati più cinese, {count} in totale, un '
        'pulsante; attuale {current}',
        'Salva (campione locale)',
        'Chiave propria (BYO-Key)',
        'Un inserimento con suggerimento: Claude (sk-ant-…) o compatibile OpenAI (sk-…); la chiave '
        'resta nel livello utente, mai nel bus, solo sessione. Questa pagina valida il formato e '
        'la scarta: non salvata, non mostrata, non registrata. Configurata: {configured} '
        'Interfaccia: {provider}',
        'nessuna',
        'Rilevamento automatico',
        'Incolla la chiave (solo verifica, non salvata)',
        'Verifica configurazione',
        'Torna al cockpit'],
 'ja': ['個人センター · 一般設定',
        'ローカルサンプル · 未デプロイ · sellable=0 · charging=false · 実数0/118',
        '個人センター',
        '呼び名',
        'アカウント',
        '役割',
        'プラン',
        '状態',
        'ストレージ使用 {used} / 上限 {quota}（サンプル）',
        'パスワード変更：本番認証未切替のため閉鎖（production_auth_not_switched）',
        '一般設定 · 言語',
        '既定は英語、先進国言語＋中国語で計{count}種、ワンボタン切替；現在 {current}',
        '保存（ローカルサンプル）',
        '自分のキー（BYO-Key）',
        'ヒント付き入力1つ：Claude（sk-ant-…）またはOpenAI互換（sk-…）；キーはユーザ層に留まりバスに入らず、セッション限定。このページは形式検証後に破棄し、保存・表示・監査しません。設定済み：{configured} '
        'インターフェース：{provider}',
        'なし',
        '自動判定',
        'キーを貼り付け（検証のみ、保存しません）',
        '設定を検証',
        'コックピットへ戻る'],
 'ko': ['개인 센터 · 일반 설정',
        '로컬 샘플 · 미배포 · sellable=0 · charging=false · 실제 수치 0/118',
        '개인 센터',
        '호칭',
        '계정',
        '역할',
        '등급',
        '상태',
        '스토리지 사용 {used} / 할당량 {quota} (샘플)',
        '비밀번호 변경: 프로덕션 인증 미전환으로 닫힘 (production_auth_not_switched)',
        '일반 설정 · 언어',
        '기본 영어, 선진국 언어+중국어 총 {count}종, 원버튼 전환; 현재 {current}',
        '저장 (로컬 샘플)',
        '내 키 사용 (BYO-Key)',
        '힌트가 있는 입력 하나: Claude(sk-ant-…) 또는 OpenAI 호환(sk-…); 키는 사용자 층에 머물고 버스에 들어가지 않으며 세션 전용입니다. 이 '
        '페이지는 형식만 검증하고 버립니다: 저장·표시·감사 없음. 구성됨: {configured} 인터페이스: {provider}',
        '없음',
        '자동 감지',
        '키 붙여넣기 (검증만, 저장 안 함)',
        '구성 검증',
        '콕핏으로 돌아가기'],
 'nl': ['Persoonlijk centrum · Algemene instellingen',
        'Lokaal voorbeeld · niet uitgerold · sellable=0 · charging=false · echte cijfers 0/118',
        'Persoonlijk centrum',
        'Aanspreking',
        'Account',
        'Rol',
        'Niveau',
        'Status',
        'Opslag gebruikt {used} / quotum {quota} (voorbeeld)',
        'Wachtwoord wijzigen: productieauthenticatie niet omgeschakeld, gesloten '
        '(production_auth_not_switched)',
        'Algemene instellingen · Taal',
        'Standaard Engels; talen van ontwikkelde landen plus Chinees, {count} in totaal, één knop; '
        'huidig {current}',
        'Opslaan (lokaal voorbeeld)',
        'Eigen sleutel (BYO-Key)',
        'Eén invoer met hint: Claude (sk-ant-…) of OpenAI-compatibel (sk-…); de sleutel blijft in '
        'de gebruikerslaag, komt nooit in de bus, alleen sessie. Deze pagina controleert alleen '
        'het formaat en gooit hem weg: niet opgeslagen, niet getoond, niet gelogd. Geconfigureerd: '
        '{configured} Interface: {provider}',
        'geen',
        'Automatisch herkennen',
        'Plak je sleutel (alleen controleren, niet opslaan)',
        'Configuratie controleren',
        'Terug naar cockpit'],
 'pl': ['Centrum osobiste · Ustawienia ogólne',
        'Lokalna próbka · niewdrożone · sellable=0 · charging=false · prawdziwe liczby 0/118',
        'Centrum osobiste',
        'Zwrot',
        'Konto',
        'Rola',
        'Poziom',
        'Status',
        'Pamięć użyta {used} / limit {quota} (próbka)',
        'Zmień hasło: uwierzytelnianie produkcyjne nieprzełączone, zamknięte '
        '(production_auth_not_switched)',
        'Ustawienia ogólne · Język',
        'Domyślnie angielski; języki krajów rozwiniętych plus chiński, łącznie {count}, jeden '
        'przycisk; bieżący {current}',
        'Zapisz (lokalna próbka)',
        'Własny klucz (BYO-Key)',
        'Jedno pole z podpowiedzią: Claude (sk-ant-…) lub zgodny z OpenAI (sk-…); klucz zostaje w '
        'warstwie użytkownika, nigdy nie trafia do magistrali, tylko sesja. Ta strona sprawdza '
        'format i go odrzuca: niezapisywany, niewyświetlany, nierejestrowany. Skonfigurowany: '
        '{configured} Interfejs: {provider}',
        'brak',
        'Wykrywanie automatyczne',
        'Wklej klucz (tylko sprawdzenie, bez zapisu)',
        'Sprawdź konfigurację',
        'Wróć do kokpitu'],
 'pt': ['Centro pessoal · Definições gerais',
        'Amostra local · não implantado · sellable=0 · charging=false · números reais 0/118',
        'Centro pessoal',
        'Tratamento',
        'Conta',
        'Função',
        'Nível',
        'Estado',
        'Armazenamento usado {used} / quota {quota} (amostra)',
        'Alterar palavra-passe: autenticação de produção não comutada, fechado '
        '(production_auth_not_switched)',
        'Definições gerais · Idioma',
        'Inglês por omissão; idiomas de países desenvolvidos mais chinês, {count} no total, um '
        'botão; atual {current}',
        'Guardar (amostra local)',
        'A sua própria chave (BYO-Key)',
        'Uma entrada com dica: Claude (sk-ant-…) ou compatível com OpenAI (sk-…); a chave fica na '
        'camada do utilizador, nunca entra no barramento, só sessão. Esta página só valida o '
        'formato e descarta: não guarda, não mostra, não audita. Configurada: {configured} '
        'Interface: {provider}',
        'nenhuma',
        'Deteção automática',
        'Cole a sua chave (só validar, não guardar)',
        'Validar configuração',
        'Voltar ao cockpit'],
 'sv': ['Personligt centrum · Allmänna inställningar',
        'Lokalt exempel · ej driftsatt · sellable=0 · charging=false · verkliga tal 0/118',
        'Personligt centrum',
        'Tilltal',
        'Konto',
        'Roll',
        'Nivå',
        'Status',
        'Lagring använd {used} / kvot {quota} (exempel)',
        'Byt lösenord: produktionsautentisering ej omkopplad, stängt '
        '(production_auth_not_switched)',
        'Allmänna inställningar · Språk',
        'Engelska som standard; utvecklade länders språk plus kinesiska, {count} totalt, en knapp; '
        'aktuell {current}',
        'Spara (lokalt exempel)',
        'Egen nyckel (BYO-Key)',
        'En inmatning med ledtråd: Claude (sk-ant-…) eller OpenAI-kompatibel (sk-…); nyckeln '
        'stannar i användarlagret, går aldrig in i bussen, endast session. Den här sidan '
        'kontrollerar formatet och kastar den: sparas inte, visas inte, loggas inte. Konfigurerad: '
        '{configured} Gränssnitt: {provider}',
        'ingen',
        'Automatisk igenkänning',
        'Klistra in nyckeln (endast kontroll, sparas inte)',
        'Kontrollera konfiguration',
        'Tillbaka till cockpit'],
 'zh': ['个人中心 · 通用设置',
        '本地样本演示 · 未部署 · sellable=0 · charging=false · 真数0/118',
        '个人中心',
        '称呼',
        '账号',
        '角色',
        '档位',
        '状态',
        '存储用量 {used} / 配额 {quota}（样本）',
        '改密码：生产鉴权未切换，关死不落面（production_auth_not_switched）',
        '通用设置 · 语言',
        '默认英文，发达国家语言集+中文共{count}种，一个按钮切换；当前 {current}',
        '保存（本地样本）',
        '自带 Key（BYO-Key）',
        '一个输入口带提示：Claude（sk-ant-…）或 OpenAI '
        '兼容（sk-…）；钥匙存用户层不进总线、会话级。本页面只校验格式即丢弃，不存值、不回显、不入审计。已配置：{configured} 接口：{provider}',
        '无',
        '自动识别',
        '粘贴你的 Key（只校验，不保存）',
        '校验配置',
        '回驾驶舱']}


def settings_catalogue():
    return {code: dict(zip(SETTINGS_KEYS, SETTINGS_CATALOGUE[code]))
            for code in LANGUAGE_CODES}


def settings_catalogue_closure():
    return (set(SETTINGS_CATALOGUE) == set(LANGUAGE_CODES)
            and len(SETTINGS_KEYS) == len(set(SETTINGS_KEYS))
            and all(len(SETTINGS_CATALOGUE[c]) == len(SETTINGS_KEYS)
                    and all(isinstance(v, str) and v.strip()
                            for v in SETTINGS_CATALOGUE[c])
                    and "sellable=0" in SETTINGS_CATALOGUE[c][1]
                    and "charging=false" in SETTINGS_CATALOGUE[c][1]
                    and "{used}" in SETTINGS_CATALOGUE[c][8]
                    and "{configured}" in SETTINGS_CATALOGUE[c][14]
                    for c in LANGUAGE_CODES))


def settings_copy(language="zh"):
    """Resolve settings body copy; unknown named-fallbacks."""
    code = (language or "").strip()
    fallback = code not in LANGUAGE_CODES
    if fallback:
        code = DEFAULT_LANGUAGE
    return code, dict(zip(SETTINGS_KEYS,
                          SETTINGS_CATALOGUE[code])), fallback

# Privacy (user data sovereignty) page body copy: ninth page body
# in the 12-language closed set. Consent default-off/revocable,
# de-identified aggregate only, non-desensitised full data never
# used, export/delete register-only in every language.
PRIVACY_KEYS = ['title', 'banner', 'my_data', 'body', 'consent_no',
                'consent_yes', 'save_consent', 'export_delete',
                'export_body', 'export_btn', 'delete_placeholder',
                'delete_btn', 'status_line', 'persist_durable',
                'persist_memory', 'back_cockpit']
PRIVACY_CATALOGUE = {
 'en': ['User data sovereignty',
        'Local sample demo · not deployed · production not connected · sellable=0 · charging=false · true numbers 0/118',
        'My data',
        'Data sovereignty belongs to the user, stored in isolation; admins never view other people\'s raw data. Only consented de-identified aggregates are used; non-desensitised full data is never used. Aggregate consent is off by default and revocable any time, current: {consent}',
        'Do not consent (default)', 'Consent to de-identified aggregate',
        'Save consent (local sample)', 'Export and deletion',
        'Export only registers an inventory (category / byte estimate / hash); production export is not connected and is never claimed downloadable. Deletion only registers pending identity and legal review and is never claimed deleted.',
        'Register export request', 'Type DELETE_MY_DATA',
        'Register deletion request (not executed)',
        'Export pending {exports} · deletion request {delete} · {persistence}',
        'consent/requests persisted 0600, restored on restart',
        'memory sample, lost on restart (set MEMBER_ADMIN_PRIVACY_PATH to persist)',
        'Back to cockpit'],
 'zh': ['用户数据主权',
        '本地样本演示 · 未部署 · 未接生产 · sellable=0 · charging=false · 真数0/118',
        '我的数据',
        '数据主权归用户，隔离存储；管理员不看他人原始数据。只用经同意的去标识聚合，非脱敏全量不用。聚合同意默认关、可随时撤销，当前：{consent}',
        '不同意（默认）', '同意去标识聚合', '保存同意（本地样本）',
        '导出与删除',
        '导出只登记清单（类别/字节估算/哈希），生产导出未接通、不冒充可下载；删除只登记待身份与法律复核，不冒充已删除。',
        '登记导出申请', '输入 DELETE_MY_DATA', '登记删除申请（不执行）',
        '导出待处理 {exports} · 删除申请 {delete} · {persistence}',
        '同意/申请0600落盘重启恢复',
        '内存样本重启丢失（设 MEMBER_ADMIN_PRIVACY_PATH 落盘）',
        '回驾驶舱'],
 'ja': ['ユーザーデータ主権',
        'ローカルサンプル · 未デプロイ · 本番未接続 · sellable=0 · charging=false · 実数0/118',
        '私のデータ',
        'データ主権はユーザーに帰属し、隔離して保存されます。管理者は他人の生データを見ません。同意済みの非識別集計のみ使用し、非匿名化の全量は使用しません。集計同意はデフォルトでオフ、いつでも取消可能、現在：{consent}',
        '同意しない（デフォルト）', '非識別集計に同意',
        '同意を保存（ローカルサンプル）', 'エクスポートと削除',
        'エクスポートは目録（カテゴリ/バイト推定/ハッシュ）の登録のみで、本番エクスポートは未接続、ダウンロード可能とは主張しません。削除は本人確認と法務審査待ちの登録のみで、削除済みとは主張しません。',
        'エクスポート申請を登録', 'DELETE_MY_DATA と入力',
        '削除申請を登録（実行しない）',
        'エクスポート保留 {exports} · 削除申請 {delete} · {persistence}',
        '同意/申請は0600で永続化、再起動で復元',
        'メモリサンプル、再起動で消失（MEMBER_ADMIN_PRIVACY_PATH で永続化）',
        'コックピットへ戻る'],
 'ko': ['사용자 데이터 주권',
        '로컬 샘플 · 미배포 · 프로덕션 미연결 · sellable=0 · charging=false · 실제 수치 0/118',
        '내 데이터',
        '데이터 주권은 사용자에게 있으며 격리 저장됩니다. 관리자는 다른 사람의 원본 데이터를 보지 않습니다. 동의한 비식별 집계만 사용하고 비익명 전체 데이터는 사용하지 않습니다. 집계 동의는 기본 꺼짐이며 언제든 철회 가능, 현재: {consent}',
        '동의하지 않음 (기본)', '비식별 집계에 동의',
        '동의 저장 (로컬 샘플)', '내보내기와 삭제',
        '내보내기는 목록(범주/바이트 추정/해시) 등록만 하며 프로덕션 내보내기는 연결되지 않았고 다운로드 가능하다고 주장하지 않습니다. 삭제는 신원 및 법률 검토 대기 등록만 하며 삭제됐다고 주장하지 않습니다.',
        '내보내기 신청 등록', 'DELETE_MY_DATA 입력',
        '삭제 신청 등록 (실행 안 함)',
        '내보내기 대기 {exports} · 삭제 신청 {delete} · {persistence}',
        '동의/신청 0600 영속화, 재시작 시 복원',
        '메모리 샘플, 재시작 시 손실 (MEMBER_ADMIN_PRIVACY_PATH 설정 시 영속화)',
        '콕핏으로 돌아가기'],
 'de': ['Datensouveränität der Nutzer',
        'Lokale Probe · nicht bereitgestellt · Produktion nicht verbunden · sellable=0 · charging=false · echte Zahlen 0/118',
        'Meine Daten',
        'Die Datensouveränität gehört dem Nutzer, isoliert gespeichert; Admins sehen nie Rohdaten anderer. Nur eingewilligte de-identifizierte Aggregate werden genutzt; nicht anonymisierte Gesamtdaten nie. Aggregat-Einwilligung ist standardmäßig aus und jederzeit widerrufbar, aktuell: {consent}',
        'Nicht einwilligen (Standard)', 'In de-identifiziertes Aggregat einwilligen',
        'Einwilligung speichern (lokale Probe)', 'Export und Löschung',
        'Export registriert nur ein Verzeichnis (Kategorie / Byte-Schätzung / Hash); Produktionsexport ist nicht verbunden und wird nie als herunterladbar behauptet. Löschung registriert nur ausstehende Identitäts- und Rechtsprüfung und wird nie als gelöscht behauptet.',
        'Exportantrag registrieren', 'DELETE_MY_DATA eingeben',
        'Löschantrag registrieren (nicht ausgeführt)',
        'Export ausstehend {exports} · Löschantrag {delete} · {persistence}',
        'Einwilligung/Anträge 0600 persistiert, Neustart stellt wieder her',
        'Speicherprobe, Neustart verliert (MEMBER_ADMIN_PRIVACY_PATH zum Persistieren setzen)',
        'Zurück zum Cockpit'],
 'fr': ['Souveraineté des données utilisateur',
        'Échantillon local · non déployé · production non connectée · sellable=0 · charging=false · chiffres réels 0/118',
        'Mes données',
        'La souveraineté des données appartient à l\'utilisateur, stockage isolé ; les admins ne voient jamais les données brutes d\'autrui. Seuls les agrégats désidentifiés consentis sont utilisés ; les données complètes non désensibilisées jamais. Le consentement agrégat est désactivé par défaut et révocable à tout moment, actuel : {consent}',
        'Ne pas consentir (défaut)', 'Consentir à l\'agrégat désidentifié',
        'Enregistrer le consentement (échantillon local)', 'Export et suppression',
        'L\'export ne fait qu\'enregistrer un inventaire (catégorie / estimation d\'octets / hachage) ; l\'export de production n\'est pas connecté et n\'est jamais présenté comme téléchargeable. La suppression ne fait qu\'enregistrer en attente d\'identité et de revue juridique et n\'est jamais présentée comme supprimée.',
        'Enregistrer la demande d\'export', 'Saisir DELETE_MY_DATA',
        'Enregistrer la demande de suppression (non exécutée)',
        'Export en attente {exports} · demande de suppression {delete} · {persistence}',
        'consentement/demandes persistés 0600, restaurés au redémarrage',
        'échantillon mémoire, perdu au redémarrage (définir MEMBER_ADMIN_PRIVACY_PATH pour persister)',
        'Retour au cockpit'],
 'es': ['Soberanía de datos del usuario',
        'Muestra local · no desplegado · producción no conectada · sellable=0 · charging=false · cifras reales 0/118',
        'Mis datos',
        'La soberanía de datos pertenece al usuario, almacenamiento aislado; los administradores nunca ven datos brutos de otros. Solo se usan agregados desidentificados consentidos; los datos completos sin desensibilizar nunca. El consentimiento de agregado está desactivado por defecto y es revocable en cualquier momento, actual: {consent}',
        'No consentir (predeterminado)', 'Consentir agregado desidentificado',
        'Guardar consentimiento (muestra local)', 'Exportación y eliminación',
        'La exportación solo registra un inventario (categoría / estimación de bytes / hash); la exportación de producción no está conectada y nunca se afirma descargable. La eliminación solo registra pendiente de identidad y revisión legal y nunca se afirma eliminada.',
        'Registrar solicitud de exportación', 'Escribir DELETE_MY_DATA',
        'Registrar solicitud de eliminación (no ejecutada)',
        'Exportación pendiente {exports} · solicitud de eliminación {delete} · {persistence}',
        'consentimiento/solicitudes persistidos 0600, restaurados al reiniciar',
        'muestra en memoria, se pierde al reiniciar (definir MEMBER_ADMIN_PRIVACY_PATH para persistir)',
        'Volver a la cabina'],
 'pt': ['Soberania de dados do utilizador',
        'Amostra local · não implantado · produção não ligada · sellable=0 · charging=false · números reais 0/118',
        'Os meus dados',
        'A soberania de dados pertence ao utilizador, armazenamento isolado; administradores nunca veem dados brutos de outros. Só são usados agregados desidentificados consentidos; dados completos sem dessensibilização nunca. O consentimento de agregado está desligado por defeito e é revogável a qualquer momento, atual: {consent}',
        'Não consentir (predefinição)', 'Consentir agregado desidentificado',
        'Guardar consentimento (amostra local)', 'Exportação e eliminação',
        'A exportação só regista um inventário (categoria / estimativa de bytes / hash); a exportação de produção não está ligada e nunca é afirmada como transferível. A eliminação só regista pendente de identidade e revisão jurídica e nunca é afirmada como eliminada.',
        'Registar pedido de exportação', 'Escrever DELETE_MY_DATA',
        'Registar pedido de eliminação (não executado)',
        'Exportação pendente {exports} · pedido de eliminação {delete} · {persistence}',
        'consentimento/pedidos persistidos 0600, restaurados ao reiniciar',
        'amostra em memória, perde-se ao reiniciar (definir MEMBER_ADMIN_PRIVACY_PATH para persistir)',
        'Voltar ao cockpit'],
 'it': ['Sovranità dei dati utente',
        'Campione locale · non distribuito · produzione non collegata · sellable=0 · charging=false · numeri reali 0/118',
        'I miei dati',
        'La sovranità dei dati appartiene all\'utente, archiviazione isolata; gli amministratori non vedono mai i dati grezzi altrui. Si usano solo aggregati de-identificati acconsentiti; i dati completi non desensibilizzati mai. Il consenso aggregato è disattivato per impostazione predefinita e revocabile in qualsiasi momento, attuale: {consent}',
        'Non acconsentire (predefinito)', 'Acconsentire all\'aggregato de-identificato',
        'Salva consenso (campione locale)', 'Esportazione ed eliminazione',
        'L\'esportazione registra solo un inventario (categoria / stima byte / hash); l\'esportazione di produzione non è collegata e non è mai dichiarata scaricabile. L\'eliminazione registra solo in attesa di identità e revisione legale e non è mai dichiarata eliminata.',
        'Registra richiesta di esportazione', 'Digitare DELETE_MY_DATA',
        'Registra richiesta di eliminazione (non eseguita)',
        'Esportazione in attesa {exports} · richiesta di eliminazione {delete} · {persistence}',
        'consenso/richieste persistiti 0600, ripristinati al riavvio',
        'campione in memoria, perso al riavvio (impostare MEMBER_ADMIN_PRIVACY_PATH per persistere)',
        'Torna al cockpit'],
 'nl': ['Datasoevereiniteit van gebruikers',
        'Lokaal voorbeeld · niet uitgerold · productie niet verbonden · sellable=0 · charging=false · echte cijfers 0/118',
        'Mijn gegevens',
        'Datasoevereiniteit behoort aan de gebruiker, geïsoleerd opgeslagen; beheerders zien nooit ruwe gegevens van anderen. Alleen toegestemde gede-identificeerde aggregaten worden gebruikt; niet-gedesensibiliseerde volledige gegevens nooit. Aggregaattoestemming staat standaard uit en is altijd intrekbaar, huidig: {consent}',
        'Geen toestemming (standaard)', 'Toestemmen met gede-identificeerd aggregaat',
        'Toestemming opslaan (lokaal voorbeeld)', 'Export en verwijdering',
        'Export registreert alleen een inventaris (categorie / byteschatting / hash); productie-export is niet verbonden en wordt nooit als downloadbaar beweerd. Verwijdering registreert alleen in afwachting van identiteit en juridische beoordeling en wordt nooit als verwijderd beweerd.',
        'Exportaanvraag registreren', 'Typ DELETE_MY_DATA',
        'Verwijderaanvraag registreren (niet uitgevoerd)',
        'Export in behandeling {exports} · verwijderaanvraag {delete} · {persistence}',
        'toestemming/aanvragen 0600 gepersisteerd, hersteld bij herstart',
        'geheugenvoorbeeld, verloren bij herstart (stel MEMBER_ADMIN_PRIVACY_PATH in om te persisteren)',
        'Terug naar cockpit'],
 'sv': ['Användardatasuveränitet',
        'Lokalt prov · inte driftsatt · produktion inte ansluten · sellable=0 · charging=false · verkliga siffror 0/118',
        'Mina data',
        'Datasuveräniteten tillhör användaren, isolerat lagrad; administratörer ser aldrig andras rådata. Endast samtyckta avidentifierade aggregat används; icke-avkänslig fulldata aldrig. Aggregatsamtycke är av som standard och kan återkallas när som helst, aktuellt: {consent}',
        'Samtyck inte (standard)', 'Samtyck till avidentifierat aggregat',
        'Spara samtycke (lokalt prov)', 'Export och radering',
        'Export registrerar endast en inventering (kategori / byteuppskattning / hash); produktionsexport är inte ansluten och påstås aldrig nedladdningsbar. Radering registrerar endast i väntan på identitet och juridisk granskning och påstås aldrig raderad.',
        'Registrera exportbegäran', 'Skriv DELETE_MY_DATA',
        'Registrera raderingsbegäran (inte utförd)',
        'Export väntande {exports} · raderingsbegäran {delete} · {persistence}',
        'samtycke/begäranden persisterade 0600, återställda vid omstart',
        'minnesprov, förloras vid omstart (sätt MEMBER_ADMIN_PRIVACY_PATH för att persistera)',
        'Tillbaka till cockpit'],
 'pl': ['Suwerenność danych użytkownika',
        'Próbka lokalna · niewdrożone · produkcja niepodłączona · sellable=0 · charging=false · prawdziwe liczby 0/118',
        'Moje dane',
        'Suwerenność danych należy do użytkownika, przechowywanie izolowane; administratorzy nigdy nie widzą surowych danych innych. Używane są tylko wyrażone zgodą zdeidentyfikowane agregaty; pełne dane bez desensytyzacji nigdy. Zgoda na agregat jest domyślnie wyłączona i odwoływalna w każdej chwili, bieżąca: {consent}',
        'Nie wyrażam zgody (domyślnie)', 'Zgoda na zdeidentyfikowany agregat',
        'Zapisz zgodę (próbka lokalna)', 'Eksport i usuwanie',
        'Eksport rejestruje tylko inwentarz (kategoria / szacunek bajtów / hash); eksport produkcyjny nie jest podłączony i nigdy nie jest twierdzony jako możliwy do pobrania. Usuwanie rejestruje tylko oczekiwanie na tożsamość i przegląd prawny i nigdy nie jest twierdzone jako usunięte.',
        'Zarejestruj wniosek o eksport', 'Wpisz DELETE_MY_DATA',
        'Zarejestruj wniosek o usunięcie (niewykonane)',
        'Eksport oczekujący {exports} · wniosek o usunięcie {delete} · {persistence}',
        'zgoda/wnioski utrwalone 0600, przywracane po restarcie',
        'próbka w pamięci, tracona po restarcie (ustaw MEMBER_ADMIN_PRIVACY_PATH, aby utrwalić)',
        'Powrót do kokpitu'],
}


def privacy_catalogue():
    return {code: dict(zip(PRIVACY_KEYS, PRIVACY_CATALOGUE[code]))
            for code in LANGUAGE_CODES}


def privacy_catalogue_closure():
    return (set(PRIVACY_CATALOGUE) == set(LANGUAGE_CODES)
            and len(PRIVACY_KEYS) == len(set(PRIVACY_KEYS))
            and all(len(PRIVACY_CATALOGUE[c]) == len(PRIVACY_KEYS)
                    and all(isinstance(v, str) and v.strip()
                            for v in PRIVACY_CATALOGUE[c])
                    and "sellable=0" in PRIVACY_CATALOGUE[c][1]
                    and "charging=false" in PRIVACY_CATALOGUE[c][1]
                    and "{consent}" in PRIVACY_CATALOGUE[c][3]
                    and "{exports}" in PRIVACY_CATALOGUE[c][12]
                    for c in LANGUAGE_CODES))


def privacy_copy(language="zh"):
    """Resolve privacy body copy; unknown named-fallbacks."""
    code = (language or "").strip()
    fallback = code not in LANGUAGE_CODES
    if fallback:
        code = DEFAULT_LANGUAGE
    return code, dict(zip(PRIVACY_KEYS,
                          PRIVACY_CATALOGUE[code])), fallback

# Safety & compliance page body copy: tenth page body in the
# 12-language closed set. One email one account, no farming, no
# WeChat, ladder with appeal/human review, data sovereignty and
# third-party AI limits; enforcement/ban/appeal-decision/deploy
# stay closed in every language. Ladder/case data labels are
# original codes, named untranslated on the page.
SAFETY_KEYS = ['title', 'banner', 'body', 'ladder_title',
               'ladder_col_tier', 'ladder_col_id', 'ladder_col_state',
               'cases_title', 'cases_col_case', 'cases_col_category',
               'cases_col_kind', 'cases_col_state', 'cases_empty',
               'form_case', 'form_category', 'form_kind', 'submit_btn',
               'blocker_line', 'data_labels_note', 'back_cockpit',
               'audit_link']
SAFETY_CATALOGUE = {
 'en': ['Safety & compliance (internal · not deployed · no account enforcement)',
        'Local sample demo · not deployed · sellable=0 · charging=false · true numbers 0/118',
        'One email, one account; alias variants are normalised, only to stop one email registering many accounts. No account-farming feature is offered to users and WeChat is not integrated. Violation ladder: warning, feature restriction, account suspension, ban; every rung keeps appeal and human review, never an automatic ban without appeal. User data sovereignty belongs to the user; admins never view other people\'s raw data, only consented de-identified aggregates are used and non-desensitised full data is never used. Third-party AI is labelled, restricted, auditable and removable, with no bus access and no credentials.',
        'Violation ladder (designed, not enforced)', 'Rung', 'id', 'State',
        'Case register (pending review · not enforced · {persistence})',
        'Case', 'Category', 'Kind', 'State',
        'No safety cases registered yet (local sample)',
        'Case', 'Category', 'Kind', 'Register case (pending review)',
        'Blockers: {blockers}. Enforcement, bans, appeal decisions and deployment are all closed; this local face never claims safety is live.',
        'Ladder and case data labels (rung names, ids, states, categories, kinds) are shown as original codes, not translated.',
        'Back to cockpit', 'Audit'],
 'zh': ['安全合规（内部 · 未部署 · 不处置账号）',
        '本地样本演示 · 未部署 · sellable=0 · charging=false · 真数0/118',
        '一邮箱一账号，别名变体归一，只防一个邮箱注册多个账号，不搞养号功能给用户，不接微信。违规梯队：警告、限制功能、暂停账号、封禁，每档留申诉与人工复核，不搞无申诉自动封禁。用户数据主权归用户，管理员不看他人原始数据，只用经同意的去标识聚合，非脱敏全量不用。第三方AI标明身份、受限、可审计、可移除，不给总线与凭据。',
        '违规梯队（设计未执行）', '档', 'id', '状态',
        '案件登记（待复核 · 未处置 · {persistence}）',
        '案件', '类目', '种类', '状态', '暂无安全案件登记（本地样本）',
        '案件', '类目', '种类', '登记案件（待复核）',
        '卡点：{blockers}。处置、封禁、申诉裁决、部署全部关死，本地面不冒充安全已上线。',
        '梯队与案件数据标签（档名/id/状态/类目/种类）按原始代码显示，未译。',
        '回驾驶舱', '审计'],
 'ja': ['安全・コンプライアンス（内部 · 未デプロイ · アカウント処分なし）',
        'ローカルサンプル · 未デプロイ · sellable=0 · charging=false · 実数0/118',
        '1メール1アカウント。エイリアス変種は正規化し、1つのメールで複数アカウントを登録することだけを防ぎます。ユーザー向けのアカウント育成機能はなく、WeChat は連携しません。違反ラダー：警告、機能制限、アカウント停止、禁止。各段階で申立てと人的審査を残し、申立てなしの自動禁止はしません。ユーザーデータ主権はユーザーに帰属し、管理者は他人の生データを見ず、同意済みの非識別集計のみ使用し、非匿名化の全量は使用しません。第三者AIは表示され、制限され、監査可能で除去可能、バスアクセスも認証情報もありません。',
        '違反ラダー（設計のみ、未執行）', '段階', 'id', '状態',
        '案件登録（審査待ち · 未処分 · {persistence}）',
        '案件', 'カテゴリ', '種類', '状態',
        '安全案件の登録はまだありません（ローカルサンプル）',
        '案件', 'カテゴリ', '種類', '案件を登録（審査待ち）',
        'ブロッカー：{blockers}。処分、禁止、申立て裁決、デプロイはすべて閉鎖され、このローカル面は安全が稼働中とは主張しません。',
        'ラダーと案件のデータラベル（段階名/id/状態/カテゴリ/種類）は元のコードのまま表示され、翻訳されていません。',
        'コックピットへ戻る', '監査'],
 'ko': ['안전 및 규정 준수 (내부 · 미배포 · 계정 조치 없음)',
        '로컬 샘플 · 미배포 · sellable=0 · charging=false · 실제 수치 0/118',
        '이메일 하나에 계정 하나. 별칭 변형은 정규화하며 하나의 이메일로 여러 계정을 등록하는 것만 막습니다. 사용자에게 계정 육성 기능을 제공하지 않고 WeChat은 연동하지 않습니다. 위반 단계: 경고, 기능 제한, 계정 정지, 차단. 각 단계마다 이의신청과 사람 검토를 남기며 이의신청 없는 자동 차단은 하지 않습니다. 사용자 데이터 주권은 사용자에게 있으며 관리자는 다른 사람의 원본 데이터를 보지 않고 동의한 비식별 집계만 사용하며 비익명 전체 데이터는 사용하지 않습니다. 제3자 AI는 표시되고 제한되며 감사 가능하고 제거 가능하며 버스 접근도 자격 증명도 없습니다.',
        '위반 단계 (설계됨, 미집행)', '단계', 'id', '상태',
        '사건 등록 (검토 대기 · 미조치 · {persistence})',
        '사건', '범주', '종류', '상태',
        '아직 등록된 안전 사건이 없습니다 (로컬 샘플)',
        '사건', '범주', '종류', '사건 등록 (검토 대기)',
        '차단 요소: {blockers}. 조치, 차단, 이의신청 결정, 배포는 모두 닫혀 있으며 이 로컬 화면은 안전이 가동 중이라고 주장하지 않습니다.',
        '단계와 사건 데이터 라벨(단계명/id/상태/범주/종류)은 원본 코드로 표시되며 번역되지 않았습니다.',
        '콕핏으로 돌아가기', '감사'],
 'de': ['Sicherheit & Compliance (intern · nicht bereitgestellt · keine Kontomaßnahmen)',
        'Lokale Probe · nicht bereitgestellt · sellable=0 · charging=false · echte Zahlen 0/118',
        'Eine E-Mail, ein Konto; Alias-Varianten werden normalisiert, nur um zu verhindern, dass eine E-Mail viele Konten registriert. Keine Konto-Farming-Funktion für Nutzer und WeChat wird nicht integriert. Verstoßleiter: Warnung, Funktionseinschränkung, Kontosperrung, Bann; jede Stufe behält Einspruch und menschliche Prüfung, nie ein automatischer Bann ohne Einspruch. Die Datensouveränität gehört dem Nutzer; Admins sehen nie Rohdaten anderer, nur eingewilligte de-identifizierte Aggregate werden genutzt und nicht anonymisierte Gesamtdaten nie. Dritt-KI ist gekennzeichnet, eingeschränkt, auditierbar und entfernbar, ohne Bus-Zugang und ohne Zugangsdaten.',
        'Verstoßleiter (entworfen, nicht durchgesetzt)', 'Stufe', 'id', 'Status',
        'Fallregister (Prüfung ausstehend · nicht durchgesetzt · {persistence})',
        'Fall', 'Kategorie', 'Art', 'Status',
        'Noch keine Sicherheitsfälle registriert (lokale Probe)',
        'Fall', 'Kategorie', 'Art', 'Fall registrieren (Prüfung ausstehend)',
        'Blocker: {blockers}. Durchsetzung, Banns, Einspruchsentscheidungen und Bereitstellung sind alle geschlossen; diese lokale Fläche behauptet nie, Sicherheit sei live.',
        'Datenlabels von Leiter und Fällen (Stufennamen, ids, Status, Kategorien, Arten) werden als Originalcodes gezeigt, nicht übersetzt.',
        'Zurück zum Cockpit', 'Audit'],
 'fr': ['Sécurité et conformité (interne · non déployé · aucune sanction de compte)',
        'Échantillon local · non déployé · sellable=0 · charging=false · chiffres réels 0/118',
        'Un e-mail, un compte ; les variantes d\'alias sont normalisées, uniquement pour empêcher un e-mail d\'enregistrer de nombreux comptes. Aucune fonction d\'élevage de comptes n\'est offerte aux utilisateurs et WeChat n\'est pas intégré. Échelle des violations : avertissement, restriction de fonctions, suspension de compte, bannissement ; chaque échelon conserve appel et revue humaine, jamais de bannissement automatique sans appel. La souveraineté des données appartient à l\'utilisateur ; les admins ne voient jamais les données brutes d\'autrui, seuls les agrégats désidentifiés consentis sont utilisés et les données complètes non désensibilisées jamais. L\'IA tierce est étiquetée, restreinte, auditable et retirable, sans accès au bus ni identifiants.',
        'Échelle des violations (conçue, non appliquée)', 'Échelon', 'id', 'État',
        'Registre des cas (en attente de revue · non appliqué · {persistence})',
        'Cas', 'Catégorie', 'Type', 'État',
        'Aucun cas de sécurité enregistré pour le moment (échantillon local)',
        'Cas', 'Catégorie', 'Type', 'Enregistrer le cas (en attente de revue)',
        'Bloqueurs : {blockers}. Application, bannissements, décisions d\'appel et déploiement sont tous fermés ; cette face locale ne prétend jamais que la sécurité est en ligne.',
        'Les étiquettes de données de l\'échelle et des cas (noms d\'échelon, ids, états, catégories, types) sont affichées en codes d\'origine, non traduites.',
        'Retour au cockpit', 'Audit'],
 'es': ['Seguridad y cumplimiento (interno · no desplegado · sin medidas sobre cuentas)',
        'Muestra local · no desplegado · sellable=0 · charging=false · cifras reales 0/118',
        'Un correo, una cuenta; las variantes de alias se normalizan, solo para impedir que un correo registre muchas cuentas. No se ofrece ninguna función de cultivo de cuentas a los usuarios y WeChat no se integra. Escalera de infracciones: advertencia, restricción de funciones, suspensión de cuenta, expulsión; cada peldaño conserva apelación y revisión humana, nunca una expulsión automática sin apelación. La soberanía de datos pertenece al usuario; los administradores nunca ven datos brutos de otros, solo se usan agregados desidentificados consentidos y los datos completos sin desensibilizar nunca. La IA de terceros está etiquetada, restringida, es auditable y retirable, sin acceso al bus ni credenciales.',
        'Escalera de infracciones (diseñada, no aplicada)', 'Peldaño', 'id', 'Estado',
        'Registro de casos (pendiente de revisión · no aplicado · {persistence})',
        'Caso', 'Categoría', 'Tipo', 'Estado',
        'Aún no hay casos de seguridad registrados (muestra local)',
        'Caso', 'Categoría', 'Tipo', 'Registrar caso (pendiente de revisión)',
        'Bloqueos: {blockers}. Aplicación, expulsiones, decisiones de apelación y despliegue están todos cerrados; esta cara local nunca afirma que la seguridad esté en línea.',
        'Las etiquetas de datos de la escalera y los casos (nombres de peldaño, ids, estados, categorías, tipos) se muestran como códigos originales, sin traducir.',
        'Volver a la cabina', 'Auditoría'],
 'pt': ['Segurança e conformidade (interno · não implantado · sem medidas sobre contas)',
        'Amostra local · não implantado · sellable=0 · charging=false · números reais 0/118',
        'Um e-mail, uma conta; variantes de alias são normalizadas, apenas para impedir que um e-mail registe muitas contas. Nenhuma função de cultivo de contas é oferecida aos utilizadores e o WeChat não é integrado. Escada de violações: aviso, restrição de funções, suspensão de conta, banimento; cada degrau mantém recurso e revisão humana, nunca um banimento automático sem recurso. A soberania de dados pertence ao utilizador; administradores nunca veem dados brutos de outros, só são usados agregados desidentificados consentidos e dados completos sem dessensibilização nunca. A IA de terceiros é rotulada, restrita, auditável e removível, sem acesso ao barramento nem credenciais.',
        'Escada de violações (desenhada, não aplicada)', 'Degrau', 'id', 'Estado',
        'Registo de casos (pendente de revisão · não aplicado · {persistence})',
        'Caso', 'Categoria', 'Tipo', 'Estado',
        'Ainda não há casos de segurança registados (amostra local)',
        'Caso', 'Categoria', 'Tipo', 'Registar caso (pendente de revisão)',
        'Bloqueios: {blockers}. Aplicação, banimentos, decisões de recurso e implantação estão todos fechados; esta face local nunca afirma que a segurança está em linha.',
        'Os rótulos de dados da escada e dos casos (nomes de degrau, ids, estados, categorias, tipos) são mostrados como códigos originais, não traduzidos.',
        'Voltar ao cockpit', 'Auditoria'],
 'it': ['Sicurezza e conformità (interno · non distribuito · nessuna misura sugli account)',
        'Campione locale · non distribuito · sellable=0 · charging=false · numeri reali 0/118',
        'Una e-mail, un account; le varianti alias sono normalizzate, solo per impedire a una e-mail di registrare molti account. Nessuna funzione di coltivazione account è offerta agli utenti e WeChat non è integrato. Scala delle violazioni: avviso, restrizione delle funzioni, sospensione account, ban; ogni gradino conserva ricorso e revisione umana, mai un ban automatico senza ricorso. La sovranità dei dati appartiene all\'utente; gli amministratori non vedono mai i dati grezzi altrui, si usano solo aggregati de-identificati acconsentiti e i dati completi non desensibilizzati mai. L\'IA di terzi è etichettata, limitata, verificabile e rimovibile, senza accesso al bus né credenziali.',
        'Scala delle violazioni (progettata, non applicata)', 'Gradino', 'id', 'Stato',
        'Registro casi (in attesa di revisione · non applicato · {persistence})',
        'Caso', 'Categoria', 'Tipo', 'Stato',
        'Nessun caso di sicurezza ancora registrato (campione locale)',
        'Caso', 'Categoria', 'Tipo', 'Registra caso (in attesa di revisione)',
        'Blocchi: {blockers}. Applicazione, ban, decisioni di ricorso e distribuzione sono tutti chiusi; questa faccia locale non dichiara mai che la sicurezza sia attiva.',
        'Le etichette dati di scala e casi (nomi gradino, id, stati, categorie, tipi) sono mostrate come codici originali, non tradotte.',
        'Torna al cockpit', 'Audit'],
 'nl': ['Veiligheid & naleving (intern · niet uitgerold · geen accountmaatregelen)',
        'Lokaal voorbeeld · niet uitgerold · sellable=0 · charging=false · echte cijfers 0/118',
        'Eén e-mail, één account; aliasvarianten worden genormaliseerd, alleen om te voorkomen dat één e-mail veel accounts registreert. Geen accountkweekfunctie voor gebruikers en WeChat wordt niet geïntegreerd. Overtredingsladder: waarschuwing, functiebeperking, accountschorsing, ban; elke trede behoudt beroep en menselijke beoordeling, nooit een automatische ban zonder beroep. Datasoevereiniteit behoort aan de gebruiker; beheerders zien nooit ruwe gegevens van anderen, alleen toegestemde gede-identificeerde aggregaten worden gebruikt en niet-gedesensibiliseerde volledige gegevens nooit. AI van derden is gelabeld, beperkt, auditeerbaar en verwijderbaar, zonder bustoegang en zonder inloggegevens.',
        'Overtredingsladder (ontworpen, niet gehandhaafd)', 'Trede', 'id', 'Status',
        'Casusregister (in afwachting van beoordeling · niet gehandhaafd · {persistence})',
        'Casus', 'Categorie', 'Soort', 'Status',
        'Nog geen veiligheidscasussen geregistreerd (lokaal voorbeeld)',
        'Casus', 'Categorie', 'Soort', 'Casus registreren (in afwachting van beoordeling)',
        'Blokkades: {blockers}. Handhaving, bans, beroepsbeslissingen en uitrol zijn allemaal gesloten; deze lokale kant beweert nooit dat veiligheid live is.',
        'Datalabels van ladder en casussen (tredennamen, ids, statussen, categorieën, soorten) worden als originele codes getoond, niet vertaald.',
        'Terug naar cockpit', 'Audit'],
 'sv': ['Säkerhet & efterlevnad (internt · inte driftsatt · inga kontoåtgärder)',
        'Lokalt prov · inte driftsatt · sellable=0 · charging=false · verkliga siffror 0/118',
        'En e-post, ett konto; aliasvarianter normaliseras, bara för att hindra en e-post från att registrera många konton. Ingen kontoodlingsfunktion erbjuds användare och WeChat integreras inte. Överträdelsestege: varning, funktionsbegränsning, kontostängning, bannlysning; varje steg behåller överklagande och mänsklig granskning, aldrig automatisk bannlysning utan överklagande. Datasuveräniteten tillhör användaren; administratörer ser aldrig andras rådata, endast samtyckta avidentifierade aggregat används och icke-avkänslig fulldata aldrig. Tredjeparts-AI är märkt, begränsad, granskningsbar och borttagbar, utan bussåtkomst och utan inloggningsuppgifter.',
        'Överträdelsestege (utformad, inte verkställd)', 'Steg', 'id', 'Status',
        'Ärenderegister (väntar på granskning · inte verkställt · {persistence})',
        'Ärende', 'Kategori', 'Typ', 'Status',
        'Inga säkerhetsärenden registrerade ännu (lokalt prov)',
        'Ärende', 'Kategori', 'Typ', 'Registrera ärende (väntar på granskning)',
        'Blockerare: {blockers}. Verkställighet, bannlysningar, överklagandebeslut och driftsättning är alla stängda; denna lokala yta påstår aldrig att säkerheten är live.',
        'Datalablar för stege och ärenden (stegnamn, id, statusar, kategorier, typer) visas som originalkoder, inte översatta.',
        'Tillbaka till cockpit', 'Granskning'],
 'pl': ['Bezpieczeństwo i zgodność (wewnętrzne · niewdrożone · bez działań na kontach)',
        'Próbka lokalna · niewdrożone · sellable=0 · charging=false · prawdziwe liczby 0/118',
        'Jeden e-mail, jedno konto; warianty aliasów są normalizowane tylko po to, by jeden e-mail nie rejestrował wielu kont. Żadna funkcja hodowli kont nie jest oferowana użytkownikom, a WeChat nie jest integrowany. Drabina naruszeń: ostrzeżenie, ograniczenie funkcji, zawieszenie konta, ban; każdy szczebel zachowuje odwołanie i przegląd ludzki, nigdy automatyczny ban bez odwołania. Suwerenność danych należy do użytkownika; administratorzy nigdy nie widzą surowych danych innych, używane są tylko wyrażone zgodą zdeidentyfikowane agregaty, a pełne dane bez desensytyzacji nigdy. AI stron trzecich jest oznaczona, ograniczona, audytowalna i usuwalna, bez dostępu do magistrali i bez poświadczeń.',
        'Drabina naruszeń (zaprojektowana, niewykonywana)', 'Szczebel', 'id', 'Stan',
        'Rejestr spraw (oczekuje na przegląd · niewykonane · {persistence})',
        'Sprawa', 'Kategoria', 'Rodzaj', 'Stan',
        'Brak zarejestrowanych spraw bezpieczeństwa (próbka lokalna)',
        'Sprawa', 'Kategoria', 'Rodzaj', 'Zarejestruj sprawę (oczekuje na przegląd)',
        'Blokady: {blockers}. Egzekwowanie, bany, decyzje odwoławcze i wdrożenie są wszystkie zamknięte; ta lokalna strona nigdy nie twierdzi, że bezpieczeństwo działa.',
        'Etykiety danych drabiny i spraw (nazwy szczebli, id, stany, kategorie, rodzaje) są pokazywane jako oryginalne kody, nieprzetłumaczone.',
        'Powrót do kokpitu', 'Audyt'],
}


def safety_catalogue():
    return {code: dict(zip(SAFETY_KEYS, SAFETY_CATALOGUE[code]))
            for code in LANGUAGE_CODES}


def safety_catalogue_closure():
    return (set(SAFETY_CATALOGUE) == set(LANGUAGE_CODES)
            and len(SAFETY_KEYS) == len(set(SAFETY_KEYS))
            and all(len(SAFETY_CATALOGUE[c]) == len(SAFETY_KEYS)
                    and all(isinstance(v, str) and v.strip()
                            for v in SAFETY_CATALOGUE[c])
                    and "sellable=0" in SAFETY_CATALOGUE[c][1]
                    and "charging=false" in SAFETY_CATALOGUE[c][1]
                    and "{persistence}" in SAFETY_CATALOGUE[c][7]
                    and "{blockers}" in SAFETY_CATALOGUE[c][17]
                    for c in LANGUAGE_CODES))


def safety_copy(language="zh"):
    """Resolve safety body copy; unknown named-fallbacks."""
    code = (language or "").strip()
    fallback = code not in LANGUAGE_CODES
    if fallback:
        code = DEFAULT_LANGUAGE
    return code, dict(zip(SAFETY_KEYS,
                          SAFETY_CATALOGUE[code])), fallback


# Internal-groups page body copy (skeleton gap 4, eleventh face):
# two internal groups (daily collaboration / development), helmsman
# sees and sends, both brothers present, ERP visualisation internal
# only, matrix social stays OFF_RESERVED separate from internal
# groups, realtime not wired. Group/member/message data labels stay
# original, named untranslated on the page.
GROUPS_KEYS = ['title', 'banner', 'mode_label', 'mode_note',
               'matrix_line', 'members_label', 'helmsman_line',
               'placeholder', 'submit_btn', 'rejected',
               'data_labels_note', 'back_cockpit', 'audit_link',
               'mode_meeting', 'mode_development']
GROUPS_CATALOGUE = {
 'en': ['Two internal groups · daily collaboration / development',
        'Local sample shell · not deployed · not realtime · messages {persistence} · sellable=0 · charging=false · true numbers 0/118',
        'Mode', 'meeting / development switchable; each AI memory stays separate; roles and scope are user-assigned; team prompt = soul declaration, no rigid prompt.',
        'Matrix social stays OFF_RESERVED grey, separate from the internal groups; blockers: {blockers}',
        'Members', 'helmsman can see and send · both brothers present · ERP visualisation internal only',
        'Post to the local sample (not realtime)', 'Send to local sample',
        'Rejected with named reason',
        'Group names, purposes, members and message text are data labels shown in the original, untranslated.',
        'Back to cockpit', 'Audit', 'meeting', 'development'],
 'zh': ['两内部群 · 日常协同 / 开发',
        '本地样本壳 · 未部署 · 非实时 · 消息{persistence} · sellable=0 · charging=false · 真数0/118',
        '模式', '会议/开发可切换；各AI记忆分开；角色与范围由用户指派；团队提示=灵魂宣言，无刚性提示词。',
        '矩阵社交仍 OFF_RESERVED 灰显，与内部群分开；卡点：{blockers}',
        '成员', '掌舵人可见可发 · 两兄弟同在 · ERP可视化仅内部',
        '本地样本发消息（非实时）', '发送到本地样本', '具名拒绝',
        '群名、用途、成员与消息原文是数据标签，原文显示未译。',
        '回驾驶舱', '审计', '会议', '开发'],
 'ja': ['内部グループ2つ · 日常連携 / 開発',
        'ローカルサンプル · 未デプロイ · 非リアルタイム · メッセージ{persistence} · sellable=0 · charging=false · 実数0/118',
        'モード', '会議/開発を切替可能；各AIの記憶は分離；役割と範囲はユーザーが指定；チームプロンプト＝魂の宣言、硬直したプロンプトなし。',
        'マトリクスソーシャルは OFF_RESERVED のまま無効で、内部グループとは別；ブロッカー：{blockers}',
        'メンバー', '舵取りは閲覧・送信可能 · 両兄弟が同席 · ERP可視化は内部のみ',
        'ローカルサンプルへ投稿（非リアルタイム）', 'ローカルサンプルへ送信',
        '理由付き拒否',
        'グループ名・用途・メンバー・メッセージ本文はデータラベルで、原文のまま未翻訳です。',
        'コックピットへ戻る', '監査', '会議', '開発'],
 'ko': ['내부 그룹 2개 · 일상 협업 / 개발',
        '로컬 샘플 · 미배포 · 비실시간 · 메시지 {persistence} · sellable=0 · charging=false · 실제 수치 0/118',
        '모드', '회의/개발 전환 가능; 각 AI 메모리는 분리; 역할과 범위는 사용자가 지정; 팀 프롬프트=영혼 선언, 경직된 프롬프트 없음.',
        '매트릭스 소셜은 OFF_RESERVED 회색으로 내부 그룹과 분리; 차단 요소: {blockers}',
        '멤버', '조타수는 보고 보낼 수 있음 · 두 형제 모두 참석 · ERP 시각화는 내부 전용',
        '로컬 샘플에 게시(비실시간)', '로컬 샘플로 보내기', '사유 명시 거부',
        '그룹 이름, 용도, 멤버, 메시지 원문은 데이터 라벨로 원문 그대로 번역되지 않았습니다.',
        '콕핏으로 돌아가기', '감사', '회의', '개발'],
 'de': ['Zwei interne Gruppen · tägliche Zusammenarbeit / Entwicklung',
        'Lokale Beispielhülle · nicht bereitgestellt · nicht in Echtzeit · Nachrichten {persistence} · sellable=0 · charging=false · wahre Zahlen 0/118',
        'Modus', 'Besprechung / Entwicklung umschaltbar; jedes KI-Gedächtnis bleibt getrennt; Rollen und Umfang weist der Nutzer zu; Team-Prompt = Seelenerklärung, kein starrer Prompt.',
        'Matrix Social bleibt OFF_RESERVED grau, getrennt von den internen Gruppen; Blocker: {blockers}',
        'Mitglieder', 'Steuermann kann sehen und senden · beide Brüder anwesend · ERP-Visualisierung nur intern',
        'An das lokale Beispiel posten (nicht in Echtzeit)', 'An lokales Beispiel senden',
        'Mit benanntem Grund abgelehnt',
        'Gruppennamen, Zwecke, Mitglieder und Nachrichtentext sind Datenlabels im Original, unübersetzt.',
        'Zurück zum Cockpit', 'Audit', 'Besprechung', 'Entwicklung'],
 'fr': ['Deux groupes internes · collaboration quotidienne / développement',
        'Coquille locale d’exemple · non déployée · non temps réel · messages {persistence} · sellable=0 · charging=false · chiffres réels 0/118',
        'Mode', 'réunion / développement commutable ; chaque mémoire d’IA reste séparée ; rôles et périmètre assignés par l’utilisateur ; invite d’équipe = déclaration d’âme, aucune invite rigide.',
        'Le social matriciel reste OFF_RESERVED grisé, séparé des groupes internes ; bloqueurs : {blockers}',
        'Membres', 'le timonier peut voir et envoyer · les deux frères présents · visualisation ERP interne uniquement',
        'Publier dans l’exemple local (non temps réel)', 'Envoyer à l’exemple local',
        'Rejeté avec motif nommé',
        'Noms de groupes, objets, membres et texte des messages sont des étiquettes de données affichées dans l’original, non traduites.',
        'Retour au cockpit', 'Audit', 'réunion', 'développement'],
 'es': ['Dos grupos internos · colaboración diaria / desarrollo',
        'Carcasa local de ejemplo · no desplegada · no en tiempo real · mensajes {persistence} · sellable=0 · charging=false · cifras reales 0/118',
        'Modo', 'reunión / desarrollo conmutable; cada memoria de IA permanece separada; roles y alcance asignados por el usuario; indicación del equipo = declaración del alma, sin indicación rígida.',
        'Lo social matricial sigue OFF_RESERVED en gris, separado de los grupos internos; bloqueos: {blockers}',
        'Miembros', 'el timonel puede ver y enviar · ambos hermanos presentes · visualización ERP solo interna',
        'Publicar en el ejemplo local (no en tiempo real)', 'Enviar al ejemplo local',
        'Rechazado con motivo nombrado',
        'Nombres de grupos, fines, miembros y texto de mensajes son etiquetas de datos en el original, sin traducir.',
        'Volver a la cabina', 'Auditoría', 'reunión', 'desarrollo'],
 'pt': ['Dois grupos internos · colaboração diária / desenvolvimento',
        'Casca local de exemplo · não implantada · não em tempo real · mensagens {persistence} · sellable=0 · charging=false · números reais 0/118',
        'Modo', 'reunião / desenvolvimento comutável; cada memória de IA permanece separada; papéis e âmbito atribuídos pelo utilizador; prompt da equipa = declaração da alma, sem prompt rígido.',
        'O social matricial continua OFF_RESERVED cinzento, separado dos grupos internos; bloqueios: {blockers}',
        'Membros', 'o timoneiro pode ver e enviar · ambos os irmãos presentes · visualização ERP apenas interna',
        'Publicar no exemplo local (não em tempo real)', 'Enviar para o exemplo local',
        'Rejeitado com motivo nomeado',
        'Nomes dos grupos, fins, membros e texto das mensagens são rótulos de dados no original, não traduzidos.',
        'Voltar ao cockpit', 'Auditoria', 'reunião', 'desenvolvimento'],
 'it': ['Due gruppi interni · collaborazione quotidiana / sviluppo',
        'Guscio locale di esempio · non distribuito · non in tempo reale · messaggi {persistence} · sellable=0 · charging=false · numeri reali 0/118',
        'Modalità', 'riunione / sviluppo commutabile; ogni memoria IA resta separata; ruoli e ambito assegnati dall’utente; prompt del team = dichiarazione dell’anima, nessun prompt rigido.',
        'Il sociale matriciale resta OFF_RESERVED grigio, separato dai gruppi interni; blocchi: {blockers}',
        'Membri', 'il timoniere può vedere e inviare · entrambi i fratelli presenti · visualizzazione ERP solo interna',
        'Pubblica nell’esempio locale (non in tempo reale)', 'Invia all’esempio locale',
        'Rifiutato con motivo nominato',
        'Nomi dei gruppi, scopi, membri e testo dei messaggi sono etichette dati nell’originale, non tradotte.',
        'Torna al cockpit', 'Audit', 'riunione', 'sviluppo'],
 'nl': ['Twee interne groepen · dagelijkse samenwerking / ontwikkeling',
        'Lokale voorbeeldschil · niet uitgerold · niet realtime · berichten {persistence} · sellable=0 · charging=false · echte cijfers 0/118',
        'Modus', 'vergadering / ontwikkeling omschakelbaar; elk AI-geheugen blijft gescheiden; rollen en bereik door de gebruiker toegewezen; teamprompt = zielverklaring, geen starre prompt.',
        'Matrix social blijft OFF_RESERVED grijs, gescheiden van de interne groepen; blokkades: {blockers}',
        'Leden', 'stuurman kan zien en verzenden · beide broers aanwezig · ERP-visualisatie alleen intern',
        'Plaats in het lokale voorbeeld (niet realtime)', 'Verzend naar lokaal voorbeeld',
        'Afgewezen met benoemde reden',
        'Groepsnamen, doelen, leden en berichttekst zijn datalabels in het origineel, onvertaald.',
        'Terug naar cockpit', 'Audit', 'vergadering', 'ontwikkeling'],
 'sv': ['Två interna grupper · dagligt samarbete / utveckling',
        'Lokalt exempels skal · inte driftsatt · inte i realtid · meddelanden {persistence} · sellable=0 · charging=false · sanna siffror 0/118',
        'Läge', 'möte / utveckling omkopplingsbart; varje AI-minne förblir separat; roller och omfattning tilldelas av användaren; teamprompt = själsförklaring, ingen stel prompt.',
        'Matrissocialt förblir OFF_RESERVED grått, skilt från de interna grupperna; blockeringar: {blockers}',
        'Medlemmar', 'styrmannen kan se och skicka · båda bröderna närvarande · ERP-visualisering endast intern',
        'Posta till det lokala exemplet (inte i realtid)', 'Skicka till lokalt exempel',
        'Avvisad med namngiven anledning',
        'Gruppnamn, syften, medlemmar och meddelandetext är dataetiketter i original, oöversatta.',
        'Tillbaka till cockpit', 'Granskning', 'möte', 'utveckling'],
 'pl': ['Dwie grupy wewnętrzne · codzienna współpraca / rozwój',
        'Lokalna powłoka przykładowa · niewdrożona · nie w czasie rzeczywistym · wiadomości {persistence} · sellable=0 · charging=false · prawdziwe liczby 0/118',
        'Tryb', 'spotkanie / rozwój przełączalne; każda pamięć AI pozostaje oddzielna; role i zakres przypisuje użytkownik; prompt zespołu = deklaracja duszy, bez sztywnego promptu.',
        'Społeczność matrycowa pozostaje OFF_RESERVED szara, oddzielona od grup wewnętrznych; blokady: {blockers}',
        'Członkowie', 'sternik może widzieć i wysyłać · obaj bracia obecni · wizualizacja ERP tylko wewnętrzna',
        'Opublikuj w lokalnym przykładzie (nie w czasie rzeczywistym)', 'Wyślij do lokalnego przykładu',
        'Odrzucono z nazwanego powodu',
        'Nazwy grup, cele, członkowie i treść wiadomości to etykiety danych w oryginale, nieprzetłumaczone.',
        'Powrót do kokpitu', 'Audyt', 'spotkanie', 'rozwój'],
}


def groups_catalogue():
    return {code: dict(zip(GROUPS_KEYS, GROUPS_CATALOGUE[code]))
            for code in LANGUAGE_CODES}


def groups_catalogue_closure():
    return (set(GROUPS_CATALOGUE) == set(LANGUAGE_CODES)
            and len(GROUPS_KEYS) == len(set(GROUPS_KEYS))
            and all(len(GROUPS_CATALOGUE[c]) == len(GROUPS_KEYS)
                    and all(isinstance(v, str) and v.strip()
                            for v in GROUPS_CATALOGUE[c])
                    and "sellable=0" in GROUPS_CATALOGUE[c][1]
                    and "charging=false" in GROUPS_CATALOGUE[c][1]
                    and "{persistence}" in GROUPS_CATALOGUE[c][1]
                    and "{blockers}" in GROUPS_CATALOGUE[c][4]
                    and "OFF_RESERVED" in GROUPS_CATALOGUE[c][4]
                    for c in LANGUAGE_CODES))


def groups_copy(language="zh"):
    """Resolve internal-groups body copy; unknown named-fallbacks."""
    code = (language or "").strip()
    fallback = code not in LANGUAGE_CODES
    if fallback:
        code = DEFAULT_LANGUAGE
    return code, dict(zip(GROUPS_KEYS,
                          GROUPS_CATALOGUE[code])), fallback

# Charts page body copy (skeleton gap 4, twelfth face): two chart
# classes self-select twelve chart types, verdict colour + source +
# freshness always carried, user key user-layer never bus, view-only
# no trading/custody. Dataset/class/chart data labels stay original,
# named untranslated on the page.
CHARTS_KEYS = ['title', 'banner', 'select_line', 'rule_line',
               'preference_label', 'preference_note', 'save_pref',
               'source_label', 'source_name_ph', 'url_ph', 'key_ph',
               'register_btn', 'register_note', 'data_labels_note',
               'back_cockpit', 'rejected']
CHARTS_CATALOGUE = {
 'en': ['Two chart classes · twelve self-select charts',
        'Local sample · not deployed · admin superset same path · sellable=0 · charging=false · view-only, no trading or custody',
        'Mother-base and user-added charts self-select equally; switch among twelve charts:',
        'Verdict colour plus source and freshness always carried; user key stays in the user layer, never the bus; sample/not-connected named, never passed off as realtime.',
        'Preference (server memory)', 'preference {pref} (server memory, local sample)', 'Save preference',
        'User-added data source', 'Source name', 'https:// interface address', 'User key (user layer, never bus)',
        'Register view source', 'Registration is not connection; trading/custody closed.',
        'Class, dataset, chart-type and source labels are data labels shown in the original, untranslated.',
        'Back to cockpit', 'Rejected with named reason'],
 'zh': ['线图两类 · 十二图自选',
        '本地样本演示 · 未部署 · 管理员超集同路 · sellable=0 · charging=false · 只查看分析不碰交易托管',
        '母体基础线图与用户自添加线图同等自选，十二图任意切换：',
        '八维判定色+来源新鲜度必带；用户钥匙存用户层不进总线；样本/未接通具名，不冒充实时。',
        '偏好（服务端记忆）', '偏好 {pref}（服务端记忆，本地样本）', '保存偏好',
        '用户自添加数据源', '源名称', 'https:// 接口地址', '用户钥匙（用户层，不进总线）',
        '登记查看源', '登记不等于接通；交易/托管关死。',
        '类别、数据集、图型与来源标签是数据标签，原文显示未译。',
        '回驾驶舱', '具名拒绝'],
 'ja': ['チャート2種 · 12図を自由選択',
        'ローカルサンプル · 未デプロイ · 管理者スーパーセット同経路 · sellable=0 · charging=false · 閲覧のみ、取引・保管なし',
        '母体基礎とユーザー追加チャートは同等に自由選択、12図を切替可能：',
        '判定色＋出典・鮮度を常時表示；ユーザーキーはユーザーレイヤーに保持しバスに入れない；サンプル/未接続は明示しリアルタイムと偽らない。',
        '設定（サーバー記憶）', '設定 {pref}（サーバー記憶、ローカルサンプル）', '設定を保存',
        'ユーザー追加データソース', 'ソース名', 'https:// インターフェースアドレス', 'ユーザーキー（ユーザーレイヤー、バス不可）',
        '閲覧ソースを登録', '登録は接続ではない；取引/保管は閉鎖。',
        '種別・データセット・図型・出典ラベルはデータラベルで原文のまま未翻訳です。',
        'コックピットへ戻る', '理由付き拒否'],
 'ko': ['차트 2종 · 12개 차트 자유 선택',
        '로컬 샘플 · 미배포 · 관리자 슈퍼셋 동일 경로 · sellable=0 · charging=false · 조회 전용, 거래·수탁 없음',
        '모체 기본과 사용자 추가 차트는 동등하게 자유 선택, 12개 차트 전환 가능:',
        '판정 색상+출처·신선도 항상 표시; 사용자 키는 사용자 레이어에 두고 버스에 넣지 않음; 샘플/미연결 명시, 실시간으로 위장하지 않음.',
        '선호(서버 기억)', '선호 {pref}(서버 기억, 로컬 샘플)', '선호 저장',
        '사용자 추가 데이터 소스', '소스 이름', 'https:// 인터페이스 주소', '사용자 키(사용자 레이어, 버스 금지)',
        '조회 소스 등록', '등록은 연결이 아님; 거래/수탁 폐쇄.',
        '종류, 데이터셋, 차트 유형, 출처 라벨은 데이터 라벨로 원문 그대로 번역되지 않았습니다.',
        '콕핏으로 돌아가기', '사유 명시 거부'],
 'de': ['Zwei Diagrammklassen · zwölf Diagramme frei wählbar',
        'Lokales Beispiel · nicht bereitgestellt · Admin-Superset gleicher Weg · sellable=0 · charging=false · nur Ansicht, kein Handel/Verwahrung',
        'Mutterbasis- und nutzerhinzugefügte Diagramme gleich frei wählbar; zwölf Diagramme umschaltbar:',
        'Urteilsfarbe plus Quelle und Frische immer dabei; Nutzerschlüssel bleibt in der Nutzerebene, nie im Bus; Beispiel/nicht verbunden benannt, nie als Echtzeit ausgegeben.',
        'Präferenz (Servergedächtnis)', 'Präferenz {pref} (Servergedächtnis, lokales Beispiel)', 'Präferenz speichern',
        'Nutzerhinzugefügte Datenquelle', 'Quellenname', 'https:// Schnittstellenadresse', 'Nutzerschlüssel (Nutzerebene, nie Bus)',
        'Ansichtquelle registrieren', 'Registrierung ist keine Verbindung; Handel/Verwahrung geschlossen.',
        'Klassen-, Datensatz-, Diagrammtyp- und Quellenlabels sind Datenlabels im Original, unübersetzt.',
        'Zurück zum Cockpit', 'Mit benanntem Grund abgelehnt'],
 'fr': ['Deux classes de graphiques · douze graphiques au choix',
        'Exemple local · non déployé · sur-ensemble admin même chemin · sellable=0 · charging=false · consultation seule, ni échange ni garde',
        'Graphiques de base mère et ajoutés par l’utilisateur également au choix ; basculer parmi douze graphiques :',
        'Couleur de verdict plus source et fraîcheur toujours portées ; clé utilisateur dans la couche utilisateur, jamais le bus ; exemple/non connecté nommé, jamais présenté comme temps réel.',
        'Préférence (mémoire serveur)', 'préférence {pref} (mémoire serveur, exemple local)', 'Enregistrer la préférence',
        'Source de données ajoutée par l’utilisateur', 'Nom de la source', 'https:// adresse d’interface', 'Clé utilisateur (couche utilisateur, jamais bus)',
        'Enregistrer la source de consultation', 'L’enregistrement n’est pas la connexion ; échange/garde fermés.',
        'Étiquettes de classe, jeu de données, type de graphique et source sont des étiquettes de données dans l’original, non traduites.',
        'Retour au cockpit', 'Rejeté avec motif nommé'],
 'es': ['Dos clases de gráficos · doce gráficos a elegir',
        'Ejemplo local · no desplegado · superconjunto admin mismo camino · sellable=0 · charging=false · solo consulta, sin comercio ni custodia',
        'Gráficos base madre y añadidos por el usuario igualmente a elegir; cambiar entre doce gráficos:',
        'Color de veredicto más fuente y frescura siempre incluidos; clave del usuario en la capa de usuario, nunca en el bus; ejemplo/no conectado nombrado, nunca como tiempo real.',
        'Preferencia (memoria del servidor)', 'preferencia {pref} (memoria del servidor, ejemplo local)', 'Guardar preferencia',
        'Fuente de datos añadida por el usuario', 'Nombre de la fuente', 'https:// dirección de interfaz', 'Clave del usuario (capa de usuario, nunca bus)',
        'Registrar fuente de consulta', 'Registrar no es conectar; comercio/custodia cerrados.',
        'Etiquetas de clase, conjunto de datos, tipo de gráfico y fuente son etiquetas de datos en el original, sin traducir.',
        'Volver a la cabina', 'Rechazado con motivo nombrado'],
 'pt': ['Duas classes de gráficos · doze gráficos à escolha',
        'Exemplo local · não implantado · superconjunto admin mesmo caminho · sellable=0 · charging=false · só consulta, sem negociação nem custódia',
        'Gráficos base-mãe e adicionados pelo utilizador igualmente à escolha; alternar entre doze gráficos:',
        'Cor do veredito mais fonte e frescura sempre incluídas; chave do utilizador na camada do utilizador, nunca no bus; exemplo/não ligado nomeado, nunca como tempo real.',
        'Preferência (memória do servidor)', 'preferência {pref} (memória do servidor, exemplo local)', 'Guardar preferência',
        'Fonte de dados adicionada pelo utilizador', 'Nome da fonte', 'https:// endereço de interface', 'Chave do utilizador (camada do utilizador, nunca bus)',
        'Registar fonte de consulta', 'Registar não é ligar; negociação/custódia fechadas.',
        'Rótulos de classe, conjunto de dados, tipo de gráfico e fonte são rótulos de dados no original, não traduzidos.',
        'Voltar ao cockpit', 'Rejeitado com motivo nomeado'],
 'it': ['Due classi di grafici · dodici grafici a scelta',
        'Esempio locale · non distribuito · sovrainsieme admin stesso percorso · sellable=0 · charging=false · sola consultazione, niente scambi o custodia',
        'Grafici base madre e aggiunti dall’utente ugualmente a scelta; alternare tra dodici grafici:',
        'Colore del verdetto più fonte e freschezza sempre inclusi; chiave utente nello strato utente, mai nel bus; esempio/non collegato nominato, mai come tempo reale.',
        'Preferenza (memoria server)', 'preferenza {pref} (memoria server, esempio locale)', 'Salva preferenza',
        'Fonte dati aggiunta dall’utente', 'Nome della fonte', 'https:// indirizzo interfaccia', 'Chiave utente (strato utente, mai bus)',
        'Registra fonte di consultazione', 'Registrazione non è connessione; scambi/custodia chiusi.',
        'Etichette di classe, dataset, tipo di grafico e fonte sono etichette dati nell’originale, non tradotte.',
        'Torna al cockpit', 'Rifiutato con motivo nominato'],
 'nl': ['Twee grafiekklassen · twaalf grafieken vrij te kiezen',
        'Lokaal voorbeeld · niet uitgerold · admin-superset zelfde weg · sellable=0 · charging=false · alleen bekijken, geen handel/bewaring',
        'Moederbasis- en door gebruiker toegevoegde grafieken gelijk vrij te kiezen; wissel tussen twaalf grafieken:',
        'Oordeelskleur plus bron en versheid altijd erbij; gebruikerssleutel in gebruikerslaag, nooit in de bus; voorbeeld/niet verbonden benoemd, nooit als realtime voorgesteld.',
        'Voorkeur (servergeheugen)', 'voorkeur {pref} (servergeheugen, lokaal voorbeeld)', 'Voorkeur opslaan',
        'Door gebruiker toegevoegde databron', 'Bronnaam', 'https:// interfaceadres', 'Gebruikerssleutel (gebruikerslaag, nooit bus)',
        'Bekijkbron registreren', 'Registratie is geen verbinding; handel/bewaring gesloten.',
        'Klasse-, dataset-, grafiektype- en bronlabels zijn datalabels in het origineel, onvertaald.',
        'Terug naar cockpit', 'Afgewezen met benoemde reden'],
 'sv': ['Två diagramklasser · tolv diagram fritt valbara',
        'Lokalt exempel · inte driftsatt · admin-superset samma väg · sellable=0 · charging=false · endast visning, ingen handel/förvaring',
        'Moderbas- och användartillagda diagram lika fritt valbara; växla mellan tolv diagram:',
        'Bedömningsfärg plus källa och färskhet alltid med; användarnyckel i användarlagret, aldrig i bussen; exempel/ej ansluten namngiven, aldrig som realtid.',
        'Inställning (serverminne)', 'inställning {pref} (serverminne, lokalt exempel)', 'Spara inställning',
        'Användartillagd datakälla', 'Källnamn', 'https:// gränssnittsadress', 'Användarnyckel (användarlager, aldrig buss)',
        'Registrera visningskälla', 'Registrering är inte anslutning; handel/förvaring stängda.',
        'Klass-, dataset-, diagramtyp- och källetter är dataetiketter i original, oöversatta.',
        'Tillbaka till cockpit', 'Avvisad med namngiven anledning'],
 'pl': ['Dwie klasy wykresów · dwanaście wykresów do wyboru',
        'Lokalny przykład · niewdrożony · nadzbiór admina ta sama droga · sellable=0 · charging=false · tylko podgląd, bez handlu/przechowywania',
        'Wykresy bazy matki i dodane przez użytkownika równo do wyboru; przełączaj między dwunastoma wykresami:',
        'Kolor werdyktu oraz źródło i świeżość zawsze dołączone; klucz użytkownika w warstwie użytkownika, nigdy w magistrali; przykład/niepołączone nazwane, nigdy jako czas rzeczywisty.',
        'Preferencja (pamięć serwera)', 'preferencja {pref} (pamięć serwera, lokalny przykład)', 'Zapisz preferencję',
        'Źródło danych dodane przez użytkownika', 'Nazwa źródła', 'https:// adres interfejsu', 'Klucz użytkownika (warstwa użytkownika, nigdy magistrala)',
        'Zarejestruj źródło podglądu', 'Rejestracja to nie połączenie; handel/przechowywanie zamknięte.',
        'Etykiety klasy, zbioru danych, typu wykresu i źródła to etykiety danych w oryginale, nieprzetłumaczone.',
        'Powrót do kokpitu', 'Odrzucono z nazwanego powodu'],
}


def charts_catalogue():
    return {code: dict(zip(CHARTS_KEYS, CHARTS_CATALOGUE[code]))
            for code in LANGUAGE_CODES}


def charts_catalogue_closure():
    return (set(CHARTS_CATALOGUE) == set(LANGUAGE_CODES)
            and len(CHARTS_KEYS) == len(set(CHARTS_KEYS))
            and all(len(CHARTS_CATALOGUE[c]) == len(CHARTS_KEYS)
                    and all(isinstance(v, str) and v.strip()
                            for v in CHARTS_CATALOGUE[c])
                    and "sellable=0" in CHARTS_CATALOGUE[c][1]
                    and "charging=false" in CHARTS_CATALOGUE[c][1]
                    and "{pref}" in CHARTS_CATALOGUE[c][5]
                    for c in LANGUAGE_CODES))


def charts_copy(language="zh"):
    """Resolve charts body copy; unknown named-fallbacks."""
    code = (language or "").strip()
    fallback = code not in LANGUAGE_CODES
    if fallback:
        code = DEFAULT_LANGUAGE
    return code, dict(zip(CHARTS_KEYS,
                          CHARTS_CATALOGUE[code])), fallback

# Media page body copy: thirteenth page-body face translated in
# full (12 x 15 = 180). Map local markers only, voice text parse
# only no mic, call OFF_RESERVED grey admin too, user key user-layer
# never bus; banner hard-gate tokens verbatim. Kind/item data
# labels stay original, named untranslated.
MEDIA_KEYS = ['title','banner','rule_line','state_line','pref_title','muted','save_pref','source_title','source_name_ph','key_ph','register_btn','voice_title','voice_ph','parse_btn','back_cockpit']
MEDIA_CATALOGUE = {
 "en":["Cockpit media · music / video / map / voice","Local sample demo · not deployed · admin superset same path · sellable=0 · charging=false · true 0/118","Map uses local markers only, no external tiles; voice is local text-command parsing only, no microphone; call OFF_RESERVED grey, admin grey too. User media sources register pending verification; keys stay user-layer, never bus.","State {state} · named sample · fresh=false","Preference (server memory, local sample)","Muted","Save preference","Register user media source (pending verification, not connected, no fetching)","Source name","User key (checked then discarded)","Register","Voice command (text simulation)","e.g. open charts","Parse","Cockpit"],
 "zh":["驾驶舱媒体面 · 音乐 / 视频 / 地图 / 语音","本地样本演示 · 未部署 · 管理员超集同路 · sellable=0 · charging=false · 真数0/118","地图只用本地标记，不引外部瓦片；语音只做本地文本指令解析，不开麦克风；通话 OFF_RESERVED 灰显，管理员同灰。用户媒体源登记待核验，钥匙存用户层不进总线。","状态 {state} · 样本具名 · fresh=false","偏好（服务端记忆，本地样本）","静音","保存偏好","登记用户媒体源（待核验，未接通不抓取）","源名","用户钥匙（只校验即丢弃）","登记","语音指令（文本模拟）","如：打开线图","解析","回驾驶舱"],
 "ja":["コックピットメディア · 音楽 / 動画 / 地図 / 音声","ローカルサンプル · 未デプロイ · 管理者も同じ経路 · sellable=0 · charging=false · 真数0/118","地図はローカルマーカーのみ、外部タイルなし；音声はローカルテキスト解析のみ、マイクなし；通話 OFF_RESERVED グレー、管理者もグレー。ユーザーメディア源は検証待ち登録；キーはユーザーレイヤー、バスに入らない。","状態 {state} · 名前付きサンプル · fresh=false","設定（サーバー記憶、ローカルサンプル）","ミュート","設定を保存","ユーザーメディア源を登録（検証待ち、未接続、取得なし）","源名","ユーザーキー（確認後破棄）","登録","音声コマンド（テキスト模擬）","例：チャートを開く","解析","コックピットへ"],
 "ko":["콕핏 미디어 · 음악 / 동영상 / 지도 / 음성","로컬 샘플 · 미배포 · 관리자도 같은 경로 · sellable=0 · charging=false · 진수0/118","지도는 로컬 마커만, 외부 타일 없음; 음성은 로컬 텍스트 명령 해석만, 마이크 없음; 통화 OFF_RESERVED 회색, 관리자도 회색. 사용자 미디어 소스는 검증 대기 등록; 키는 사용자 계층, 버스에 안 들어감.","상태 {state} · 이름 있는 샘플 · fresh=false","선호도(서버 기억, 로컬 샘플)","음소거","선호도 저장","사용자 미디어 소스 등록(검증 대기, 미연결, 수집 없음)","소스 이름","사용자 키(확인 후 폐기)","등록","음성 명령(텍스트 시뮬레이션)","예: 차트 열기","해석","콕핏으로"],
 "de":["Cockpit-Medien · Musik / Video / Karte / Stimme","Lokale Demo · nicht bereitgestellt · Admin gleicher Weg · sellable=0 · charging=false · wahr 0/118","Karte nur lokale Marker, keine externen Kacheln; Stimme nur lokale Textbefehl-Analyse, kein Mikrofon; Anruf OFF_RESERVED grau, Admin auch grau. Nutzermedienquellen Registrierung Prüfung ausstehend; Schlüssel Nutzerschicht, nie Bus.","Status {state} · benannte Demo · fresh=false","Präferenz (Servergedächtnis, lokale Demo)","Stumm","Präferenz speichern","Nutzermedienquelle registrieren (Prüfung ausstehend, nicht verbunden, kein Abruf)","Quellenname","Nutzerschlüssel (geprüft, dann verworfen)","Registrieren","Sprachbefehl (Textsimulation)","z. B. Charts öffnen","Analysieren","Cockpit"],
 "fr":["Médias du cockpit · musique / vidéo / carte / voix","Démo locale · non déployée · admin même chemin · sellable=0 · charging=false · vrai 0/118","Carte marqueurs locaux seulement, aucune tuile externe ; voix analyse locale de commandes texte seulement, aucun micro ; appel OFF_RESERVED en gris, admin aussi en gris. Sources média utilisateur enregistrées en attente de vérification ; clés couche utilisateur, jamais bus.","État {state} · échantillon nommé · fresh=false","Préférence (mémoire serveur, démo locale)","Muet","Enregistrer la préférence","Enregistrer une source média utilisateur (vérification en attente, non connectée, aucune récupération)","Nom de la source","Clé utilisateur (vérifiée puis jetée)","Enregistrer","Commande vocale (simulation texte)","ex. ouvrir les graphiques","Analyser","Cockpit"],
 "es":["Medios de cabina · música / vídeo / mapa / voz","Demo local · no desplegada · admin mismo camino · sellable=0 · charging=false · verdadero 0/118","Mapa solo marcadores locales, sin teselas externas; voz solo análisis local de comandos de texto, sin micrófono; llamada OFF_RESERVED en gris, admin también en gris. Fuentes multimedia de usuario registro pendiente de verificación; claves capa de usuario, nunca bus.","Estado {state} · muestra nombrada · fresh=false","Preferencia (memoria del servidor, demo local)","Silencio","Guardar preferencia","Registrar fuente multimedia de usuario (verificación pendiente, no conectada, sin captura)","Nombre de la fuente","Clave de usuario (comprobada y descartada)","Registrar","Comando de voz (simulación de texto)","ej. abrir gráficos","Analizar","Cabina"],
 "pt":["Mídia do cockpit · música / vídeo / mapa / voz","Demo local · não implantada · admin mesmo caminho · sellable=0 · charging=false · verdadeiro 0/118","Mapa só marcadores locais, sem blocos externos; voz só análise local de comandos de texto, sem microfone; chamada OFF_RESERVED em cinza, admin também em cinza. Fontes de mídia do usuário registro aguardando verificação; chaves camada do usuário, nunca barramento.","Estado {state} · amostra nomeada · fresh=false","Preferência (memória do servidor, demo local)","Mudo","Salvar preferência","Registrar fonte de mídia do usuário (verificação pendente, não conectada, sem coleta)","Nome da fonte","Chave do usuário (verificada e descartada)","Registrar","Comando de voz (simulação de texto)","ex. abrir gráficos","Analisar","Cockpit"],
 "it":["Media cockpit · musica / video / mappa / voce","Demo locale · non distribuita · admin stesso percorso · sellable=0 · charging=false · vero 0/118","Mappa solo marcatori locali, nessuna tessera esterna; voce solo analisi locale di comandi di testo, nessun microfono; chiamata OFF_RESERVED in grigio, admin anche in grigio. Fonti media utente registrazione in attesa di verifica; chiavi livello utente, mai bus.","Stato {state} · campione nominato · fresh=false","Preferenza (memoria server, demo locale)","Muto","Salva preferenza","Registra fonte media utente (verifica in attesa, non connessa, nessun recupero)","Nome fonte","Chiave utente (controllata poi scartata)","Registra","Comando vocale (simulazione testo)","es. apri grafici","Analizza","Cockpit"],
 "nl":["Cockpitmedia · muziek / video / kaart / stem","Lokale demo · niet uitgerold · admin zelfde pad · sellable=0 · charging=false · waar 0/118","Kaart alleen lokale markeringen, geen externe tegels; stem alleen lokale tekstcommando-analyse, geen microfoon; oproep OFF_RESERVED grijs, admin ook grijs. Gebruikersmediabronnen registratie verificatie in behandeling; sleutels gebruikerslaag, nooit bus.","Status {state} · benoemd voorbeeld · fresh=false","Voorkeur (servergeheugen, lokale demo)","Gedempt","Voorkeur opslaan","Gebruikersmediabron registreren (verificatie in behandeling, niet verbonden, geen ophalen)","Bronnaam","Gebruikerssleutel (gecontroleerd, dan weggegooid)","Registreren","Spraakcommando (tekstsimulatie)","bijv. grafieken openen","Analyseren","Cockpit"],
 "sv":["Cockpitmedia · musik / video / karta / röst","Lokal demo · ej driftsatt · admin samma väg · sellable=0 · charging=false · sant 0/118","Karta endast lokala markörer, inga externa plattor; röst endast lokal textkommandotolkning, ingen mikrofon; samtal OFF_RESERVED grått, admin också grått. Användarmediekällor registrering verifiering väntar; nycklar användarlager, aldrig buss.","Status {state} · namngivet prov · fresh=false","Inställning (serverminne, lokal demo)","Tyst","Spara inställning","Registrera användarmediekälla (verifiering väntar, ej ansluten, ingen hämtning)","Källnamn","Användarnyckel (kontrollerad, sedan kastad)","Registrera","Röstkommando (textsimulering)","t.ex. öppna diagram","Tolka","Cockpit"],
 "pl":["Media kokpitu · muzyka / wideo / mapa / głos","Lokalne demo · niewdrożone · admin ta sama droga · sellable=0 · charging=false · prawda 0/118","Mapa tylko lokalne znaczniki, bez zewnętrznych kafelków; głos tylko lokalna analiza poleceń tekstowych, bez mikrofonu; połączenie OFF_RESERVED na szaro, admin też na szaro. Źródła mediów użytkownika rejestracja oczekuje weryfikacji; klucze warstwa użytkownika, nigdy magistrala.","Stan {state} · nazwana próbka · fresh=false","Preferencja (pamięć serwera, lokalne demo)","Wyciszenie","Zapisz preferencję","Zarejestruj źródło mediów użytkownika (weryfikacja oczekuje, niepołączone, bez pobierania)","Nazwa źródła","Klucz użytkownika (sprawdzony, potem odrzucony)","Zarejestruj","Polecenie głosowe (symulacja tekstu)","np. otwórz wykresy","Analizuj","Kokpit"],
}
def media_catalogue():
    return {c: dict(zip(MEDIA_KEYS, MEDIA_CATALOGUE[c])) for c in LANGUAGE_CODES}
def media_catalogue_closure():
    return (set(MEDIA_CATALOGUE)==set(LANGUAGE_CODES) and len(MEDIA_KEYS)==len(set(MEDIA_KEYS)) and all(len(MEDIA_CATALOGUE[c])==len(MEDIA_KEYS) and all(isinstance(v,str) and v.strip() for v in MEDIA_CATALOGUE[c]) and "sellable=0" in MEDIA_CATALOGUE[c][1] and "charging=false" in MEDIA_CATALOGUE[c][1] and "OFF_RESERVED" in MEDIA_CATALOGUE[c][2] and "{state}" in MEDIA_CATALOGUE[c][3] for c in LANGUAGE_CODES))
def media_copy(language="zh"):
    code=(language or "").strip(); fallback=code not in LANGUAGE_CODES
    if fallback: code=DEFAULT_LANGUAGE
    return code, dict(zip(MEDIA_KEYS, MEDIA_CATALOGUE[code])), fallback

# Appearance page body copy: fourteenth page-body face translated
# in full (12 x 18 = 216). Centre brain never swaps; glass, light,
# rotation and stars user-adjustable; lock screen visible with
# daily unlock reminder; admin superset same path; not deployed.
# Banner hard-gate tokens verbatim. Skin data labels stay
# original, named untranslated in rule_line.
APPEARANCE_KEYS = ['title','banner','rule_line','state_line','pref_title','glass','light','rotation','stars','reminder','save_skin','lock_btn','unlock_btn','back_cockpit','on','off','locked','unlocked']
APPEARANCE_CATALOGUE = {
 "en":["Cockpit dynamic skin · lock screen","Local sample demo · not deployed · admin superset same path · sellable=0 · charging=false · true 0/118","Holographic Jarvis dynamic glass: the centre brain never swaps, the engine star ring rotates; glass opacity, light intensity, rotation speed and star density are user-adjustable. The lock screen stays visible with a daily unlock reminder; admin superset same path. Skin data labels stay original, named untranslated.","Daily unlock reminder {reminder} · currently {lock_state}.","Skin preference (server memory, local sample)","Glass","Light","Rotation","Stars","Daily unlock reminder","Save skin","Lock screen","Unlock","Cockpit","on","off","locked","unlocked"],
 "zh":["驾驶舱动态皮肤 · 锁屏","本地样本演示 · 未部署 · 管理员超集同路 · sellable=0 · charging=false · 真数0/118","全息贾维斯动态玻璃：中心大脑永不换，引擎星环绕旋转；玻璃透明度、光强、旋转速度、星点密度用户可调。锁屏可见，每日解锁提醒；管理员超集同路。皮肤数据标签保留原文，未译明标。","每日解锁提醒{reminder}；当前{lock_state}。","皮肤偏好（服务端记忆，本地样本）","玻璃","光强","旋转","星点","每日解锁提醒","保存皮肤","锁屏","解锁","回驾驶舱","开","关","已锁屏","未锁屏"],
 "ja":["コックピット動的スキン · ロック画面","ローカルサンプル · 未デプロイ · 管理者も同じ経路 · sellable=0 · charging=false · 真数0/118","ホログラフィックJarvis動的ガラス：中央ブレインは決して交換せず、エンジン星環が回転；ガラス不透明度、光の強さ、回転速度、星の密度はユーザーが調整可能。ロック画面は表示され、毎日のロック解除リマインダー付き；管理者も同じ経路。スキンのデータラベルは原文のまま、未翻訳と明示。","毎日のロック解除リマインダー{reminder}；現在{lock_state}。","スキン設定（サーバー記憶、ローカルサンプル）","ガラス","光","回転","星","毎日のロック解除リマインダー","スキンを保存","ロック","ロック解除","コックピットへ","オン","オフ","ロック中","ロック解除済み"],
 "ko":["콕핏 동적 스킨 · 잠금 화면","로컬 샘플 · 미배포 · 관리자도 같은 경로 · sellable=0 · charging=false · 진수0/118","홀로그램 Jarvis 동적 유리: 중앙 브레인은 절대 바뀌지 않고 엔진 별 고리가 회전; 유리 불투명도, 빛 강도, 회전 속도, 별 밀도는 사용자가 조정 가능. 잠금 화면이 보이며 매일 잠금 해제 알림; 관리자도 같은 경로. 스킨 데이터 레이블은 원문 유지, 미번역 명시.","매일 잠금 해제 알림 {reminder}; 현재 {lock_state}.","스킨 선호도(서버 기억, 로컬 샘플)","유리","빛","회전","별","매일 잠금 해제 알림","스킨 저장","잠금","잠금 해제","콕핏으로","켜짐","꺼짐","잠김","잠금 해제됨"],
 "de":["Cockpit dynamische Skin · Sperrbildschirm","Lokale Demo · nicht bereitgestellt · Admin gleicher Weg · sellable=0 · charging=false · wahr 0/118","Holografisches Jarvis dynamisches Glas: Das Zentrum-Gehirn wird nie ausgetauscht, der Motor-Sternring rotiert; Glasdeckkraft, Lichtstärke, Rotationsgeschwindigkeit und Sterndichte sind nutzereinstellbar. Sperrbildschirm sichtbar mit täglicher Entsperr-Erinnerung; Admin gleicher Weg. Skin-Datenlabels bleiben original, unübersetzt benannt.","Tägliche Entsperr-Erinnerung {reminder} · aktuell {lock_state}.","Skin-Präferenz (Servergedächtnis, lokale Demo)","Glas","Licht","Rotation","Sterne","Tägliche Entsperr-Erinnerung","Skin speichern","Sperren","Entsperren","Cockpit","an","aus","gesperrt","entsperrt"],
 "fr":["Peau dynamique du cockpit · écran de verrouillage","Démo locale · non déployée · admin même chemin · sellable=0 · charging=false · vrai 0/118","Verre dynamique Jarvis holographique : le cerveau central ne change jamais, l'anneau d'étoiles du moteur tourne ; opacité du verre, intensité de la lumière, vitesse de rotation et densité d'étoiles réglables par l'utilisateur. Écran de verrouillage visible avec rappel quotidien de déverrouillage ; admin même chemin. Étiquettes de données de peau en original, nommées non traduites.","Rappel quotidien de déverrouillage {reminder} · actuellement {lock_state}.","Préférence de peau (mémoire serveur, démo locale)","Verre","Lumière","Rotation","Étoiles","Rappel quotidien de déverrouillage","Enregistrer la peau","Verrouiller","Déverrouiller","Cockpit","activé","désactivé","verrouillé","déverrouillé"],
 "es":["Piel dinámica de cabina · pantalla de bloqueo","Demo local · no desplegada · admin mismo camino · sellable=0 · charging=false · verdadero 0/118","Cristal dinámico Jarvis holográfico: el cerebro central nunca se cambia, el anillo de estrellas del motor gira; opacidad del cristal, intensidad de luz, velocidad de rotación y densidad de estrellas ajustables por el usuario. Pantalla de bloqueo visible con recordatorio diario de desbloqueo; admin mismo camino. Etiquetas de datos de piel en original, nombradas sin traducir.","Recordatorio diario de desbloqueo {reminder} · actualmente {lock_state}.","Preferencia de piel (memoria del servidor, demo local)","Cristal","Luz","Rotación","Estrellas","Recordatorio diario de desbloqueo","Guardar piel","Bloquear","Desbloquear","Cabina","activado","desactivado","bloqueado","desbloqueado"],
 "pt":["Pele dinâmica do cockpit · tela de bloqueio","Demo local · não implantada · admin mesmo caminho · sellable=0 · charging=false · verdadeiro 0/118","Vidro dinâmico Jarvis holográfico: o cérebro central nunca troca, o anel de estrelas do motor gira; opacidade do vidro, intensidade da luz, velocidade de rotação e densidade de estrelas ajustáveis pelo usuário. Tela de bloqueio visível com lembrete diário de desbloqueio; admin mesmo caminho. Rótulos de dados da pele no original, nomeados sem tradução.","Lembrete diário de desbloqueio {reminder} · atualmente {lock_state}.","Preferência de pele (memória do servidor, demo local)","Vidro","Luz","Rotação","Estrelas","Lembrete diário de desbloqueio","Salvar pele","Bloquear","Desbloquear","Cockpit","ligado","desligado","bloqueado","desbloqueado"],
 "it":["Pelle dinamica cockpit · schermata di blocco","Demo locale · non distribuita · admin stesso percorso · sellable=0 · charging=false · vero 0/118","Vetro dinamico Jarvis olografico: il cervello centrale non si scambia mai, l'anello di stelle del motore ruota; opacità del vetro, intensità della luce, velocità di rotazione e densità delle stelle regolabili dall'utente. Schermata di blocco visibile con promemoria quotidiano di sblocco; admin stesso percorso. Etichette dati pelle in originale, nominate non tradotte.","Promemoria quotidiano di sblocco {reminder} · attualmente {lock_state}.","Preferenza pelle (memoria server, demo locale)","Vetro","Luce","Rotazione","Stelle","Promemoria quotidiano di sblocco","Salva pelle","Blocca","Sblocca","Cockpit","attivo","disattivo","bloccato","sbloccato"],
 "nl":["Cockpit dynamische skin · vergrendelscherm","Lokale demo · niet uitgerold · admin zelfde pad · sellable=0 · charging=false · waar 0/118","Holografisch Jarvis dynamisch glas: het centrale brein wisselt nooit, de motorsterrenring draait; glasdekking, lichtintensiteit, rotatiesnelheid en sterdichtheid door gebruiker instelbaar. Vergrendelscherm zichtbaar met dagelijkse ontgrendelherinnering; admin zelfde pad. Skin-datalabels blijven origineel, onvertaald benoemd.","Dagelijkse ontgrendelherinnering {reminder} · nu {lock_state}.","Skinvoorkeur (servergeheugen, lokale demo)","Glas","Licht","Rotatie","Sterren","Dagelijkse ontgrendelherinnering","Skin opslaan","Vergrendelen","Ontgrendelen","Cockpit","aan","uit","vergrendeld","ontgrendeld"],
 "sv":["Cockpit dynamiskt skal · låsskärm","Lokal demo · ej driftsatt · admin samma väg · sellable=0 · charging=false · sant 0/118","Holografiskt Jarvis dynamiskt glas: centrumhjärnan byts aldrig, motorstjärnringen roterar; glasopacitet, ljusintensitet, rotationshastighet och stjärntäthet kan justeras av användaren. Låsskärmen synlig med daglig upplåspåminnelse; admin samma väg. Skaldataletter förblir original, namngivna oöversatta.","Daglig upplåspåminnelse {reminder} · nu {lock_state}.","Skalinställning (serverminne, lokal demo)","Glas","Ljus","Rotation","Stjärnor","Daglig upplåspåminnelse","Spara skal","Lås","Lås upp","Cockpit","på","av","låst","upplåst"],
 "pl":["Dynamiczna skórka kokpitu · ekran blokady","Lokalne demo · niewdrożone · admin ta sama droga · sellable=0 · charging=false · prawda 0/118","Holograficzne dynamiczne szkło Jarvis: centralny mózg nigdy się nie wymienia, pierścień gwiazd silnika się obraca; krycie szkła, natężenie światła, prędkość obrotu i gęstość gwiazd regulowane przez użytkownika. Ekran blokady widoczny z codziennym przypomnieniem odblokowania; admin ta sama droga. Etykiety danych skórki pozostają oryginalne, nazwane nieprzetłumaczone.","Codzienne przypomnienie odblokowania {reminder} · obecnie {lock_state}.","Preferencja skórki (pamięć serwera, lokalne demo)","Szkło","Światło","Obrót","Gwiazdy","Codzienne przypomnienie odblokowania","Zapisz skórkę","Zablokuj","Odblokuj","Kokpit","włączone","wyłączone","zablokowane","odblokowane"],
}
def appearance_catalogue():
    return {c: dict(zip(APPEARANCE_KEYS, APPEARANCE_CATALOGUE[c])) for c in LANGUAGE_CODES}
def appearance_catalogue_closure():
    return (set(APPEARANCE_CATALOGUE)==set(LANGUAGE_CODES) and len(APPEARANCE_KEYS)==len(set(APPEARANCE_KEYS)) and all(len(APPEARANCE_CATALOGUE[c])==len(APPEARANCE_KEYS) and all(isinstance(v,str) and v.strip() for v in APPEARANCE_CATALOGUE[c]) and "sellable=0" in APPEARANCE_CATALOGUE[c][1] and "charging=false" in APPEARANCE_CATALOGUE[c][1] and "{reminder}" in APPEARANCE_CATALOGUE[c][3] and "{lock_state}" in APPEARANCE_CATALOGUE[c][3] for c in LANGUAGE_CODES))
def appearance_copy(language="zh"):
    code=(language or "").strip(); fallback=code not in LANGUAGE_CODES
    if fallback: code=DEFAULT_LANGUAGE
    return code, dict(zip(APPEARANCE_KEYS, APPEARANCE_CATALOGUE[code])), fallback

# Matrix social page body copy: fifteenth page-body face translated
# in full (12 x 13 = 156). OFF_RESERVED grey admin too, default
# off, own brain first default private, BYO-key user-layer never
# bus, third-party labelled restricted auditable removable, three
# circles; banner hard-gate tokens verbatim. Circle data labels
# stay original, named untranslated in rule_line.
MATRIX_KEYS = ['title','banner','rule_line','input_title','input_line','open_btn','byo_title','byo_line','circles_title','circle_col','gate_col','price_line','back_cockpit']
MATRIX_CATALOGUE = {
 "en":["Matrix social · reserved","Local sample demo · not deployed · default off · admin grey too · sellable=0 · charging=false · true 0/118","Matrix social OFF_RESERVED grey, admin grey too; opening waits for the helmsman order, clicking now opens nothing. Circle data labels stay original, named untranslated.","Input button","The matrix social entry sits inside the cockpit input button: own brain first, default private. Multi-AI meetings are an advanced feature, default off, given to suitable users as fitting.","Matrix social (in preparation)","User bring-your-own-key AI","When open, a user's own-key large-model AI can connect to their knowledge-base brain and join group analysis; the key stays user-layer, never bus, the knowledge scope is set by the user; third-party AI is labelled, restricted, auditable and removable.","Three circles","Circle","Switch","Price undecided, reserved to the helmsman; blockers: {blockers}","Cockpit"],
 "zh":["矩阵社交 · 预留","本地样本演示 · 未部署 · 默认关闭 · 管理员同灰 · sellable=0 · charging=false · 真数0/118","矩阵社交 OFF_RESERVED 灰显，管理员同灰；开通等掌舵人令，现在点开也不会开。圈数据标签保留原文，未译明标。","输入按钮","矩阵社交入口在驾驶舱输入按钮内：自家大脑优先，默认私密。多AI开会是高级功能，默认关闭，按情况给合适用户。","矩阵社交（筹备中）","用户自带Key AI","开通后用户自带Key的大模型AI可对接其知识库大脑拉入群聊分析；Key存用户层不进总线，知识库可见范围由用户划定；第三方AI标明身份、受限、可审计、可移除。","三圈分级","圈","开关","价格未定，保留掌舵人；卡点：{blockers}","回驾驶舱"],
 "ja":["マトリックスソーシャル · 予約","ローカルサンプル · 未デプロイ · デフォルトオフ · 管理者もグレー · sellable=0 · charging=false · 真数0/118","マトリックスソーシャル OFF_RESERVED グレー、管理者もグレー；開通は掌舵人の令待ち、今クリックしても開かない。サークルのデータラベルは原文のまま、未翻訳と明示。","入力ボタン","マトリックスソーシャルの入口はコックピット入力ボタン内：自家ブレイン優先、デフォルトプライベート。マルチAI会議は高度機能、デフォルトオフ、適したユーザーに状況に応じて。","マトリックスソーシャル（準備中）","ユーザー自带キーAI","開通後、ユーザー自带キーの大規模モデルAIは知識ベースブレインに接続しグループ分析に参加できる；キーはユーザーレイヤー、バスに入らず、知識範囲はユーザーが設定；第三者AIは身份表示、制限、監査可能、除去可能。","三圈分級","圈","スイッチ","価格未定、掌舵人に保留；ブロッカー：{blockers}","コックピットへ"],
 "ko":["매트릭스 소셜 · 예약","로컬 샘플 · 미배포 · 기본 꺼짐 · 관리자도 회색 · sellable=0 · charging=false · 진수0/118","매트릭스 소셜 OFF_RESERVED 회색, 관리자도 회색; 개통은 조타수 명령 대기, 지금 눌러도 안 열림. 서클 데이터 레이블은 원문 유지, 미번역 명시.","입력 버튼","매트릭스 소셜 입구는 콕핏 입력 버튼 안: 자기 브레인 우선, 기본 비공개. 다중 AI 회의는 고급 기능, 기본 꺼짐, 적합한 사용자에게 상황에 따라.","매트릭스 소셜(준비 중)","사용자 자가 키 AI","개통 후 사용자 자가 키 대형 모델 AI가 지식베이스 브레인에 연결해 그룹 분석에 참여 가능; 키는 사용자 계층, 버스에 안 들어가고 지식 범위는 사용자가 정함; 제3자 AI는 신분 표시, 제한, 감사 가능, 제거 가능.","세 서클 등급","서클","스위치","가격 미정, 조타수에게 유보; 차단 요인: {blockers}","콕핏으로"],
 "de":["Matrix-Social · reserviert","Lokale Demo · nicht bereitgestellt · Standard aus · Admin auch grau · sellable=0 · charging=false · wahr 0/118","Matrix-Social OFF_RESERVED grau, Admin auch grau; Öffnung wartet auf Befehl des Steuermanns, Klicken öffnet jetzt nichts. Kreis-Datenlabels bleiben original, unübersetzt benannt.","Eingabeknopf","Der Matrix-Social-Einstieg sitzt im Cockpit-Eingabeknopf: eigenes Gehirn zuerst, Standard privat. Multi-KI-Besprechungen sind erweiterte Funktion, Standard aus, passenden Nutzern nach Lage gegeben.","Matrix-Social (in Vorbereitung)","Nutzer-eigener-Schlüssel-KI","Nach Öffnung kann eine KI mit eigenem Schlüssel des Nutzers an dessen Wissensbasis-Gehirn anschließen und Gruppenanalyse beitreten; Schlüssel Nutzerschicht, nie Bus, Wissensumfang vom Nutzer gesetzt; Dritt-KI gekennzeichnet, eingeschränkt, prüfbar, entfernbar.","Drei Kreise","Kreis","Schalter","Preis unentschieden, Steuermann vorbehalten; Blocker: {blockers}","Cockpit"],
 "fr":["Social matriciel · réservé","Démo locale · non déployée · désactivé par défaut · admin aussi en gris · sellable=0 · charging=false · vrai 0/118","Social matriciel OFF_RESERVED en gris, admin aussi en gris ; ouverture en attente de l'ordre du timonier, cliquer maintenant n'ouvre rien. Étiquettes de données des cercles en original, nommées non traduites.","Bouton de saisie","L'entrée du social matriciel est dans le bouton de saisie du cockpit : propre cerveau d'abord, privé par défaut. Réunions multi-IA fonction avancée, désactivée par défaut, donnée aux utilisateurs adaptés selon le cas.","Social matriciel (en préparation)","IA à clé propre de l'utilisateur","Une fois ouvert, une IA grand modèle à clé propre peut se connecter au cerveau base de connaissances de l'utilisateur et rejoindre l'analyse de groupe ; clé couche utilisateur, jamais bus, portée des connaissances fixée par l'utilisateur ; IA tierce étiquetée, restreinte, auditable, retirable.","Trois cercles","Cercle","Interrupteur","Prix indécis, réservé au timonier ; bloqueurs : {blockers}","Cockpit"],
 "es":["Social matricial · reservado","Demo local · no desplegada · apagado por defecto · admin también en gris · sellable=0 · charging=false · verdadero 0/118","Social matricial OFF_RESERVED en gris, admin también en gris; apertura espera orden del timonel, pulsar ahora no abre nada. Etiquetas de datos de círculos en original, nombradas sin traducir.","Botón de entrada","La entrada del social matricial está en el botón de entrada de cabina: cerebro propio primero, privado por defecto. Reuniones multi-IA función avanzada, apagada por defecto, dada a usuarios adecuados según el caso.","Social matricial (en preparación)","IA con clave propia del usuario","Al abrir, una IA de modelo grande con clave propia puede conectar al cerebro base de conocimiento del usuario y unirse al análisis grupal; clave capa de usuario, nunca bus, alcance de conocimiento fijado por el usuario; IA de terceros etiquetada, restringida, auditable, retirable.","Tres círculos","Círculo","Interruptor","Precio indeciso, reservado al timonel; bloqueos: {blockers}","Cabina"],
 "pt":["Social matricial · reservado","Demo local · não implantada · desligado por padrão · admin também em cinza · sellable=0 · charging=false · verdadeiro 0/118","Social matricial OFF_RESERVED em cinza, admin também em cinza; abertura aguarda ordem do timoneiro, clicar agora não abre nada. Rótulos de dados dos círculos em original, nomeados sem tradução.","Botão de entrada","A entrada do social matricial fica no botão de entrada do cockpit: cérebro próprio primeiro, privado por padrão. Reuniões multi-IA função avançada, desligada por padrão, dada a usuários adequados conforme o caso.","Social matricial (em preparação)","IA com chave própria do usuário","Ao abrir, uma IA de modelo grande com chave própria pode conectar ao cérebro base de conhecimento do usuário e entrar na análise em grupo; chave camada do usuário, nunca barramento, alcance do conhecimento definido pelo usuário; IA de terceiros rotulada, restrita, auditável, removível.","Três círculos","Círculo","Interruptor","Preço indeciso, reservado ao timoneiro; bloqueios: {blockers}","Cockpit"],
 "it":["Social matriciale · riservato","Demo locale · non distribuita · spento di default · admin anche in grigio · sellable=0 · charging=false · vero 0/118","Social matriciale OFF_RESERVED in grigio, admin anche in grigio; apertura in attesa dell'ordine del timoniere, cliccare ora non apre nulla. Etichette dati dei cerchi in originale, nominate non tradotte.","Pulsante di input","L'ingresso del social matriciale è nel pulsante di input del cockpit: cervello proprio prima, privato di default. Riunioni multi-IA funzione avanzata, spenta di default, data a utenti adatti secondo il caso.","Social matriciale (in preparazione)","IA con chiave propria dell'utente","All'apertura, un'IA modello grande con chiave propria può collegarsi al cervello base di conoscenza dell'utente e unirsi all'analisi di gruppo; chiave livello utente, mai bus, ambito di conoscenza fissato dall'utente; IA terza etichettata, ristretta, verificabile, rimovibile.","Tre cerchi","Cerchio","Interruttore","Prezzo indeciso, riservato al timoniere; blocchi: {blockers}","Cockpit"],
 "nl":["Matrixsociaal · gereserveerd","Lokale demo · niet uitgerold · standaard uit · admin ook grijs · sellable=0 · charging=false · waar 0/118","Matrixsociaal OFF_RESERVED grijs, admin ook grijs; opening wacht op bevel van de stuurman, nu klikken opent niets. Cirkel-datalabels blijven origineel, onvertaald benoemd.","Invoerknop","De matrixsociale ingang zit in de cockpit-invoerknop: eigen brein eerst, standaard privé. Multi-AI-vergaderingen geavanceerde functie, standaard uit, aan geschikte gebruikers naar gelang gegeven.","Matrixsociaal (in voorbereiding)","AI met eigen sleutel van gebruiker","Na opening kan een groot-model-AI met eigen sleutel aansluiten op het kennisbasisbrein van de gebruiker en groepsanalyse vervoegen; sleutel gebruikerslaag, nooit bus, kennisbereik door gebruiker gezet; derde-partij-AI gelabeld, beperkt, controleerbaar, verwijderbaar.","Drie cirkels","Cirkel","Schakelaar","Prijs onbeslist, voorbehouden aan stuurman; blokkers: {blockers}","Cockpit"],
 "sv":["Matrixsocialt · reserverat","Lokal demo · ej driftsatt · av som standard · admin också grått · sellable=0 · charging=false · sant 0/118","Matrixsocialt OFF_RESERVED grått, admin också grått; öppning väntar på rorsmans order, klick nu öppnar inget. Cirkeldataetiketter förblir original, namngivet oöversatt.","Inmatningsknapp","Matrixsociala ingången sitter i cockpit-inmatningsknappen: eget hjärna först, privat som standard. Multi-AI-möten avancerad funktion, av som standard, given till lämpliga användare efter läge.","Matrixsocialt (under förberedelse)","AI med användarens egen nyckel","Vid öppning kan en stormodell-AI med egen nyckel ansluta till användarens kunskapsbashjärna och gå med i gruppanalys; nyckel användarlager, aldrig buss, kunskapsomfång satt av användaren; tredjeparts-AI märkt, begränsad, granskningsbar, borttagbar.","Tre cirklar","Cirkel","Brytare","Pris obestämt, förbehållet rorsman; blockare: {blockers}","Cockpit"],
 "pl":["Społeczność macierzowa · zarezerwowane","Lokalne demo · niewdrożone · domyślnie wyłączone · admin też na szaro · sellable=0 · charging=false · prawda 0/118","Społeczność macierzowa OFF_RESERVED na szaro, admin też na szaro; otwarcie czeka na rozkaz sternika, kliknięcie teraz nic nie otwiera. Etykiety danych kręgów w oryginale, nazwane nieprzetłumaczone.","Przycisk wprowadzania","Wejście społeczności macierzowej jest w przycisku wprowadzania kokpitu: własny mózg najpierw, domyślnie prywatnie. Spotkania multi-AI funkcja zaawansowana, domyślnie wyłączona, dawana odpowiednim użytkownikom zależnie od sytuacji.","Społeczność macierzowa (w przygotowaniu)","AI z własnym kluczem użytkownika","Po otwarciu AI dużego modelu z własnym kluczem może połączyć się z mózgiem bazy wiedzy użytkownika i dołączyć do analizy grupowej; klucz warstwa użytkownika, nigdy magistrala, zakres wiedzy ustawiony przez użytkownika; AI zewnętrzna oznaczona, ograniczona, audytowalna, usuwalna.","Trzy kręgi","Krąg","Przełącznik","Cena nieustalona, zastrzeżona dla sternika; blokady: {blockers}","Kokpit"],
}
def matrix_catalogue():
    return {c: dict(zip(MATRIX_KEYS, MATRIX_CATALOGUE[c])) for c in LANGUAGE_CODES}
def matrix_catalogue_closure():
    return (set(MATRIX_CATALOGUE)==set(LANGUAGE_CODES) and len(MATRIX_KEYS)==len(set(MATRIX_KEYS)) and all(len(MATRIX_CATALOGUE[c])==len(MATRIX_KEYS) and all(isinstance(v,str) and v.strip() for v in MATRIX_CATALOGUE[c]) and "sellable=0" in MATRIX_CATALOGUE[c][1] and "charging=false" in MATRIX_CATALOGUE[c][1] and "OFF_RESERVED" in MATRIX_CATALOGUE[c][2] and "{blockers}" in MATRIX_CATALOGUE[c][11] for c in LANGUAGE_CODES))
def matrix_copy(language="zh"):
    code=(language or "").strip(); fallback=code not in LANGUAGE_CODES
    if fallback: code=DEFAULT_LANGUAGE
    return code, dict(zip(MATRIX_KEYS, MATRIX_CATALOGUE[code])), fallback

# Call reserved page body copy: sixteenth page-body face translated
# in full (12 x 21 = 252). OFF_RESERVED grey admin too, four gates
# 0/4, no VM/rent/install/account/number/paid binding, LiveKit media
# only, 2-minute polling never realtime; banner hard-gate tokens
# verbatim. Face/gate/plan data labels stay original, named
# untranslated in rule_line.
CALL_KEYS = ['title','banner','rule_line','faces_title','face_col','id_col','state_col','gates_title','gate_col','plans_title','plan_col','kind_col','no_plans','plan_label','face_label','kind_label','register_btn','open_btn','blockers_line','back_cockpit','matrix_link']
CALL_CATALOGUE = {
 "en":["Call · reserved","Local sample demo · not deployed · call gates 0/4 · sellable=0 · charging=false · true 0/118","Call master switch OFF_RESERVED, voice/video/group three faces all off, admin grey too, no back door; cockpit grey placeholder only. No VM, no rented or installed host, no account, no number, no paid binding; CF Realtime free trial only, no app created, no money spent. Four opening gates: helmsman order, host real price, full cost ledger, compliance checklist; dial only when all four pass, none passes now. LiveKit is call media organ only, governance not externalised, media never in D1 or brain; events via unified layer through bus, current 2-minute polling never claimed realtime. Face/gate/plan data labels stay original, named untranslated.","Call three faces","Face","id","State","Four opening gates","Gate","Plan registration (awaiting gates · not open)","Plan","Kind","No call plan registered yet (local sample)","Plan","Face","Kind","Register plan (awaiting gates)","Call (in preparation)","Blockers: {blockers}. Open, dial, join, provision and deploy all closed; local face never claims call connected.","Cockpit","Matrix social"],
 "zh":["通话 · 预留","本地样本演示 · 未部署 · 通话四闸0/4 · sellable=0 · charging=false · 真数0/118","通话总开关 OFF_RESERVED，语音、视频、群通话三面全关，管理员同灰、不走后门早开，驾驶舱只灰显占位。暂不搞VM、不租机不装机、不建账号、不买号码、不绑付费；CF Realtime只许免费试，没建应用、没花钱。开通四闸：掌舵人令、主机实价、全成本账、合规清单，四闸齐了才许拨，现在一闸未过。LiveKit只做通话媒体器官，治理不外交，媒体不进D1、不进大脑；事件走统一事件层经总线，现行2分钟轮询不冒充真实时。面/闸/计划数据标签保留原文，未译明标。","通话三面","面","id","状态","开通四闸","闸","计划登记（待四闸 · 未开通）","计划","种类","暂无通话计划登记（本地样本）","计划","面","种类","登记计划（待四闸）","通话（筹备中）","卡点：{blockers}。开通、拨号、加入、置备、部署全部关死，本地面不冒充通话已通。","回驾驶舱","矩阵社交"],
 "ja":["通話 · 予約","ローカルサンプル · 未デプロイ · 通話4ゲート0/4 · sellable=0 · charging=false · 真数0/118","通話マスタースイッチ OFF_RESERVED、音声・映像・グループ3面全てオフ、管理者もグレー、裏口なし；コックピットはグレー表示のみ。VMなし、ホスト賃借・設置なし、アカウントなし、番号なし、有料連携なし；CF Realtime無料試用のみ、アプリ未作成、支出なし。開通4ゲート：掌舵人の令、ホスト実価格、全コスト帳、コンプライアンス一覧；4つ全て通って初めて発信可、今は1つも未通過。LiveKitは通話メディア器官のみ、ガバナンス外部化なし、メディアはD1にもブレインにも入らない；イベントは統一層経由バス、現行2分ポーリングをリアルタイムと称さない。面/ゲート/計画データラベルは原文、未翻訳明示。","通話3面","面","id","状態","開通4ゲート","ゲート","計画登録（ゲート待ち · 未開通）","計画","種類","通話計画登録まだなし（ローカルサンプル）","計画","面","種類","計画登録（ゲート待ち）","通話（準備中）","ブロッカー：{blockers}。開通・発信・参加・置備・デプロイ全て閉鎖；ローカル面は通話接続済みと称さない。","コックピットへ","マトリックスソーシャル"],
 "ko":["통화 · 예약","로컬 샘플 · 미배포 · 통화 4게이트 0/4 · sellable=0 · charging=false · 진수0/118","통화 마스터 스위치 OFF_RESERVED, 음성/영상/그룹 3면 모두 꺼짐, 관리자도 회색, 뒷문 없음; 콕핏 회색 자리표시만. VM 없음, 호스트 임대/설치 없음, 계정 없음, 번호 없음, 유료 연동 없음; CF Realtime 무료 체험만, 앱 미생성, 지출 없음. 개통 4게이트: 조타수 명령, 호스트 실가격, 전 비용 장부, 준수 목록; 넷 모두 통과해야 발신 가능, 지금 하나도 미통과. LiveKit은 통화 미디어 기관만, 거버넌스 외부화 없음, 미디어는 D1/브레인에 안 들어감; 이벤트는 통합 층 경유 버스, 현행 2분 폴링을 실시간이라 칭하지 않음. 면/게이트/계획 데이터 레이블 원문, 미번역 명시.","통화 3면","면","id","상태","개통 4게이트","게이트","계획 등록(게이트 대기 · 미개통)","계획","종류","통화 계획 등록 아직 없음(로컬 샘플)","계획","면","종류","계획 등록(게이트 대기)","통화(준비 중)","차단 요인: {blockers}. 개통/발신/참여/준비/배포 모두 닫힘; 로컬 면은 통화 연결됨이라 칭하지 않음.","콕핏으로","매트릭스 소셜"],
 "de":["Anruf · reserviert","Lokale Demo · nicht bereitgestellt · Anruf-Tore 0/4 · sellable=0 · charging=false · wahr 0/118","Anruf-Hauptschalter OFF_RESERVED, Sprach-/Video-/Gruppen drei Flächen alle aus, Admin auch grau, keine Hintertür; Cockpit nur grauer Platzhalter. Keine VM, kein gemieteter/installierter Host, kein Konto, keine Nummer, keine bezahlte Bindung; CF Realtime nur kostenloser Test, keine App erstellt, kein Geld ausgegeben. Vier Öffnungstore: Befehl des Steuermanns, Host-Echtpreis, Vollkostenbuch, Compliance-Liste; wählen erst wenn alle vier bestehen, keines besteht jetzt. LiveKit nur Anruf-Medienorgan, Governance nicht externalisiert, Medien nie in D1 oder Gehirn; Ereignisse über einheitliche Schicht durch Bus, aktuelles 2-Minuten-Polling nie als Echtzeit behauptet. Flächen-/Tor-/Plan-Datenlabels original, unübersetzt benannt.","Anruf drei Flächen","Fläche","id","Status","Vier Öffnungstore","Tor","Planregistrierung (Tore wartend · nicht offen)","Plan","Art","Noch kein Anrufplan registriert (lokale Demo)","Plan","Fläche","Art","Plan registrieren (Tore wartend)","Anruf (in Vorbereitung)","Blocker: {blockers}. Öffnen, wählen, beitreten, bereitstellen und bereitstellen alle geschlossen; lokale Fläche behauptet nie Anruf verbunden.","Cockpit","Matrix-Social"],
 "fr":["Appel · réservé","Démo locale · non déployée · portes d'appel 0/4 · sellable=0 · charging=false · vrai 0/118","Interrupteur maître d'appel OFF_RESERVED, voix/vidéo/groupe trois faces toutes éteintes, admin aussi en gris, pas de porte dérobée ; cockpit en gris seulement. Pas de VM, pas d'hôte loué/installé, pas de compte, pas de numéro, pas de liaison payante ; CF Realtime essai gratuit seulement, aucune app créée, aucun argent dépensé. Quatre portes d'ouverture : ordre du timonier, prix réel de l'hôte, livre de coût complet, liste de conformité ; composer seulement quand les quatre passent, aucune ne passe maintenant. LiveKit organe média d'appel seulement, gouvernance non externalisée, média jamais dans D1 ni cerveau ; événements via couche unifiée par bus, sondage actuel 2 minutes jamais dit temps réel. Étiquettes face/porte/plan en original, nommées non traduites.","Appel trois faces","Face","id","État","Quatre portes d'ouverture","Porte","Enregistrement de plan (portes en attente · non ouvert)","Plan","Type","Aucun plan d'appel enregistré (démo locale)","Plan","Face","Type","Enregistrer le plan (portes en attente)","Appel (en préparation)","Bloqueurs : {blockers}. Ouvrir, composer, rejoindre, provisionner et déployer tous fermés ; face locale ne dit jamais appel connecté.","Cockpit","Social matriciel"],
 "es":["Llamada · reservada","Demo local · no desplegada · puertas de llamada 0/4 · sellable=0 · charging=false · verdadero 0/118","Interruptor maestro de llamada OFF_RESERVED, voz/vídeo/grupo tres caras apagadas, admin también en gris, sin puerta trasera; cabina solo gris. Sin VM, sin host alquilado/instalado, sin cuenta, sin número, sin enlace pagado; CF Realtime solo prueba gratuita, ninguna app creada, ningún dinero gastado. Cuatro puertas de apertura: orden del timonel, precio real del host, libro de coste completo, lista de cumplimiento; marcar solo cuando las cuatro pasen, ninguna pasa ahora. LiveKit solo órgano de medios de llamada, gobernanza no externalizada, medios nunca en D1 ni cerebro; eventos vía capa unificada por bus, sondeo actual 2 minutos nunca dicho tiempo real. Etiquetas cara/puerta/plan en original, nombradas sin traducir.","Llamada tres caras","Cara","id","Estado","Cuatro puertas de apertura","Puerta","Registro de plan (puertas en espera · no abierto)","Plan","Tipo","Ningún plan de llamada registrado (demo local)","Plan","Cara","Tipo","Registrar plan (puertas en espera)","Llamada (en preparación)","Bloqueos: {blockers}. Abrir, marcar, unirse, aprovisionar y desplegar todos cerrados; cara local nunca dice llamada conectada.","Cabina","Social matricial"],
 "pt":["Chamada · reservada","Demo local · não implantada · portões de chamada 0/4 · sellable=0 · charging=false · verdadeiro 0/118","Interruptor mestre de chamada OFF_RESERVED, voz/vídeo/grupo três faces desligadas, admin também em cinza, sem porta dos fundos; cockpit só cinza. Sem VM, sem host alugado/instalado, sem conta, sem número, sem vínculo pago; CF Realtime só teste gratuito, nenhum app criado, nenhum dinheiro gasto. Quatro portões de abertura: ordem do timoneiro, preço real do host, livro de custo completo, lista de conformidade; discar só quando os quatro passarem, nenhum passa agora. LiveKit só órgão de mídia de chamada, governança não externalizada, mídia nunca em D1 nem cérebro; eventos via camada unificada pelo barramento, sondagem atual 2 minutos nunca dita tempo real. Rótulos face/portão/plano em original, nomeados sem tradução.","Chamada três faces","Face","id","Estado","Quatro portões de abertura","Portão","Registro de plano (portões em espera · não aberto)","Plano","Tipo","Nenhum plano de chamada registrado (demo local)","Plano","Face","Tipo","Registrar plano (portões em espera)","Chamada (em preparação)","Bloqueios: {blockers}. Abrir, discar, entrar, provisionar e implantar todos fechados; face local nunca diz chamada conectada.","Cockpit","Social matricial"],
 "it":["Chiamata · riservata","Demo locale · non distribuita · porte chiamata 0/4 · sellable=0 · charging=false · vero 0/118","Interruttore maestro chiamata OFF_RESERVED, voce/video/gruppo tre facce spente, admin anche in grigio, nessuna porta sul retro; cockpit solo grigio. Niente VM, niente host affittato/installato, niente account, niente numero, niente legame pagato; CF Realtime solo prova gratuita, nessuna app creata, nessun denaro speso. Quattro porte di apertura: ordine del timoniere, prezzo reale host, libro costo completo, lista conformità; comporre solo quando tutte e quattro passano, nessuna passa ora. LiveKit solo organo media chiamata, governance non esternalizzata, media mai in D1 né cervello; eventi via livello unificato attraverso bus, polling attuale 2 minuti mai detto tempo reale. Etichette faccia/porta/piano in originale, nominate non tradotte.","Chiamata tre facce","Faccia","id","Stato","Quattro porte di apertura","Porta","Registrazione piano (porte in attesa · non aperto)","Piano","Tipo","Nessun piano chiamata registrato (demo locale)","Piano","Faccia","Tipo","Registra piano (porte in attesa)","Chiamata (in preparazione)","Blocchi: {blockers}. Aprire, comporre, unirsi, provisionare e distribuire tutti chiusi; faccia locale non dice mai chiamata connessa.","Cockpit","Social matriciale"],
 "nl":["Gesprek · gereserveerd","Lokale demo · niet uitgerold · gesprekshekken 0/4 · sellable=0 · charging=false · waar 0/118","Gesprek-hoofdschakelaar OFF_RESERVED, spraak/video/groep drie vlakken uit, admin ook grijs, geen achterdeur; cockpit alleen grijs. Geen VM, geen gehuurde/geïnstalleerde host, geen account, geen nummer, geen betaalde binding; CF Realtime alleen gratis proef, geen app gemaakt, geen geld uitgegeven. Vier openingshekken: bevel van stuurman, host-echtprijs, volledig kostenboek, compliance-lijst; bellen pas als alle vier slagen, geen slaagt nu. LiveKit alleen gespreksmediaorgaan, governance niet geëxternaliseerd, media nooit in D1 of brein; events via uniforme laag door bus, huidige 2-minutenpolling nooit realtime genoemd. Vlak-/hek-/plandatalabels origineel, onvertaald benoemd.","Gesprek drie vlakken","Vlak","id","Status","Vier openingshekken","Hek","Planregistratie (hekken wachtend · niet open)","Plan","Soort","Nog geen gespreksplan geregistreerd (lokale demo)","Plan","Vlak","Soort","Plan registreren (hekken wachtend)","Gesprek (in voorbereiding)","Blokkers: {blockers}. Openen, bellen, deelnemen, provisioneren en uitrollen alle gesloten; lokaal vlak zegt nooit gesprek verbonden.","Cockpit","Matrixsociaal"],
 "sv":["Samtal · reserverat","Lokal demo · ej driftsatt · samtalsgrindar 0/4 · sellable=0 · charging=false · sant 0/118","Samtal-huvudbrytare OFF_RESERVED, röst/video/grupp tre ytor av, admin också grått, ingen bakdörr; cockpit bara grått. Ingen VM, ingen hyrd/installerad värd, inget konto, inget nummer, ingen betald bindning; CF Realtime bara gratis prov, ingen app skapad, inga pengar spenderade. Fyra öppningsgrindar: rorsmans order, värdverkligt pris, full kostnadsbok, efterlevnadslista; ring först när alla fyra passerar, ingen passerar nu. LiveKit bara samtalsmediaorgan, styrning ej externaliserad, media aldrig i D1 eller hjärna; händelser via enhetligt lager genom buss, nuvarande 2-minuterspolling aldrig kallad realtid. Yt-/grind-/plandataetiketter original, namngivet oöversatt.","Samtal tre ytor","Yta","id","Status","Fyra öppningsgrindar","Grind","Planregistrering (grindar väntande · ej öppen)","Plan","Typ","Ingen samtalsplan registrerad (lokal demo)","Plan","Yta","Typ","Registrera plan (grindar väntande)","Samtal (under förberedelse)","Blockare: {blockers}. Öppna, ring, gå med, provisionera och driftsätt alla stängda; lokal yta säger aldrig samtal anslutet.","Cockpit","Matrixsocialt"],
 "pl":["Połączenie · zarezerwowane","Lokalne demo · niewdrożone · bramki połączenia 0/4 · sellable=0 · charging=false · prawda 0/118","Główny przełącznik połączenia OFF_RESERVED, głos/wideo/grupa trzy powierzchnie wyłączone, admin też na szaro, bez tylnych drzwi; kokpit tylko szary. Bez VM, bez wynajętego/zainstalowanego hosta, bez konta, bez numeru, bez płatnego powiązania; CF Realtime tylko darmowa próba, żadna aplikacja nie utworzona, żadne pieniądze nie wydane. Cztery bramki otwarcia: rozkaz sternika, rzeczywista cena hosta, księga pełnego kosztu, lista zgodności; dzwonić dopiero gdy wszystkie cztery przejdą, żadna nie przechodzi teraz. LiveKit tylko organ mediów połączenia, zarządzanie nieuzewnętrznione, media nigdy w D1 ani mózgu; zdarzenia przez jednolitą warstwę magistralą, obecne 2-minutowe odpytywanie nigdy nie nazywane czasem rzeczywistym. Etykiety powierzchnia/bramka/plan w oryginale, nazwane nieprzetłumaczone.","Połączenie trzy powierzchnie","Powierzchnia","id","Stan","Cztery bramki otwarcia","Bramka","Rejestracja planu (bramki oczekujące · nie otwarte)","Plan","Rodzaj","Żaden plan połączenia nie zarejestrowany (lokalne demo)","Plan","Powierzchnia","Rodzaj","Zarejestruj plan (bramki oczekujące)","Połączenie (w przygotowaniu)","Blokady: {blockers}. Otwieranie, dzwonienie, dołączanie, provisionowanie i wdrażanie wszystkie zamknięte; lokalna powierzchnia nigdy nie mówi połączenie połączone.","Kokpit","Społeczność macierzowa"],
}
def call_catalogue():
    return {c: dict(zip(CALL_KEYS, CALL_CATALOGUE[c])) for c in LANGUAGE_CODES}
def call_catalogue_closure():
    return (set(CALL_CATALOGUE)==set(LANGUAGE_CODES) and len(CALL_KEYS)==len(set(CALL_KEYS)) and all(len(CALL_CATALOGUE[c])==len(CALL_KEYS) and all(isinstance(v,str) and v.strip() for v in CALL_CATALOGUE[c]) and "sellable=0" in CALL_CATALOGUE[c][1] and "charging=false" in CALL_CATALOGUE[c][1] and "OFF_RESERVED" in CALL_CATALOGUE[c][2] and "{blockers}" in CALL_CATALOGUE[c][18] for c in LANGUAGE_CODES))
def call_copy(language="zh"):
    code=(language or "").strip(); fallback=code not in LANGUAGE_CODES
    if fallback: code=DEFAULT_LANGUAGE
    return code, dict(zip(CALL_KEYS, CALL_CATALOGUE[code])), fallback


def face_catalogue():
    return {code: dict(zip(FACE_IDS, FACE_CATALOGUE[code]))
            for code in LANGUAGE_CODES}


def face_catalogue_closure():
    return (set(FACE_CATALOGUE) == set(LANGUAGE_CODES)
            and len(FACE_IDS) == 34
            and len(set(FACE_IDS)) == 34
            and all(len(FACE_CATALOGUE[c]) == 34
                    and all(isinstance(v, str) and v.strip()
                            for v in FACE_CATALOGUE[c])
                    for c in LANGUAGE_CODES))


def catalogue():
    return {code: dict(zip(MESSAGE_KEYS, CATALOGUE[code]))
            for code in LANGUAGE_CODES}


def catalogue_closure():
    return (set(CATALOGUE) == set(LANGUAGE_CODES)
            and all(len(CATALOGUE[c]) == len(MESSAGE_KEYS)
                    and all(isinstance(v, str) and v.strip()
                            for v in CATALOGUE[c])
                    for c in LANGUAGE_CODES))

FALLBACK = {
    "missing_translation": "named_fallback_to_default_en",
    "fallback_is_silent": False,
    "fallback_shows_language_label": True,
    "machine_translation_labelled": True,
}
EVIDENCE_RULES = {
    "original_evidence_preserved": True,
    "original_language_label_preserved": True,
    "translation_impersonates_original": False,
    "query_original_and_translated_parallel": True,
    "answer_in_user_language": True,
    "all_language_gateway": True,
    "weight_by_authority_and_speakers": True,
    "low_weight_language_keeps_entry": True,
}
FORBIDDEN = [
    "skin_adds_language_without_chair_ruling",
    "silent_fallback_hiding_missing_translation",
    "translation_presented_as_original_evidence",
    "drop_original_language_label",
    "answer_language_forced_to_source_language",
    "hardcoded_date_number_currency_format",
    "text_baked_into_skin_assets",
    "expose_bus_to_skin",
    "expose_membership_address_to_skin",
    "claim_i18n_contract_is_design_attached",
]
BLOCKERS = cockpit_skeleton.BLOCKERS + [
    "ai_face_design_pending_attach", "dialogue_engine_not_connected",
    "full_ui_copy_not_translated_yet",
]


def _closure():
    codes = LANGUAGE_CODES
    return (
        len(codes) == 12 and len(set(codes)) == 12
        and DEFAULT_LANGUAGE in codes
        and all(x["name"] and x["dir"] in ("ltr", "rtl")
                for x in LANGUAGES)
        and len(MESSAGE_KEYS) == len(set(MESSAGE_KEYS))
        and catalogue_closure()
        and face_catalogue_closure()
        and login_catalogue_closure()
        and forgot_catalogue_closure()
        and register_catalogue_closure()
        and verify_email_catalogue_closure()
        and teaching_catalogue_closure()
        and data_types_catalogue_closure()
        and membership_catalogue_closure()
        and settings_catalogue_closure()
        and privacy_catalogue_closure()
        and safety_catalogue_closure()
        and groups_catalogue_closure()
        and charts_catalogue_closure()
        and media_catalogue_closure()
        and appearance_catalogue_closure()
        and matrix_catalogue_closure()
        and call_catalogue_closure()
        and "camera_indicator" in MESSAGE_KEYS
        and "reserved_grey" in MESSAGE_KEYS
        and FALLBACK["fallback_is_silent"] is False
        and EVIDENCE_RULES["translation_impersonates_original"] is False)


def payload():
    return {
        "ok": True,
        "skeleton_only": True,
        "design_attached": False,
        "design": "holographic_jarvis_pending_attach",
        "deployed": False,
        "online": False,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
        "sample_data": True,
        "admin_superset_same_path": True,
        "centre": "brain",
        "centre_swappable": False,
        "languages": LANGUAGES,
        "language_total": len(LANGUAGES),
        "default_language": DEFAULT_LANGUAGE,
        "one_switch_button": True,
        "switch_in_general_settings": True,
        "message_keys": MESSAGE_KEYS,
        "message_key_total": len(MESSAGE_KEYS),
        "catalogue": catalogue(),
        "catalogue_entry_total": len(LANGUAGE_CODES) * len(MESSAGE_KEYS),
        "catalogue_complete_claim": catalogue_closure(),
        "face_ids": FACE_IDS,
        "face_label_total": len(FACE_IDS),
        "face_catalogue": face_catalogue(),
        "face_catalogue_entry_total":
            len(LANGUAGE_CODES) * len(FACE_IDS),
        "face_labels_complete_claim": face_catalogue_closure(),
        "login_keys": LOGIN_KEYS,
        "login_catalogue": login_catalogue(),
        "login_catalogue_entry_total":
            len(LANGUAGE_CODES) * len(LOGIN_KEYS),
        "login_copy_complete_claim": login_catalogue_closure(),
        "forgot_keys": FORGOT_KEYS,
        "forgot_catalogue": forgot_catalogue(),
        "forgot_catalogue_entry_total":
            len(LANGUAGE_CODES) * len(FORGOT_KEYS),
        "forgot_copy_complete_claim": forgot_catalogue_closure(),
        "register_keys": REGISTER_KEYS,
        "register_catalogue": register_catalogue(),
        "register_catalogue_entry_total":
            len(LANGUAGE_CODES) * len(REGISTER_KEYS),
        "register_copy_complete_claim": register_catalogue_closure(),
        "verify_email_keys": VERIFY_EMAIL_KEYS,
        "verify_email_catalogue": verify_email_catalogue(),
        "verify_email_catalogue_entry_total":
            len(LANGUAGE_CODES) * len(VERIFY_EMAIL_KEYS),
        "verify_email_copy_complete_claim":
            verify_email_catalogue_closure(),
        "teaching_keys": TEACHING_KEYS,
        "teaching_catalogue": teaching_catalogue(),
        "teaching_catalogue_entry_total":
            len(LANGUAGE_CODES) * len(TEACHING_KEYS),
        "teaching_copy_complete_claim":
            teaching_catalogue_closure(),
        "data_types_keys": DATA_TYPES_KEYS,
        "data_types_catalogue": data_types_catalogue(),
        "data_types_catalogue_entry_total":
            len(LANGUAGE_CODES) * len(DATA_TYPES_KEYS),
        "data_types_copy_complete_claim":
            data_types_catalogue_closure(),
        "membership_keys": MEMBERSHIP_KEYS,
        "membership_catalogue": membership_catalogue(),
        "membership_catalogue_entry_total":
            len(LANGUAGE_CODES) * len(MEMBERSHIP_KEYS),
        "membership_copy_complete_claim":
            membership_catalogue_closure(),
        "settings_keys": SETTINGS_KEYS,
        "settings_catalogue": settings_catalogue(),
        "settings_catalogue_entry_total":
            len(LANGUAGE_CODES) * len(SETTINGS_KEYS),
        "settings_copy_complete_claim": settings_catalogue_closure(),
        "privacy_keys": PRIVACY_KEYS,
        "privacy_catalogue": privacy_catalogue(),
        "privacy_catalogue_entry_total":
            len(LANGUAGE_CODES) * len(PRIVACY_KEYS),
        "privacy_copy_complete_claim": privacy_catalogue_closure(),
        "safety_keys": SAFETY_KEYS,
        "safety_catalogue": safety_catalogue(),
        "safety_catalogue_entry_total":
            len(LANGUAGE_CODES) * len(SAFETY_KEYS),
        "safety_copy_complete_claim": safety_catalogue_closure(),
        "groups_keys": GROUPS_KEYS,
        "groups_catalogue": groups_catalogue(),
        "groups_catalogue_entry_total":
            len(LANGUAGE_CODES) * len(GROUPS_KEYS),
        "groups_copy_complete_claim": groups_catalogue_closure(),
        "charts_keys": CHARTS_KEYS,
        "charts_catalogue": charts_catalogue(),
        "charts_catalogue_entry_total":
            len(LANGUAGE_CODES) * len(CHARTS_KEYS),
        "charts_copy_complete_claim": charts_catalogue_closure(),
        "media_keys": MEDIA_KEYS,
        "media_catalogue": media_catalogue(),
        "media_catalogue_entry_total": len(LANGUAGE_CODES)*len(MEDIA_KEYS),
        "media_copy_complete_claim": media_catalogue_closure(),
        "appearance_keys": APPEARANCE_KEYS,
        "appearance_catalogue": appearance_catalogue(),
        "appearance_catalogue_entry_total": len(LANGUAGE_CODES)*len(APPEARANCE_KEYS),
        "appearance_copy_complete_claim": appearance_catalogue_closure(),
        "matrix_keys": MATRIX_KEYS,
        "matrix_catalogue": matrix_catalogue(),
        "matrix_catalogue_entry_total": len(LANGUAGE_CODES)*len(MATRIX_KEYS),
        "matrix_copy_complete_claim": matrix_catalogue_closure(),
        "call_keys": CALL_KEYS,
        "call_catalogue": call_catalogue(),
        "call_catalogue_entry_total": len(LANGUAGE_CODES)*len(CALL_KEYS),
        "call_copy_complete_claim": call_catalogue_closure(),
        "page_bodies_translated": ["login", "forgot", "register",
                                   "verify_email", "teaching",
                                   "data_types", "membership",
                                   "settings", "privacy", "safety", "groups",
                                   "charts", "media", "appearance", "matrix", "call"],
        "full_ui_copy_translated": False,
        "fallback": FALLBACK,
        "evidence_rules": EVIDENCE_RULES,
        "chat_modes": skeleton_chat_mode.MODE_IDS,
        "reserved_grey": cockpit_skeleton.RESERVED,
        "reserved_grey_same_all_languages": True,
        "camera_indicator_translated_with_text": True,
        "html_lang_follows_user_language": True,
        "locale_formats_follow_language": True,
        "i18n_closure": _closure(),
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "dual_write": False,
        "bus_exposed": False,
        "membership_address_exposed": False,
        "forbidden": FORBIDDEN,
        "blockers": BLOCKERS,
    }


def _base():
    return {
        "applied": False,
        "executed": False,
        "design_attached": False,
        "deployed": False,
        "centre": "brain",
        "centre_swappable": False,
        "default_language": DEFAULT_LANGUAGE,
        "one_switch_button": True,
        "fallback_is_silent": False,
        "translation_impersonates_original": False,
        "original_language_label_preserved": True,
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "verdict": "待补",
        "blockers": BLOCKERS,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
    }


def preview(language="en", evidence_language="zh", chat_mode="text"):
    language = (language or "").strip()
    evidence_language = (evidence_language or "").strip()
    chat_mode = (chat_mode or "").strip()
    if language not in LANGUAGE_CODES:
        return dict(_base(), ok=False, error="unknown_language")
    if evidence_language not in LANGUAGE_CODES:
        return dict(_base(), ok=False, error="unknown_evidence_language")
    if chat_mode not in skeleton_chat_mode.MODE_IDS:
        return dict(_base(), ok=False, error="unknown_chat_mode")
    row = next(x for x in LANGUAGES if x["code"] == language)
    return dict(
        _base(), ok=True, state="i18n_settings_preview",
        language=language, language_name=row["name"], dir=row["dir"],
        html_lang=language,
        evidence_language=evidence_language,
        answer_language=language,
        query_terms_parallel=["original", "translated"],
        catalogue_complete=catalogue_closure(),
        messages=dict(zip(MESSAGE_KEYS, CATALOGUE[language])),
        face_labels=dict(zip(FACE_IDS, FACE_CATALOGUE[language])),
        face_labels_complete=face_catalogue_closure(),
        login_copy=dict(zip(LOGIN_KEYS, LOGIN_CATALOGUE[language])),
        login_copy_complete=login_catalogue_closure(),
        forgot_copy=dict(zip(FORGOT_KEYS, FORGOT_CATALOGUE[language])),
        forgot_copy_complete=forgot_catalogue_closure(),
        register_copy=dict(zip(REGISTER_KEYS, REGISTER_CATALOGUE[language])),
        register_copy_complete=register_catalogue_closure(),
        verify_email_copy=dict(zip(VERIFY_EMAIL_KEYS,
                                   VERIFY_EMAIL_CATALOGUE[language])),
        verify_email_copy_complete=verify_email_catalogue_closure(),
        teaching_copy=dict(zip(TEACHING_KEYS,
                               TEACHING_CATALOGUE[language])),
        teaching_copy_complete=teaching_catalogue_closure(),
        data_types_copy=dict(zip(DATA_TYPES_KEYS,
                                 DATA_TYPES_CATALOGUE[language])),
        data_types_copy_complete=data_types_catalogue_closure(),
        membership_copy=dict(zip(MEMBERSHIP_KEYS,
                                 MEMBERSHIP_CATALOGUE[language])),
        membership_copy_complete=membership_catalogue_closure(),
        settings_copy=dict(zip(SETTINGS_KEYS,
                               SETTINGS_CATALOGUE[language])),
        settings_copy_complete=settings_catalogue_closure(),
        privacy_copy=dict(zip(PRIVACY_KEYS,
                              PRIVACY_CATALOGUE[language])),
        privacy_copy_complete=privacy_catalogue_closure(),
        safety_copy=dict(zip(SAFETY_KEYS,
                             SAFETY_CATALOGUE[language])),
        safety_copy_complete=safety_catalogue_closure(),
        groups_copy=dict(zip(GROUPS_KEYS,
                             GROUPS_CATALOGUE[language])),
        groups_copy_complete=groups_catalogue_closure(),
        charts_copy=dict(zip(CHARTS_KEYS,
                             CHARTS_CATALOGUE[language])),
        charts_copy_complete=charts_catalogue_closure(),
        media_copy=dict(zip(MEDIA_KEYS, MEDIA_CATALOGUE[language])),
        media_copy_complete=media_catalogue_closure(),
        appearance_copy=dict(zip(APPEARANCE_KEYS, APPEARANCE_CATALOGUE[language])),
        appearance_copy_complete=appearance_catalogue_closure(),
        matrix_copy=dict(zip(MATRIX_KEYS, MATRIX_CATALOGUE[language])),
        matrix_copy_complete=matrix_catalogue_closure(),
        call_copy=dict(zip(CALL_KEYS, CALL_CATALOGUE[language])),
        call_copy_complete=call_catalogue_closure(),
        full_ui_copy_translated=False,
        missing_translation_fallback="named_fallback_to_default_en",
        chat_mode=chat_mode,
        # Language settings never open the camera and the mode
        # toggle is never camera consent.
        camera_state="closed",
        camera_indicator_slot_reserved=chat_mode == "ai_face",
        toggle_is_camera_consent=False,
    )
