# 官方源外核第一波 · 吸收第一波安全审计 14 件（2026-12-20 五线二十三批第1线）

范围：吸收施工序第一波 14 件（batch19/absorption-build-order.md），判定标题此前未逐条外核，本线补核官方源/许可/形态。核法：官方站/官方仓一手页优先，厂商数字带「官方口径」标签不作定论；核不过或细节无一手证据标待补，不降格冒充。
结果：**核过 10、部分核过 3、待补 1**，合计 14 对平。

| id | 判定 | 官方源（核对日 2026-12-20） | 核实要点 / 许可 / 处置 |
|---|---|---|---|
| F-005 | 过 | https://openai.com/index/how-we-measure-alignment/ | 官方文 2026-12-03，三法=静态固定评估+生产环境观察+智能体对抗 elicitation，与台账一致；只融审计形态，无代码许可问题 |
| F-015 | 部分过 | https://blogs.nvidia.com/blog/perplexity-computer-accelerated-computing-productivity/ ；许可 https://docs.nvidia.com/openshell/resources/license | OpenShell 开源安全运行时、Windows 上 Perplexity Portable Computer 沙箱+策略治理、ServiceNow Project Arc 采用，均官方证实；许可 Apache-2.0。台账捆绑的 Vera 200 倍/CUDA-X +60%/Groq 20 倍未逐项核，标官方口径待补，不入判定 |
| F-018 | 过 | https://github.com/qybaihe/bla | BLA=Blue Defense MCP server & CLI，MIT 许可，防御性使用限定（只护自有软件）；可融形态，抄码须保留 MIT 声明 |
| F-031 | 部分过 | https://deepmind.google/blog/ （2026-11 条目）；https://deepmind.google/documents/36/Formal_Verification_of_Signal_6_1.pdf | AlphaProof Code 官方证实：人+智能体写 Lean 规格、自主智能体写机器检验证明，验 libsignal 机器码安全属性——融「规格先行+机器检验证据」形态。同条 AlphaGenome 2 与母体无关，剔除不融 |
| F-033 | 过 | https://openai.com/index/vulnerability-response-with-ai/ | 官方文 2026-12-08：NemesIIS 为 Exchange/SharePoint 共享 .NET 逻辑缺陷链，Exchange 未认证 RCE、SharePoint 需编辑权限账号，联合 Searchlight Cyber 报微软并通知 CISA，与台账一致；融协同披露流程形态 |
| F-053 | 过 | https://blog.google/products-and-platforms/products/chrome/gemini-chrome-skills-update/ | 官方证实：技能保存前 VirusTotal 扫提示注入/恶意链接，开放 SKILL.md 导入导出，敏感动作（发邮件/加日历）须用户确认；融技能安全闸形态 |
| F-056 | 部分过 | https://docs.grok.com/grok-bot/security/logging-and-audit | 官方文档证实审计日志+Action Recording 双记录、护栏/钩子拦截留痕形态；1.11.1 版本条目仅见第三方转引官方 changelog，未直核官方页；台账「例程保存前查连接器齐备」未核到，标待补 |
| F-059 | 过 | https://developers.googleblog.com/run-ai-agents-on-kubernetes-with-ax/ ；仓 https://github.com/google/ax | 官方文 2026-12-10：AX 开源控制面，Gateway 限可达主机+出口注入真密钥、沙箱内只有 placeholder；仓 Apache-2.0、v0.4.0、重开发警告 breaking changes——只融出口注钥形态，不替代自家总线，钉版本 |
| F-060 | 过 | https://blog.google/innovation-and-ai/technology/ai/new-updates-to-synthid-detector/ | 官方文 2026-12-10：SynthID Detector 图/视频/音频同查 C2PA Content Credentials，Verify AI API 图片 GA；融内容凭证核验形态，API 接入另走总线登记 |
| F-062 | 过 | https://openai.com/business/customer-stories/mozilla-firefox-security/ | 官方客户故事：约三周 146 个 bug、17 高危（官方口径，未独立审计，修复状态以 Mozilla 工程评审为准）；每目标独立 VM、确定性复现（崩溃 test case）+第二智能体验真定级，与台账一致；融复现+二验形态 |
| F-100 | 过 | https://grok.com/news/grok-build-enterprise-updates ；https://docs.grok.com/build/agents-window/cloud-agent/http-secrets | 官方 2026-12-16：HTTP secrets 占位符+出口代理按配置主机注入真凭、真值不入 VM；文档注 early access、仅托管 Linux Cloud Agent、Windows VM 不支持——融占位注入形态，真接线属凭证域保留 |
| F-105 | 待补 | https://openai.com/news/security/ （仅索引证实标题+2026-12-15 日期） | 《Dynamic Weird Machine Programming》官方索引在册，但台账细节（NGINX HTTP/2 CVE-2026-123007、自适应载荷每次代码执行、F5 修复版本）本线未核到官方正文，全部标官方口径待补；核到正文前不入判定、不融攻击形态，只登记防御侧关注 |
| F-109 | 过 | https://developer.nvidia.com/blog/making-agentic-artifact-distribution-more-secure-with-verifiable-oci-packaged-skills/ | 官方文 2026-12-16：签名技能/插件经 NGC 以 OCI 包分发，安装前验发布者+文件签名+确切批准版本，Agent Package Specification 开源；注论坛有单厂商草案质疑（KitOps/ModelPack 对照），融验签形态、规格不绑单厂商 |
| F-128 | 过 | https://developer.nvidia.com/blog/controlling-and-tracing-durable-simulation-agents-with-nvidia-openshell-and-nvidia-nemo-relay | 官方证实：OpenShell 隔离模型所写代码+管网络、NeMo Relay 追踪模型与工具调用、Isaac Sim 验证场景，「智能体不给自己打分」原文在册；融隔离+追踪+独立验收形态，OpenShell Apache-2.0 同 F-015 |

## 处置汇总
- 可继续施工（形态已核）：F-005/018/033/053/059/060/062/100/109/128 共 10 件，与 batch20 wave1-security 样机对账无冲突。
- 部分过续核：F-015 捆绑数字、F-031 已剔 AlphaGenome、F-056 官方 changelog 直核+例程预检——下波外核顺带补，不阻塞形态施工。
- 待补：F-105 官方正文未核到，细节不引用；防御侧只登记「自适应载荷」威胁形态关注。
- 许可登记：OpenShell Apache-2.0、AX Apache-2.0、BLA MIT；其余为文章/产品形态，无代码抄用。
判定：过（14 件全核、10 过 3 部分 1 待补诚实分账）。待补：F-105 正文、F-015 数字、F-056 直核；第二波 13 件外核续排。
