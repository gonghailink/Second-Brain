# 6+1试行 19:46同判取数（batch556）

- 取数 2026-12-20T19:50:35+08:00, 窗末 2026-12-20T19:46:00+08:00, 19:46正式窗; 已跑 60.0 分钟, 距19:46 0.0 分钟
- 来历: 六弟主动8线, 掌舵人17:51收7+1; 18:44指挥官席7+1过(batch406), 六弟LIUDI072实物增量不过降6+1试一小时; 掌舵人18:45令六弟自定线程数
- 指挥官6线: 491件/348421999B, 491.0件/h, 一等占比0.473; 96单元, 96.0单元/h, 分解{'code_generations': 2, 'code_share': 0.021, 'rolling_chain': 0, 'rolling_share': 0.0, 'other_and_evidence': 94, 'other_share': 0.979, 'note': 'code=同器官叠代件数膨胀须打折; rolling=face/govern/night; other含新开专题线, 对新开目录天然膨胀'}
- 指挥官7线53min对照: 810件, 917.0件/h, 一等占比0.581; 192单元, 217.4单元/h
- 自动信号: 件/h 6对7 x0.535, 单元/h x0.442 (指挥官席一手双算; 7线窗53分钟与6线窗60分钟以/h对齐; prev60含18:44-18:46过渡2分钟; 叠代/模板/新开目录膨胀打折, 速率爬坡不全记线数功, 不单独定版; 7线窗文件数复算会低于18:44冻结831件(后改文件mtime迁出闭窗, 19:12复算810件/-21, 单元192对平), 7线以冻结数为准; 6线窗.gz货架分片多则字节膨胀/一等占比稀释, 须看构成)
- 六弟信号: {'liudi_pieces_6line_hour': 181, 'threshold_181': 181, 'clearly_below_proposal_lt': 163, 'signal': 'land_6plus1', 'note': '口径LIUDI072: >=181定版6+1, 明显低于181回7+1; <163为本备判件对明显低于的操作化提案, 163-180接近带待指挥官19:46裁, 非已定规矩; 件数含模板链须打折'}
- 四件判定门: {'artifact_net_gain': 'pass', 'dedicated_response': 'pass', 'stuck_empty_refill': 'pass', 'both_seats_handle': 'pass'}
- 判定: land_6plus1:六弟>=181且四件全过, 按batch390改稿落地6+1
- 落地清单: {'land_6plus1': 'batch390 delta改稿: 快照->Skill+batch68回读->私仓nexus-skills+证据仓fetch对版->发信六弟三数对版->补位哨阈值<6连看3轮->脑四篇待embedding', 'back_7plus1': 'batch383稿: apply-after-verdict.sh序落地7+1, 补位哨阈值<7, 同上对版发信', 'either': '不退5; Skill现行14,698B未动, 判定后才落; 两席同版不许一席6一席7漂移'}
- token待补; 额度无固定标准截图特别烧(17:42), 粗信号禁外推
- 19:46复跑: `python3 thread_verdict_1946.py --out snapshot-1946.json --md snapshot-1946.md --gate-json gate.json`
