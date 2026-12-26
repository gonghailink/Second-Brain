// doors-auto-acquire-evidence-v55 — 自动化获取升级第一百三十四片：一百三十二片证据快照
// 掌舵人 2026-12-25 16:09 设计律 + 指挥官 16:14 订正：现役农场加引擎管线
// 升级成总线触发、会员开关、偏差验收，增源只改队列。
// 本片只钉一百三十二片证据快照：逐片路径/字节/sha256/判定一处可查；
// sha 钉快照时点实查值（2026-12-25 19:34 CST 全实查，前一百三十片漂移0），漂移须刷新；
// 未实查恒 null 占位不垫数，null≠已核验≠通过。consumer-v55 第一百三十三片与并行新片未计入本轮一百三十二片，不双计。

// 默认关 fail-closed，不真跑、不抓取、不碰 D1、不点火。
// 证据快照≠自动化已跑通≠偏差已修复≠已送达≠闭环≠验收。
// delivered=false accepted=false price=null chainClosed=false local-unpushed

export interface AutoAcquirePieceEvidenceV55 {
  order: number; piece: string; path: string; bytes: number;
  sha256: string | null; verdict: string;
}
const P = 'src/lib/meaning-engine/doors-auto-acquire-';
export const AUTO_ACQUIRE_EVIDENCE_V55_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:34:41+08:00',
  code: 'liudi-auto-s1w151-1225',
  enabled: false, delivered: false, accepted: false, price: null, chainClosed: false,
  shaPlaceholderRule: 'sha256 钉快照时点实查值；漂移须刷新；未实查恒 null 占位不垫数，null≠已核验≠通过',
  pieces: [
    { order: 1, piece: 'queue', path: `${P}queue.ts`, bytes: 8273, sha256: '51111dbb46c149753a5113fbdeb18a10f06f43eb4b3b5460d70bab23b2fd6911', verdict: '队列登记模型，增源只改队列、合法门优先；登记≠抓取≠入仓' },
    { order: 2, piece: 'bus-trigger', path: `${P}bus-trigger.ts`, bytes: 10390, sha256: '08c044366b646a47cfc853490095f2c3e8a86fe179789a4d7e6b44a22f6e0188', verdict: '总线触发+会员开关+偏差验收建模，五闸 fail-closed；模型≠已真触发' },
    { order: 3, piece: 'deviation-ledger', path: `${P}deviation-ledger.ts`, bytes: 6210, sha256: '4e51ab7f9882cede858e66b032b5344941845bc5c22bea192e7a26c7f9f79930', verdict: '偏差清单台账，未销清零才过；台账≠偏差已修复' },
    { order: 4, piece: 'consumer', path: `${P}consumer.ts`, bytes: 8941, sha256: '78fc4e3dab2caf874c4e61e583faec0d756ae661daea2eefc774a7412a272c06', verdict: '四步消费口径串通，三开关默认全关；串通≠真抓取已跑' },
    { order: 5, piece: 'evidence', path: `${P}evidence.ts`, bytes: 3431, sha256: '806b92f16a2b038c381000134689e0437dceba329d2b8c84283aa3de18cb6b60', verdict: '四片证据快照；快照≠已跑通≠验收' },
    { order: 6, piece: 'gate-shape', path: `${P}gate-shape.ts`, bytes: 7222, sha256: '8ac62de08e9504fcd0a9618c0f94c82bc842394061da1558473bf306233d50b1', verdict: '门形识别只认显式信号，unknown 进偏差不可跑' },
    { order: 7, piece: 'parser-compat', path: `${P}parser-compat.ts`, bytes: 10108, sha256: 'd35cccfde1060634ba21099d6f34c560e9793876cf383d6316f000bef87e9136', verdict: '解析器新旧字段双读，坏行进偏差不吞、新旧冲突拒绝' },
    { order: 8, piece: 'schedule', path: `${P}schedule.ts`, bytes: 8313, sha256: 'ebe8d0c6dad2af6288c6702a81dca5c292a4c7774c3792b5296cfda564678519', verdict: '农场一天四跑+管线每日闹钟口径，漏跑合并欠一跑；口径≠已定时真跑' },
    { order: 9, piece: 'catalog-readback', path: `${P}catalog-readback.ts`, bytes: 10963, sha256: 'cf0ee6353be0dd4ae19a49b43746ec149dba0fe78ee5e21014159b1a86c3be18', verdict: '目录卡读回批量入仓，版本/sha/引用全等才入；模型≠已入仓' },
    { order: 10, piece: 'legal-gate', path: `${P}legal-gate.ts`, bytes: 11201, sha256: '6d08fa145145b1ca929bda751326aeeb8182f1bf09ac0abba5fcbbd2ae2d0b23', verdict: '合法门优先 official>licensed>public，许可未查挡下' },
    { order: 11, piece: 'queue-only-add', path: `${P}queue-only-add.ts`, bytes: 10261, sha256: 'a6201f4233d0ccf16745a77a545792c1c3ac422852ae3cc9bb68f0f5a902897a', verdict: '增源只改队列，手工逐源派单拒绝并记账' },
    { order: 12, piece: 'deviation-accept', path: `${P}deviation-accept.ts`, bytes: 9091, sha256: '30f366fc5c7f03a126d0589d2475b109a8dbd8cdef13116947733b38980713a1', verdict: '偏差验收状态机，指挥官逐项销、不自验，未闭合挡放行' },
    { order: 13, piece: 'bus-membership-wire', path: `${P}bus-membership-wire.ts`, bytes: 9251, sha256: 'ddfe705572bd8a0534e6512e492221b3bb613834b03e0bf6f6713ad03eabcd3d', verdict: '总线只发触发信封、会员唯一控制面写开关，用户=用户AI同一开关' },
    { order: 14, piece: 'farm-pipeline-wire', path: `${P}farm-pipeline-wire.ts`, bytes: 11713, sha256: 'aba628242c447aa9f4ef18bc5c18f753d325ebbc179fdb20c4dc71839a00aa88', verdict: '农场四跑推 GitHub 湖+管线每日 D1 五表口径；口径≠已真跑' },
    { order: 15, piece: 'five-lanes', path: `${P}five-lanes.ts`, bytes: 14721, sha256: '30522a687ddb0d45214cf4dcaa8109a77914c3af9218c27f8189e4e295eb240e', verdict: '现役五路分工+分道入池，派错路/越界交接进偏差' },
    { order: 16, piece: 'three-writes', path: `${P}three-writes.ts`, bytes: 8848, sha256: '61474a237cfa72406c50bb96d23a98ab0aaa8e384be3144f1cb03f262751d2c5', verdict: '新增源三写齐才算登记，先入账再点火；模型≠已真登记' },
    { order: 17, piece: 'unified-flow', path: `${P}unified-flow.ts`, bytes: 15476, sha256: '74bbb51093ccf00155559c2181b859edab793859cc9ebf3e17145622476091d1', verdict: '统一流程四阶段口径；口径≠已真跑' },
    { order: 18, piece: 'brain-ledger', path: `${P}brain-ledger.ts`, bytes: 10616, sha256: 'df9cf4cd8b4559a7cc63efe69117a4a1934735c5c310f34de22fb6db40dab67a', verdict: '大脑记账机器干活、台账先入账；记账≠已点火' },
    { order: 19, piece: 'consumer-v2', path: `${P}consumer-v2.ts`, bytes: 15752, sha256: '3506e48654d7652f77da021a90bf33284fefe2f990c856e94800e80852fe1c53', verdict: '消费口径二版串通十九片；串通≠真抓取已跑' },
    { order: 20, piece: 'evidence-v2', path: `${P}evidence-v2.ts`, bytes: 8409, sha256: '92beec219bd0a6d3a9076525a9a92ad9c0e2973565c69659ea01e6b529d8c48f', verdict: '十九片证据快照；快照≠已跑通≠验收' },
    { order: 21, piece: 'deviation-repair', path: `${P}deviation-repair.ts`, bytes: 10499, sha256: 'a192a3cd2d23502de2a7ac1bf8d9260d0c4839bd45dea5cb2b188a52a36bdfc1', verdict: '偏差三处修复证据槽口径，槽齐才 repair-ready；口径≠已真修复' },
    { order: 22, piece: 'queue-parser-v2', path: `${P}queue-parser-v2.ts`, bytes: 15930, sha256: '9359cc0f16e768b4fbdfc041a05cf0dc4c5f08030a48ee7b54d075beeae62bb1', verdict: '队列解析器兼容二版，版本钉+旧字段迁移留记录；模型≠队列已真迁二版' },
    { order: 23, piece: 'official-registry', path: `${P}official-registry.ts`, bytes: 12004, sha256: '70a4ba8977077a689ca1a8d9ee26298b81c59759581e7a49d48c4692c37548ba', verdict: '官方门登记四件齐口径；口径≠官方门已真登记' },
    { order: 24, piece: 'disconnected-reconnect', path: `${P}disconnected-reconnect.ts`, bytes: 12034, sha256: 'ef2e0dac3fc152c4ce99ac00e3cf4dc0b2fc04c2bdfb1724f85865a7384d30a2', verdict: '断连待补重连三件齐口径；口径≠断连已真修复≠已探活' },
    { order: 25, piece: 'consumer-v3', path: `${P}consumer-v3.ts`, bytes: 13264, sha256: 'cc2988448db61640a355e78eb647c574b779a3abd832659ddba1ec7a92df4a7c', verdict: '消费口径三版串通二十四片，逐片偏差点名、空不通过；串通≠真抓取已跑' },
    { order: 26, piece: 'evidence-v3', path: `${P}evidence-v3.ts`, bytes: 10099, sha256: '2f58a370bc369d4a1c67f92bc05e4f3f74d94db3788444754e461cace262b9ff', verdict: '二十五片证据快照；快照≠已跑通≠验收' },
    { order: 27, piece: 'alarm-routine', path: `${P}alarm-routine.ts`, bytes: 9388, sha256: 'd706ce1e83c41d522937543d991889bf246692002972806baeaeed78ae56abba', verdict: '闹钟响铃口径，漏跑合并一铃、确认须证据；口径≠已真设定时跑通' },
    { order: 28, piece: 'queue-health', path: `${P}queue-health.ts`, bytes: 9524, sha256: 'cef4e9bbc35cb3d1625a83d3e4a6d3431d6a8da8d9cee62f5ed8280b3eb9d390', verdict: '队列健康口径，积压/偏差率/停摆逐项点名、空不健康；口径≠队列已真健康' },
    { order: 29, piece: 'deviation-dashboard', path: `${P}deviation-dashboard.ts`, bytes: 8229, sha256: 'c82b06cfc58f82cb4486763aeed570f6bce548e3ada947ae62f73e70cf64700f', verdict: '偏差看板口径，三处分类/最老未销/闭合率、空不通过；看板≠偏差已修复' },
    { order: 30, piece: 'consumer-v4', path: `${P}consumer-v4.ts`, bytes: 11473, sha256: '578a90abdf5ef7e353d3ef72034909b7424dc2ddf50f7307ca2a8000bacfea52', verdict: '消费口径四版登记二十九片；串通≠真抓取已跑' },
    { order: 31, piece: 'evidence-v4', path: `${P}evidence-v4.ts`, bytes: 11358, sha256: '277c9bd4c12b707177f2c6b67add9e742aeb220ae98b348cab27f3879478daae', verdict: '三十片证据快照；快照≠已跑通≠验收' },
    { order: 32, piece: 'source-retire', path: `${P}source-retire.ts`, bytes: 12416, sha256: '57864749f1c21653db1194881be8d29e219287ca0f7e8dafbe1ba26a7ad93c3b', verdict: '源退役口径，停队列/关开关/留账不删；口径≠已真退役' },
    { order: 33, piece: 'consumer-v5', path: `${P}consumer-v5.ts`, bytes: 10750, sha256: 'c509cb3d7ea9bd0ffbac2862fdf0bc8094d3da1f4749acde7f2603e0da698de3', verdict: '消费口径五版登记三十二片；串通≠真抓取已跑' },
    { order: 34, piece: 'evidence-v5', path: `${P}evidence-v5.ts`, bytes: 11871, sha256: 'b56b40da9bb1743d8c1dafe28e2aaab9191c88628787caa373ea1fe4e6920c0f', verdict: '三十二片证据快照；快照≠已跑通≠验收' },
    { order: 35, piece: 'consumer-v6', path: `${P}consumer-v6.ts`, bytes: 9962, sha256: '534e2e1b45671c4bcda2b0ceb74eedd52c18f55d9f9e90639876455e0e0e123e', verdict: '消费口径六版登记三十四片；串通≠真抓取已跑' },
    { order: 36, piece: 'evidence-v6', path: `${P}evidence-v6.ts`, bytes: 12332, sha256: '63758633be952a798c87dba137affb1de18e3bd25be8f77627b08bdfaa66fa19', verdict: '三十四片证据快照；快照≠已跑通≠验收' },
    { order: 37, piece: 'consumer-v7', path: `${P}consumer-v7.ts`, bytes: 10041, sha256: 'dcfadcf937910ce29a336b00253dba5a42a37191f929c3eebcf69498b64714d0', verdict: '消费口径七版登记三十六片；串通≠真抓取已跑' },
    { order: 38, piece: 'evidence-v7', path: `${P}evidence-v7.ts`, bytes: 12837, sha256: '2d34ebf74f3c6e3a67593ac49b5dd5779da780fa9d06e3d2152a205660b76cc3', verdict: '三十六片证据快照；快照≠已跑通≠验收' },
    { order: 39, piece: 'consumer-v8', path: `${P}consumer-v8.ts`, bytes: 10100, sha256: '3e93d3aca2ed9f6d99a70a4b943fd8ccf8dbf5416dbfec8389dc3bbb884eced1', verdict: '消费口径八版登记三十八片；串通≠真抓取已跑' },
    { order: 40, piece: 'evidence-v8', path: `${P}evidence-v8.ts`, bytes: 13295, sha256: 'e49524b79b75fe5f753415d16e1979d897ddd387b3caf852a856530a0f82d017', verdict: '三十八片证据快照；快照≠已跑通≠验收' },
    { order: 41, piece: 'consumer-v9', path: `${P}consumer-v9.ts`, bytes: 10116, sha256: 'f3b91ea06f1f474acabc2f6024f2ebc5d46856316314eea4d9d6fb9424c80ca7', verdict: '消费口径九版登记四十片；串通≠真抓取已跑' },
    { order: 42, piece: 'evidence-v9', path: `${P}evidence-v9.ts`, bytes: 13750, sha256: 'c9197f3776bddec75d3209898a046899b28aec017ab29b22befa9a95802837fa', verdict: '四十片证据快照；快照≠已跑通≠验收' },
    { order: 43, piece: 'consumer-v10', path: `${P}consumer-v10.ts`, bytes: 10188, sha256: '32b2e941d692048d1e422d4135ea899ac7f49aa0c97b9bdf5f81d825330a77e9', verdict: '消费口径十版登记四十二片；串通≠真抓取已跑' },
    { order: 44, piece: 'evidence-v10', path: `${P}evidence-v10.ts`, bytes: 14230, sha256: '87ac0b337ee1424176b68e4166c3071c98f9fa1fb47e0f188024d4a92fa722d3', verdict: '四十二片证据快照；快照≠已跑通≠验收' },
    { order: 45, piece: 'consumer-v11', path: `${P}consumer-v11.ts`, bytes: 10303, sha256: '59c989c4f80f032d85d562b1ebfa444b7cb3ffa68b783ce1f66d86431e27ea30', verdict: '消费口径十一版登记四十四片；串通≠真抓取已跑' },
    { order: 46, piece: 'evidence-v11', path: `${P}evidence-v11.ts`, bytes: 14695, sha256: '00eaa00d98a6d69dd1ca58981207750cdd4173755eeabb0897ed1ef61dad8274', verdict: '四十四片证据快照；快照≠已跑通≠验收' },
    { order: 47, piece: 'consumer-v12', path: `${P}consumer-v12.ts`, bytes: 10374, sha256: 'a725e66840f129f8331640a301b8481b15fcb7c316c0538634f95db2ed4ae45f', verdict: '消费口径十二版登记四十六片；串通≠真抓取已跑' },
    { order: 48, piece: 'evidence-v12', path: `${P}evidence-v12.ts`, bytes: 15297, sha256: '71ed04a31665241774865e14c35fe441a0c1c68e69f9b1ab55217cebadd517ab', verdict: '四十六片证据快照；快照≠已跑通≠验收' },
    { order: 49, piece: 'consumer-v13', path: `${P}consumer-v13.ts`, bytes: 10399, sha256: '204f92faf23b4978df8417ab1deab312aedfca4e095b7abade7d602e3576e164', verdict: '消费口径十三版登记四十八片；串通≠真抓取已跑' },
    { order: 50, piece: 'evidence-v13', path: `${P}evidence-v13.ts`, bytes: 15762, sha256: '1395fd92f4241f82e0741450a2e580f6385b0a3b9512b1d6ca9c14604e8eea73', verdict: '四十八片证据快照；快照≠已跑通≠验收' },
    { order: 51, piece: 'consumer-v14', path: `${P}consumer-v14.ts`, bytes: 10395, sha256: 'efb0758584879e4393190195e9a2d51698aca3d13e85af53ea60c76227ce42fd', verdict: '消费口径十四版登记五十片；串通≠真抓取已跑' },
    { order: 52, piece: 'evidence-v14', path: `${P}evidence-v14.ts`, bytes: 16224, sha256: '88277dbd315defac80223a7e29424c100d0a4ad4552f830f44332b892950a998', verdict: '五十片证据快照；快照≠已跑通≠验收' },
    { order: 53, piece: 'consumer-v15', path: `${P}consumer-v15.ts`, bytes: 10404, sha256: 'f0ae5e783a91665b7b400141af50ed981da3b243beb736322859bbd039468ee9', verdict: '消费口径十五版登记五十二片；串通≠真抓取已跑' },
    { order: 54, piece: 'evidence-v15', path: `${P}evidence-v15.ts`, bytes: 16480, sha256: '68522f8be3c0dab7004c2ae1b8628fbcf399fdfe6c28405b9eb1834de4fa78d5', verdict: '五十二片证据快照；快照≠已跑通≠验收' },
    { order: 55, piece: 'consumer-v16', path: `${P}consumer-v16.ts`, bytes: 10413, sha256: 'c537efacc6154cf4827717ed904a510c1646df4b448ef67a51057d6a61337fd3', verdict: '消费口径十六版登记五十四片；串通≠真抓取已跑' },
    { order: 56, piece: 'evidence-v16', path: `${P}evidence-v16.ts`, bytes: 16948, sha256: '326d87ab83fd6d2124ffda591092efe9966447247ebf15c9a3bb88076fa71aa8', verdict: '五十四片证据快照；快照≠已跑通≠验收' },
    { order: 57, piece: 'consumer-v17', path: `${P}consumer-v17.ts`, bytes: 10413, sha256: '62d640fe58916866038c4cc044250c0645f976c71ef3775070e73a92c3dd1b8c', verdict: '消费口径十七版登记五十六片；串通≠真抓取已跑' },
    { order: 58, piece: 'evidence-v17', path: `${P}evidence-v17.ts`, bytes: 17416, sha256: '2a9fbcfb6b43d89eabf020755b22f574454da9d21a238a0c84a7ff45e6f6e065', verdict: '五十六片证据快照；快照≠已跑通≠验收' },
    { order: 59, piece: 'consumer-v18', path: `${P}consumer-v18.ts`, bytes: 10413, sha256: 'b0823613133d36099262cdf8c34bdd360671e3ad0233c71f7aa8898c8c94c57d', verdict: '消费口径十八版登记五十八片；串通≠真抓取已跑' },
    { order: 60, piece: 'evidence-v18', path: `${P}evidence-v18.ts`, bytes: 17881, sha256: '633026af17506921638a6078e8d180c2118c2fa71eafbfd24d4937ef994f89d6', verdict: '五十八片证据快照；快照≠已跑通≠验收' },
    { order: 61, piece: 'consumer-v19', path: `${P}consumer-v19.ts`, bytes: 10395, sha256: '14c4a596467b7c0cb138eafff2de7d04fd0187ad2b324592aa40bfc4fe890f84', verdict: '消费口径十九版登记六十片；串通≠真抓取已跑' },
    { order: 62, piece: 'evidence-v19', path: `${P}evidence-v19.ts`, bytes: 18343, sha256: 'be79e06ecae46bbda8411e2ecebf049ed50849ca4d8ccd0729aca17192181f92', verdict: '六十片证据快照；快照≠已跑通≠验收' },
    { order: 63, piece: 'consumer-v20', path: `${P}consumer-v20.ts`, bytes: 10404, sha256: '2a836e3416300e6d532ab36477d95a87a2a41265d22260f8a5fb1b0b4b3ad7fd', verdict: '消费口径二十版登记六十二片；串通≠真抓取已跑' },
    { order: 64, piece: 'evidence-v20', path: `${P}evidence-v20.ts`, bytes: 18814, sha256: '6c128f93645f79e46749edd5b7ebb3cc7697835337690086da1abdded4a64356', verdict: '六十二片证据快照；快照≠已跑通≠验收' },
    { order: 65, piece: 'consumer-v21', path: `${P}consumer-v21.ts`, bytes: 10413, sha256: 'aef66f2a32f3a07287f92628b195575c85f350e1226ccc579c831b8619ace2cf', verdict: '消费口径二十一版登记六十四片；串通≠真抓取已跑' },
    { order: 66, piece: 'evidence-v21', path: `${P}evidence-v21.ts`, bytes: 19282, sha256: '43ad1879097791ae0aaaa598a7fd97dc167e4d5994fb98b411555139db999d8c', verdict: '六十四片证据快照；快照≠已跑通≠验收' },
    { order: 67, piece: 'consumer-v22', path: `${P}consumer-v22.ts`, bytes: 10416, sha256: 'ef0a426e5a325544762c1df5d4bba8c542fc0d45a9a48fd9b821a05620e7b291', verdict: '消费口径二十二版登记六十六片；串通≠真抓取已跑' },
    { order: 68, piece: 'evidence-v22', path: `${P}evidence-v22.ts`, bytes: 19753, sha256: '92900341f9128a8030b65b4f5cd946d4c52507a8d43034fcefe87a176a722f77', verdict: '六十六片证据快照；快照≠已跑通≠验收' },
    { order: 69, piece: 'consumer-v23', path: `${P}consumer-v23.ts`, bytes: 10419, sha256: '556d81186704be57d1a23c2a099478a40103b044571a58783d987c98e7fc4ddc', verdict: '消费口径二十三版登记六十八片；串通≠真抓取已跑' },
    { order: 70, piece: 'evidence-v23', path: `${P}evidence-v23.ts`, bytes: 20221, sha256: '969d1b95075ccad4f39da199b7b08e3c944e7b4b5a05a0ae11d3e65a45d6c148', verdict: '六十八片证据快照；快照≠已跑通≠验收' },
    { order: 71, piece: 'consumer-v24', path: `${P}consumer-v24.ts`, bytes: 10401, sha256: '62ac0f8a49d8c68edc3e7cb4f4d7980103368b1f6c83211acfffb63f96a9fdd6', verdict: '消费口径二十四版登记七十片；串通≠真抓取已跑' },
    { order: 72, piece: 'evidence-v24', path: `${P}evidence-v24.ts`, bytes: 20686, sha256: '9a4b6ea9497a7f6c3e75d7471914f419192ab8cc32cc19bf13b857ade7f52bce', verdict: '七十片证据快照；快照≠已跑通≠验收' },
    { order: 73, piece: 'consumer-v25', path: `${P}consumer-v25.ts`, bytes: 10410, sha256: '6209ca3fc7f45e625bb4f0821b9b610169f7ff46d623b15949303903eba75f03', verdict: '消费口径二十五版登记七十二片；串通≠真抓取已跑' },
    { order: 74, piece: 'evidence-v25', path: `${P}evidence-v25.ts`, bytes: 21160, sha256: 'd5d73c5bf2fa5a62264d46d471c8cc36454c5f0b5ec96277bd923315282f4dbf', verdict: '七十二片证据快照；快照≠已跑通≠验收' },
    { order: 75, piece: 'consumer-v26', path: `${P}consumer-v26.ts`, bytes: 10419, sha256: '783ed85754601fe9895b743f70bb5f2fd30d3e7995421fc7d7ef1dc898291076', verdict: '消费口径二十六版登记七十四片；串通≠真抓取已跑' },
    { order: 76, piece: 'evidence-v26', path: `${P}evidence-v26.ts`, bytes: 21631, sha256: '004dcaae0a507e261c88b98475d2404d7faee81960a5a7ff517b6c8804950f83', verdict: '七十四片证据快照；快照≠已跑通≠验收' },
    { order: 77, piece: 'consumer-v27', path: `${P}consumer-v27.ts`, bytes: 10419, sha256: 'eab5cd3ac3571fa4585e4beb0f4733bdfd4cc7e6bbff93362e5113bb9bf0659a', verdict: '消费口径二十七版登记七十六片；串通≠真抓取已跑' },
    { order: 78, piece: 'evidence-v27', path: `${P}evidence-v27.ts`, bytes: 22102, sha256: 'e4c4d7bbd45374415320e31e2dcbfb18b335338c4e168135a5e4267017ee0f7a', verdict: '七十六片证据快照；快照≠已跑通≠验收' },
    { order: 79, piece: 'consumer-v28', path: `${P}consumer-v28.ts`, bytes: 10419, sha256: '642d0b12f2515866a4849aad2df0706d737365f54cb070cc271d8787f9999420', verdict: '消费口径二十八版登记七十八片；串通≠真抓取已跑' },
    { order: 80, piece: 'evidence-v28', path: `${P}evidence-v28.ts`, bytes: 22570, sha256: 'babccead0a3f23bd4a449765a9f0daee2616a6b710f2cc9cfbe0e57a674f9228', verdict: '七十八片证据快照；快照≠已跑通≠验收' },
    { order: 81, piece: 'consumer-v29', path: `${P}consumer-v29.ts`, bytes: 10401, sha256: '6c59c469ed099f2d1ac05a7d1f4170195402bc4797e6107ddf3eb2431f9123c2', verdict: '消费口径二十九版登记八十片；串通≠真抓取已跑' },
    { order: 82, piece: 'evidence-v29', path: `${P}evidence-v29.ts`, bytes: 23035, sha256: '6a27648ca046a7368597a1fed73039c485587f6142fcc654946cbe975552090e', verdict: '八十片证据快照；快照≠已跑通≠验收' },
    { order: 83, piece: 'consumer-v30', path: `${P}consumer-v30.ts`, bytes: 10411, sha256: 'c4e6c17e6ac76a90ab32dc4899a5efbcd764add19e0dce17aa5740a0f8e8c3f6', verdict: '消费口径三十版登记八十二片；串通≠真抓取已跑' },
    { order: 84, piece: 'evidence-v30', path: `${P}evidence-v30.ts`, bytes: 23511, sha256: '62173156617ff8ad94817d694ab9dda0bb9c7e94f9fa064713c51342191eaf7d', verdict: '八十二片证据快照；快照≠已跑通≠验收' },
    { order: 85, piece: 'consumer-v31', path: `${P}consumer-v31.ts`, bytes: 10417, sha256: 'fbb26f73189a0a0c980de0b2963e70e05559a32a743b0292648365cc1edc0e6d', verdict: '消费口径三十一版登记八十四片；串通≠真抓取已跑' },
    { order: 86, piece: 'evidence-v31', path: `${P}evidence-v31.ts`, bytes: 23979, sha256: '40b3292b7db38b9b1d48020267713cb818b8663b9b979883f9ded9364ca9ee69', verdict: '八十四片证据快照；快照≠已跑通≠验收' },
    { order: 87, piece: 'consumer-v32', path: `${P}consumer-v32.ts`, bytes: 10417, sha256: '5ea3970fee711145a8da1069a658bdd0ed9e0424db9808b4242e189ef1a1ae80', verdict: '消费口径三十二版登记八十六片；串通≠真抓取已跑' },
    { order: 88, piece: 'evidence-v32', path: `${P}evidence-v32.ts`, bytes: 24450, sha256: 'b09fd48b683974d0c3704c94d5160eac8a905e8714a72001da7e8da7e352cca2', verdict: '八十六片证据快照；快照≠已跑通≠验收' },
    { order: 89, piece: 'consumer-v33', path: `${P}consumer-v33.ts`, bytes: 10420, sha256: '76713a352a41b56ec8ed852450ab7f0a182e60fdfb8e4f314dae655f8792adfc', verdict: '消费口径三十三版登记八十八片；串通≠真抓取已跑' },
    { order: 90, piece: 'evidence-v33', path: `${P}evidence-v33.ts`, bytes: 24918, sha256: '237123473cbc307740f18e85e0998ca86e9e27f35a433f05b900aab623d921fe', verdict: '八十八片证据快照；快照≠已跑通≠验收' },
    { order: 91, piece: 'consumer-v34', path: `${P}consumer-v34.ts`, bytes: 10402, sha256: 'ad0a71c3d7cdba4f1c436907bb67a31f9459d94984165f31566ca639f526b422', verdict: '消费口径三十四版登记九十片；串通≠真抓取已跑' },
    { order: 92, piece: 'evidence-v34', path: `${P}evidence-v34.ts`, bytes: 25383, sha256: '7b38a1526cc12c369f6bd139b576c4a75abfa41755b85a90075126a4c34f979f', verdict: '九十片证据快照；快照≠已跑通≠验收' },
    { order: 93, piece: 'consumer-v35', path: `${P}consumer-v35.ts`, bytes: 10411, sha256: 'f8689910d5ef00b6a032d70a20316eab57811af424610713d1afcee3c95e5598', verdict: '消费口径三十五版登记九十二片；串通≠真抓取已跑' },
    { order: 94, piece: 'evidence-v35', path: `${P}evidence-v35.ts`, bytes: 25857, sha256: 'a718d053de727905ff1a4b643051b224cf8e6e3a9c0c6baa433e70d765ff7b77', verdict: '九十二片证据快照；快照≠已跑通≠验收' },
    { order: 95, piece: 'consumer-v36', path: `${P}consumer-v36.ts`, bytes: 10420, sha256: '87e493e1f716f2f1a4cb3efce25abec7dac52a6b4a6168508ff8e588534e9b40', verdict: '消费口径三十六版登记九十四片；串通≠真抓取已跑' },
    { order: 96, piece: 'evidence-v36', path: `${P}evidence-v36.ts`, bytes: 26328, sha256: 'e84336128edaed56fc09fde5b00cc3c9303d49da7c9e7ca81c8e46a908eedd50', verdict: '九十四片证据快照；快照≠已跑通≠验收' },
    { order: 97, piece: 'consumer-v37', path: `${P}consumer-v37.ts`, bytes: 10420, sha256: '6b4d161e41cf902f669edaa44fb677471e4c971675d65998c71b16893aeb507e', verdict: '消费口径三十七版登记九十六片；串通≠真抓取已跑' },
    { order: 98, piece: 'evidence-v37', path: `${P}evidence-v37.ts`, bytes: 26799, sha256: '6031217a6a0d232014c18ac4d7e40bb51826b768fcab43780624b176dd386c8f', verdict: '九十六片证据快照；快照≠已跑通≠验收' },
    { order: 99, piece: 'consumer-v38', path: `${P}consumer-v38.ts`, bytes: 10420, sha256: '6fbd6665a72d76cfd32a6f4710a32fbac2733361d43c02f2c7f8fd1860e8ca02', verdict: '消费口径三十八版登记九十八片；串通≠真抓取已跑' },
    { order: 100, piece: 'evidence-v38', path: `${P}evidence-v38.ts`, bytes: 27267, sha256: '9efd5b070668372a059086920dabc66c34521d9ebc27e22c83c8f9c6d253a732', verdict: '九十八片证据快照；快照≠已跑通≠验收' },
    { order: 101, piece: 'consumer-v39', path: `${P}consumer-v39.ts`, bytes: 10413, sha256: 'fd183e70c91b0e28c002c8fcc3cd03c7390fd79cb0ae6780e99206d25bfece79', verdict: '消费口径三十九版登记一百片；串通≠真抓取已跑' },
    { order: 102, piece: 'evidence-v39', path: `${P}evidence-v39.ts`, bytes: 27764, sha256: '82fceb37fa24f09c3b0a7b4907e015311e41a9c18a45b779455ba51ada424404', verdict: '一百片证据快照；快照≠已跑通≠验收' },
    { order: 103, piece: 'consumer-v40', path: `${P}consumer-v40.ts`, bytes: 10444, sha256: 'b4ba3b856713fe9ebe5b4801389fedd0c0bf334682f53a92ca78d2315d5e5700', verdict: '消费口径四十版登记一百零二片；串通≠真抓取已跑' },
    { order: 104, piece: 'evidence-v40', path: `${P}evidence-v40.ts`, bytes: 28246, sha256: 'fca5d54bdb4e8b72785d79c2e9869883c2c933a3b70eacb5e5771b290d68a613', verdict: '一百零二片证据快照；快照≠已跑通≠验收' },
    { order: 105, piece: 'consumer-v41', path: `${P}consumer-v41.ts`, bytes: 10459, sha256: '905f18ceddf4596edeb059fdbc35fa51ed3be92c0072c0d00c72c25d796cb0bd', verdict: '消费口径四十一版登记一百零四片；串通≠真抓取已跑' },
    { order: 106, piece: 'evidence-v41', path: `${P}evidence-v41.ts`, bytes: 28728, sha256: '67158b273c9ca36fecc595ab5d421de4be849037e9a7ace26ad143da07b75528', verdict: '一百零四片证据快照；快照≠已跑通≠验收' },
    { order: 107, piece: 'consumer-v42', path: `${P}consumer-v42.ts`, bytes: 10459, sha256: 'afe7863f43c7473befea1e727ea1a11d36ceb84c2b3f8bfabb810fa89886d78b', verdict: '消费口径四十二版登记一百零六片；串通≠真抓取已跑' },
    { order: 108, piece: 'evidence-v42', path: `${P}evidence-v42.ts`, bytes: 29207, sha256: 'cb5f01ebb0bf22729be067be94bde1af7dd35588cafda0891351e997bb07ae41', verdict: '一百零六片证据快照；快照≠已跑通≠验收' },
    { order: 109, piece: 'consumer-v43', path: `${P}consumer-v43.ts`, bytes: 10462, sha256: 'b8ae89cbf727810fabb9dc8571f6df0c0882c2d033da157f17ec78d305d48660', verdict: '消费口径四十三版登记一百零八片；串通≠真抓取已跑' },
    { order: 110, piece: 'evidence-v43', path: `${P}evidence-v43.ts`, bytes: 29686, sha256: '64f0a5e20426e2c21a7665f2d568cff8e7d121a7817212b440006dbea712e6d7', verdict: '一百零八片证据快照；快照≠已跑通≠验收' },
    { order: 111, piece: 'consumer-v44', path: `${P}consumer-v44.ts`, bytes: 10468, sha256: '9687a5d72b1f1b92c2f84c60144394afac27ee443029351ffb3247bd89ef4a2e', verdict: '消费口径四十四版登记一百一十片；串通≠真抓取已跑' },
    { order: 112, piece: 'evidence-v44', path: `${P}evidence-v44.ts`, bytes: 30171, sha256: 'd0c15ab008ec8460b6eb609ae5cd916cc53fd59804c03adca0fdd864a9330912', verdict: '一百一十片证据快照；快照≠已跑通≠验收' },
    { order: 113, piece: 'consumer-v45', path: `${P}consumer-v45.ts`, bytes: 10489, sha256: 'ed089c215e8084c82362c8466e187ab51d19667ca0bd43826170753d0367adb0', verdict: '消费口径四十五版登记一百一十二片；串通≠真抓取已跑' },
    { order: 114, piece: 'evidence-v45', path: `${P}evidence-v45.ts`, bytes: 30659, sha256: '6a309fda93ab113a63327e0fc2c156557d1bdc28fc06045184e57a7087028215', verdict: '一百一十二片证据快照；快照≠已跑通≠验收' },
    { order: 115, piece: 'consumer-v46', path: `${P}consumer-v46.ts`, bytes: 10498, sha256: 'e0b7214cb6267ad69c16c67fae2a11ed6cab72d12653d3ddffacacc4cb8b054a', verdict: '消费口径四十六版登记一百一十四片；串通≠真抓取已跑' },
    { order: 116, piece: 'evidence-v46', path: `${P}evidence-v46.ts`, bytes: 31147, sha256: 'bff2fba5914c9701887cd3f9318260a99cf394f2a10fa04159d5e268489803d5', verdict: '一百一十四片证据快照；快照≠已跑通≠验收' },
    { order: 117, piece: 'consumer-v47', path: `${P}consumer-v47.ts`, bytes: 10498, sha256: '7ff59cdea54a5322560856cd5ce87c65fa275debecbfc8f5d8e0671eea891243', verdict: '消费口径四十七版登记一百一十六片；串通≠真抓取已跑' },
    { order: 118, piece: 'evidence-v47', path: `${P}evidence-v47.ts`, bytes: 31632, sha256: 'dfed4a982506f03775aa93800ee45d83302554efa3a11db36fa2dc6c8c57a8bb', verdict: '一百一十六片证据快照；快照≠已跑通≠验收' },
    { order: 119, piece: 'consumer-v48', path: `${P}consumer-v48.ts`, bytes: 10498, sha256: '63ff728d9ab25070402727df70d89838005cac63415a49cf3fef9a7e6ea691f4', verdict: '消费口径四十八版登记一百一十八片；串通≠真抓取已跑' },
    { order: 120, piece: 'evidence-v48', path: `${P}evidence-v48.ts`, bytes: 32114, sha256: '9981240a0b70f9577fd53657e685ff954c2235df4386ca8882c65e726662e78c', verdict: '一百一十八片证据快照；快照≠已跑通≠验收' },
    { order: 121, piece: 'consumer-v49', path: `${P}consumer-v49.ts`, bytes: 10480, sha256: '10a97c0771e151a5bd4cdd96e59f18c425954042c92f8d4295f02400cbf1e561', verdict: '消费口径四十九版登记一百二十片；串通≠真抓取已跑' },
    { order: 122, piece: 'evidence-v49', path: `${P}evidence-v49.ts`, bytes: 32593, sha256: '0a0ed7362e5cc459c8c69c7db0f319e288ac8f4cc9d623dd262de502b210abb5', verdict: '一百二十片证据快照；快照≠已跑通≠验收' },
    { order: 123, piece: 'consumer-v50', path: `${P}consumer-v50.ts`, bytes: 10489, sha256: '043eb1d015739a2a2de2b191a8a94c13e32160ebd8eecc22cd866f4e8af9f41d', verdict: '消费口径五十版登记一百二十二片；串通≠真抓取已跑' },
    { order: 124, piece: 'evidence-v50', path: `${P}evidence-v50.ts`, bytes: 33078, sha256: 'f6ddeaed10c8b9f06396b6c0569c03665883d06eb80ced266628fb9cd3198d81', verdict: '一百二十二片证据快照；快照≠已跑通≠验收' },
    { order: 125, piece: 'consumer-v51', path: `${P}consumer-v51.ts`, bytes: 10495, sha256: '34022d1adf97e0e80ad4f9a77653d57e94deb3535b41406853cb363798c3943d', verdict: '消费口径五十一版登记一百二十四片；串通≠真抓取已跑' },
    { order: 126, piece: 'evidence-v51', path: `${P}evidence-v51.ts`, bytes: 33563, sha256: '215dee6800244a68083daa00dbb6d2b35fb195f7c7f84fab3eb96ba3c0cedf03', verdict: '一百二十四片证据快照；快照≠已跑通≠验收' },
    { order: 127, piece: 'consumer-v52', path: `${P}consumer-v52.ts`, bytes: 10495, sha256: 'cb83f1be53475cde500bb9a6e1b76780f6d06d2a77d2ca4091623a6f88ec45b9', verdict: '消费口径五十二版登记一百二十六片；串通≠真抓取已跑' },
    { order: 128, piece: 'evidence-v52', path: `${P}evidence-v52.ts`, bytes: 34048, sha256: 'bdb3af261ba5545b0811b092bf4a8f5d1edad660c49bf60cbab896c099578dfd', verdict: '一百二十六片证据快照；快照≠已跑通≠验收' },
    { order: 129, piece: 'consumer-v53', path: `${P}consumer-v53.ts`, bytes: 10498, sha256: 'c53484ae6a23eb5fa591998d03234374af44850082d7a0637d0dd726197ebccf', verdict: '消费口径五十三版登记一百二十八片；串通≠真抓取已跑' },
    { order: 130, piece: 'evidence-v53', path: `${P}evidence-v53.ts`, bytes: 34530, sha256: '7fca25247500509fa957244969769daafc162579793a492f08b89a922e42987d', verdict: '一百二十八片证据快照；快照≠已跑通≠验收' },
    { order: 131, piece: 'consumer-v54', path: `${P}consumer-v54.ts`, bytes: 10480, sha256: '2c240a6c7d00ab4821392342b0728de6f2744d7737adcaee38a679fa5589bfa7', verdict: '消费口径五十四版登记一百三十片；串通≠真抓取已跑' },
    { order: 132, piece: 'evidence-v54', path: `${P}evidence-v54.ts`, bytes: 35009, sha256: 'bc089706d605566bbe2c34b02ef5ca4b51860552934c4acc8a35787b4fdd56ed', verdict: '一百三十片证据快照；快照≠已跑通≠验收' },
  ] as AutoAcquirePieceEvidenceV55[],
  totalBytes: 2022840,
  commanderReported: {
    rwanda220: { gateStatus: 200, sampleEntries: 5, total: 282 },
    burundi221: 'disconnected-pending', southSudan222: 'disconnected-pending',
    independentlyVerified: false, repaired: false,
  },
  deviationsOpen: ['parser-compat', 'official-gate-registry', 'disconnected-pending'],
  trueNumbers: { membership: '0/15', threeLocks: '0/17', semantic: '0/68', strategist: '0/31', erp: '0/29', backup: '1/4', clerical: '196/201', delivered: 0, chainClosed: 0, d1ReadPercent: 86.2 },
} as const;
export function assertAutoAcquireEvidenceV55Allowed(enabled: boolean): void {
  if (!enabled) throw new Error('auto-acquire evidence-v55 disabled (fail-closed)');
}
export function autoAcquireEvidenceV55Summary(enabled = false) {
  assertAutoAcquireEvidenceV55Allowed(enabled);
  const s = AUTO_ACQUIRE_EVIDENCE_V55_SNAPSHOT;
  return { pieces: s.pieces.length, totalBytes: s.pieces.reduce((n,p)=>n+p.bytes,0),
    shaPinned: s.pieces.filter(p=>p.sha256!==null).length,
    shaPlaceholderNull: s.pieces.filter(p=>p.sha256===null).length,
    deviationsOpen: s.deviationsOpen.length, delivered: s.delivered, accepted: s.accepted,
    price: s.price, chainClosed: s.chainClosed,
    independentlyVerified: s.commanderReported.independentlyVerified };
}
export function verifyAutoAcquireEvidenceV55Sha(actual: Readonly<Record<string,string>>, enabled=false) {
  assertAutoAcquireEvidenceV55Allowed(enabled);
  const matched:string[]=[]; const drifted:string[]=[]; const pending:string[]=[];
  for (const p of AUTO_ACQUIRE_EVIDENCE_V55_SNAPSHOT.pieces) {
    const got=actual[p.piece];
    if (p.sha256===null||got===undefined) pending.push(p.piece);
    else if (got===p.sha256) matched.push(p.piece); else drifted.push(p.piece);
  }
  return { matched, drifted, pending, verified: drifted.length===0&&pending.length===0&&matched.length>0 };
}
export function verifyAutoAcquireEvidenceV55Bytes(actual: Readonly<Record<string,number>>, enabled=false) {
  assertAutoAcquireEvidenceV55Allowed(enabled);
  const matched:string[]=[]; const drifted:string[]=[]; const pending:string[]=[];
  for (const p of AUTO_ACQUIRE_EVIDENCE_V55_SNAPSHOT.pieces) {
    const got=actual[p.piece];
    if (got===undefined) pending.push(p.piece);
    else if (got===p.bytes) matched.push(p.piece); else drifted.push(p.piece);
  }
  return { matched, drifted, pending, verified: drifted.length===0&&pending.length===0&&matched.length>0 };
}
