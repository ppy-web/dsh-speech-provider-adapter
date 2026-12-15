# 自定义语音供应商适配器 / Speech provider adapter

这是独立的 DSH Web 插件 `dsh-speech-provider-adapter`，配合音色工坊（`dsh-xiaomi-tts`）使用，实际调用配置的上游生成语音。首次运行无供应商配置，接管默认关闭。

## 分工与入口

供应商适配器在 DSH 内部的设置区管理多套供应商：名称、协议、Base URL、API Key、模型和音色目录、当前启用的一套配置及接管开关。音色工坊 顶部卡片显示当前供应商，并复用现有模型、音色、语音指令和声音标签控件；音色工坊 中选择后点击“保存”，选择写入 供应商适配器。试听支持尚未保存的模型、音色选择，普通朗读使用已保存选择。

音色工坊 保留播放、暂停、历史、下载、朗读范围、音量、播放语速、本地回退和已启用的渠道联动。语速只在播放端应用，供应商适配器 不叠加服务器语速。禁用 供应商适配器 接管或卸载 供应商适配器 后，恢复 音色工坊 原来的内置供应商配置。

音色工坊开启「导播台 → 语音服务商 → 外部供应商」（默认开启）时，开启接管并保存会自动选中当前外部供应商。音色工坊顶部卡片或宿主「语音朗读」页可在内置和外部供应商之间切换，手动选择会跨重启保留。具体哪套外部配置由本适配器切换；日常朗读使用内置供应商时，录音棚、QQ 音色及宿主 TTS 仍可使用当前外部配置。切换外部配置会暂停旧配置关联的角色和音色，切回后恢复。关闭外部接入并保存后，外部请求暂停，密钥和配置仍保留在适配器。

管理入口：DSH 插件管理 → 供应商适配器 → 配置，表单直接显示在宿主内部。接管后，音色工坊密钥区域的“管理供应商”也通过 DSH 内部导航打开该配置区，不新建标签页。表单提供中文和 English，嵌入时跟随 DSH 深浅主题，独立页面跟随系统主题；`/plugins/speech-provider-adapter` 保留为可选直达地址。

保存、查询和错误结果以窗口顶部提示显示，滚动设置页时仍可看到；嵌入宿主时提示会自动消失。

页面提供供应商注册与获取密钥入口，切换配置步骤时保持可见；腾讯云使用 SecretId / SecretKey。OpenAI 兼容协议指向 OpenAI 官方平台；其他兼容服务请前往对应平台。百炼密钥需要与业务空间地域一致。

页面按“连接供应商 → 配置模型列表 → 配置音色列表 → 保存与接管”四步条组织，可点击步骤条或标题旁的上一步、下一步切换，未保存的配置会保留。连接步骤提供测试连接与“拉取模型与音色”，模型和音色步骤从供应商接口拉取目录（按 ID 去重追加、不覆盖已修改的条目），也可手动添加和修改自定义条目，并支持按名称或 ID 搜索。每个列表用单选项标记当前使用的模型/音色，密钥框可临时显示或隐藏当前输入。顶部保存栏在滚动时保留，提供“设为当前供应商”快捷按钮；切换会同时保存当前草稿。获取 API Key 的链接位于上一步、下一步按钮左侧。左侧提供全局“接管语音合成”按钮（统一控制所有供应商，点击后按钮底色变化示意开启/关闭），设为当前供应商以及表单编辑都在“保存与接管”步骤确认并在保存后生效。

宽设置区左侧列出供应商并支持搜索，供应商较多时可在列表内滚动；点击“新增”会弹出协议选项。窄设置区改用下拉选择，正在编辑的配置与实际生效的供应商分别标识。模型与音色分列在各自的步骤中，支持按名称或 ID 搜索，长列表通过“显示更多”继续加载；模型能力与音色适用范围按需展开。流式、单次文本上限、语音指令与删除配置位于“保存与接管”步骤，目录筛选不会修改保存的条目。

界面仅参考 shadcn/ui 的组件风格，仍使用原生 HTML、CSS 和 JavaScript。未引入 shadcn、Tailwind 或页面框架依赖，也不需要额外的前端构建。

## 安装

供应商适配器支持 DSH `0.2.3-alpha.4` 及更新版本，开发验证使用 DSH `0.3.0-alpha.1`（Node.js `^24.22.3 || >=26.13.1`）。使用 npm 包时，在同一宿主实例安装两个插件。

```powershell
dsh plugin --profile web add dsh-xiaomi-tts@latest
dsh plugin --profile web add dsh-speech-provider-adapter@latest
```

从本地链接切换回 npm 包时，Windows 用户可双击仓库中的 `clear-local-links.cmd`，或运行 `node scripts/clear-local-links.mjs`。脚本清理 `web` profile 中供应商适配器的安装记录、本地覆盖和残留目录，备份修改过的配置，保留音色工坊、源码和供应商配置。完成后按脚本提示重新安装适配器；如设置了 `DSH_HOME`，脚本使用该目录。

供应商适配器 的 `cordis.patch.yml` 声明了宿主组件；在插件管理中启用该组件，重启或按宿主提示重新加载。音色工坊 和 供应商适配器 必须在同一个宿主实例。桌面端由桌面应用内的插件管理安装并启用，不使用命令行的 `--profile desktop`；安装或更新后需完整重新加载桌面页面。若手动维护 profile，组件为：

```yaml
- id: speech-provider-adapter
  name: dsh-speech-provider-adapter
  config: {}
```

供应商适配器 依赖 `speechSynthesis`、`webServer`、`settings` 服务，并通过 npm 依赖 `ws` 支持豆包的 WebSocket 合成。仅通过公开入口 `dsh-xiaomi-tts/host-api` 使用类型契约和错误类，不读取音色工坊的内部实现或构建目录。完整的内置与外部供应商切换功能建议搭配音色工坊 `5.8.2` 或更新版本。

## 服务商预设

“新增”中包含 SenseAudio（商汤）、OpenAI compatible（OpenAI 兼容）、MiniMax（稀宇科技）、SiliconFlow（硅基流动）、ElevenLabs、Fish Audio、Alibaba Cloud Bailian（阿里云百炼）、Tencent Cloud（腾讯云）、DeepSeek TTS、Inworld AI、Google Cloud Text-to-Speech，以及 Xiaomi MiMo TTS（小米）、豆包 Seed TTS（火山引擎）、Breeze Blue TTS、大肥鱼 TTS（DaFeiYu TTS）和完全自定义本地模型（Custom local model）。预设只建立草稿，不会开启接管、写入密钥或调用付费合成。以下新增预设按官方接口文档整理，未使用真实账号实测；模型、音色与账号权限以供应商当前服务为准。中文备注用于协议选项和新建预设名称，已有配置名称保持用户保存的值。

| 服务商 | 协议与默认配置 | 使用差异与官方参考 |
| --- | --- | --- |
| Google Cloud Text-to-Speech | Cloud TTS v1 同步 REST，音色和语言绑定 | 在 Google Cloud 启用 Cloud Text-to-Speech API 和结算；填写可用于该服务、限制到该 API 的 Google Cloud API Key；如果项目要求身份认证，可填写 `Bearer <OAuth访问令牌>`（令牌过期后需更新）。不可填写服务账号 JSON。自动拉取中文普通话和粤语音色；其他语言可在目录管理中手动添加。每个音色 ID 使用 `语言代码/音色名称`，如 `cmn-CN/cmn-CN-Standard-A`；模型栏为统一目录分组，不传作 Google 模型 ID。完整 WAV / MP3，当前不支持实时流或语音指令；单次文本最多 5000 UTF-8 字节，插件保守限制 1250 字符。[官方文档](https://docs.cloud.google.com/text-to-speech/docs/reference/rest/v1/text/synthesize) |
| Inworld AI | 原生 TTS API；inworld-tts-2 / inworld-tts-2-flash，Ashley / Dennis 示例音色 | 在 [Inworld Portal](https://platform.inworld.ai/) 创建 API Key，填写原样 Base64 凭据，无需添加 Basic 或再次编码。音色可从工作区分页拉取，模型为预设；支持 WAV、MP3 和 24 kHz PCM HTTP 流。单次上限 2000 UTF-16 代码单元（含语音指令），TTS-2 支持自然语言语音指令；Flash 不支持。详见 [官方 API](https://docs.inworld.ai/api-reference/ttsAPI/texttospeech/synthesize-speech)。 |
| SiliconFlow（硅基流动） | OpenAI 风格的专用适配；CosyVoice2 0.5B，8 个系统音色 | 音色 ID 带模型前缀并限定适用模型；PCM 显式请求 24000 Hz，HTTP 流式发送 stream；CosyVoice2 指令拼入 input 的 endofprompt 前缀。[注册与获取密钥](https://cloud.siliconflow.cn/i/DhJESocy) |
| ElevenLabs | 原生协议；Multilingual v2 / Flash v2.5，George 示例音色 | 使用 xi-api-key；合成及 HTTP 流式指定 pcm_24000 或 MP3；模型与账号音色分别查询，音色读取跟随 v2 分页。[注册与获取密钥](https://try.elevenlabs.io/ongth4qh6gaw) |
| Fish Audio | 原生协议；S2.1 Pro、S2.1 Pro Free、S2 Pro、S1，音色初始为空 | 合成模型放在 model 请求头，音色对应 reference_id。刷新读取自己工作区的音色；公共音色或其他可用参考 ID 可手动加入。[注册与获取密钥](https://fish.audio/?aff=EYEI4TKZPE26I) |
| Alibaba Cloud Bailian（阿里云百炼） | 原生 Qwen-Audio-TTS HTTP；Qwen-Audio 3.0 / 3.1 Flash / Plus，按模型绑定示例音色 | Bearer API Key；业务空间域名，SSE Base64 音频；24 kHz PCM 封装 WAV 或拼接 MP3，支持流式和 input.instruction。预设或手动目录。[注册与获取密钥](https://www.aliyun.com/minisite/goods?userCode=h229osnq) |
| Tencent Cloud（腾讯云） | 原生 TextToVoice API 3.0；固定基础合成接口，智瑜、智云、智斌、智兰示例音色 | SecretId / SecretKey，TC3-HMAC-SHA256；直接返回上游 16 kHz WAV / MP3。当前仅完整音频，无独立语音指令，保守限制每段 150 字。预设或手动目录。[注册与获取密钥](https://curl.qcloud.com/xmLaElOV) |
| Xiaomi MiMo TTS（小米） | OpenAI 兼容 chat/completions；MiMo v2.5 TTS，内置 8 个音色 | Bearer API Key（`sk-`，`tp-` 自动改用 token-plan 地址）；messages 携带语音指令、audio.voice 选音色；完整 WAV/MP3 与 SSE PCM16 流式。预设目录。[注册与获取密钥](https://platform.xiaomimimo.com?ref=GQDDDU) |
| 豆包 Seed TTS（火山引擎） | WebSocket 双向流；seed-tts-2.0 / seed-icl-2.0，30 个精选音色 | `X-Api-Key` 与 `X-Api-Resource-Id=模型`；`ark-` 密钥自动改用 agent-plan 地址；返回 24 kHz PCM16，可完整音频或流式；seed-icl 为复刻音色、不支持语音指令。[音色列表](https://docs.volcengine.com/docs/DoubaoVoice/Tonelist-1?lang=zh) |
| Breeze Blue TTS | 原生 HTTP 二进制；固定 breeze-tts-2，30 个预设音色 | `xi-api-key`；`/text-to-speech/{voice}` 返回 WAV/MP3，`/stream` 返回 PCM；单次上限 1000 字。[注册与获取密钥](https://breezeblue.ai/zh?code=JHKLSJ) |
| 大肥鱼 TTS（DaFeiYu TTS） | OpenAI 风格专用适配；默认 `drama-3-tts`，内置 4 套官方声线（`deepseek` / `claude` / `gemini2` / `gpt2`）与 12 个 Drama 3 语气标签 | Bearer `dfy_sk_…` 密钥；`POST /audio/speech` 支持完整 WAV/MP3 与 24 kHz PCM 流，单次上限 4096 字；刷新目录自动拉取官方声线及个人克隆音色（`dfyclone-*`）。[官网与获取密钥](https://tts.licoai.tech/) |
| 自定义本地模型（Custom local model） | 原生 HTTP；默认 OpenAI 风格 `POST {BaseURL}/audio/speech`，返回二进制音频 | 仅需本地 Base URL，API Key 可选；请求方法、路径、请求头、JSON 请求体模板、取音方式与音频格式均在“高级选项”中自定义；手动目录，测试连接与刷新不可用。 |

### Google Cloud Text-to-Speech 排查

测试连接使用音色目录，不会生成付费语音。若提示 Google 禁止密钥访问服务，在 [API 控制台](https://console.cloud.google.com/apis/credentials)选择该密钥所属项目，检查密钥的 API 限制是否允许 Cloud Text-to-Speech API；在同一项目[启用该 API](https://console.cloud.google.com/apis/library/texttospeech.googleapis.com)，并确认结算已关联。更改权限后等待生效再重试。401 或“密钥无效或无权限”也可能表示凭据类型不匹配：Cloud TTS 的 API Key、其他供应商密钥和 OAuth 访问令牌不能混用；访问令牌需要加 `Bearer ` 前缀，且会过期。

### 阿里云百炼

新增百炼预设后，将 Base URL 的 `YOUR_WORKSPACE_ID` 替换为账号对应业务空间 ID，例如 `https://<业务空间ID>.cn-beijing.maas.aliyuncs.com`；新加坡使用 `https://<业务空间ID>.ap-southeast-1.maas.aliyuncs.com`。API Key 与业务空间必须属于同地域。不填写 `/compatible-mode/v1`，也不附加完整合成路径；已带 `/api/v1` 的地址可被规范化。

模型和音色不可跨版本混用。预设给出模型限定关系，例如 3.0 Flash 的 `longanhuan_v3.6` 与 3.1 的 `longanhuan_v3.1`；切换模型会选择其适用音色。当前适配的是 Qwen-Audio-TTS HTTP 协议，不将旧 Qwen-TTS、CosyVoice WebSocket 或百炼聊天兼容接口当作同一协议。新增其他模型前请确认实际接口契约。

无论即时流式还是完整音频播放，上游均请求 SSE 音频块；完整音频模式收齐后才交给音色工坊播放。最终事件中的音频 URL 不下载，避免重复音频。独立语音指令写入 `input.instruction`，服务端语速固定为 1。

### 腾讯云

新增腾讯云预设，Base URL 默认 `https://tts.tencentcloudapi.com`。在各自输入框填写 SecretId、SecretKey；两项均隐藏保存，留空保留已有值，可分别清除。无需 AppId 或地域参数。请使用具备语音合成权限的云 API 凭据，只有 API Key 的 OpenAI 兼容凭据不能用于此协议。

模型选择中的 `TextToVoice` 表示基础合成 API（`ModelType: 1`），不是可任意替换的模型 ID；不同合成引擎通过数值型 VoiceType 音色 ID 选择。可以手动补充该接口支持的普通/大模型音色；当前不支持需要额外 FastVoiceType 的一句话声音复刻音色 `200000000`。语速和音量使用上游默认值，播放端继续控制。

当前使用完整音频路径，保持腾讯云实际返回的 16 kHz WAV，不将其标成 24 kHz PCM 流。单次文本上限按保守的 150 字限制上报音色工坊，长回复由音色工坊分段；英文也沿用此限制。流式和独立语音指令能力固定关闭，手动开启目录标记也不会改变。

两家当前未接入只读目录查询，页面禁用“测试连接”和“刷新目录”，并保留目录手动编辑。接口也返回 `external-catalog-unavailable`，不会把静态预设视为鉴权成功；通过保存后试听验证实际权限和合成，试听会调用上游。预设并不代表账号一定拥有相应模型/音色权限。

硅基流动的音色目录以预设和手动补充为主，模型刷新筛选 TTS 条目；新增模型时请同步添加该模型实际支持的音色 ID。ElevenLabs 和 Fish Audio 首版不把独立的自由文本语音指令参数传给上游，显式传入会拒绝，避免静默忽略。SenseAudio、OpenAI 兼容和 MiniMax 的配置保持原样。

Fish Audio 新建配置需要先填写密钥，再刷新工作区音色或手动添加参考音色 ID。没有目录时可保存配置，但不会就绪；刷新只为原本为空的模型、音色选择补默认值，已有选择保持不变。若工作区音色为空，查询成功仍不表示已具备可合成的音色。

ElevenLabs 音色与 Fish Audio 工作区音色按分页读取，去重后最多 2000 项；目录过大、分页异常或权限不足时返回稳定错误，已有目录不会被覆盖。Fish Audio 的合成模型列表来自文档预设，测试连接必须有真实目录请求成功，静态预设不作为连接成功依据。

### 音色工坊内置供应商

DeepSeek TTS 使用 `https://api.deepseek.com/v1/tools/tts`，支持 Stella 和 Tide 音色、WAV 完整音频及 24 kHz PCM 流；接口没有模型参数，适配器中的 DeepSeek TTS 模型仅用于目录选择。填写 API Key 后保存并试听验证，目录查询和连接测试不可用。单次请求上限为 10,000 计费字符及 64 KiB 请求体，中文字符按两个计费字符计算，不支持语音指令或 MP3。参见 [DeepSeek 语音合成文档](https://api-docs.deepseek.com/zh-cn/guides/tts/)。

小米 MiMo、豆包 Seed 与 Breeze Blue 是音色工坊的内置供应商，本适配器同样提供连接配置与合成：模型、音色来自内置预设目录（“拉取”按 ID 去重追加、不覆盖已修改条目，也可手动补充），三家均支持完整音频与流式播放。小米使用 OpenAI 兼容 chat/completions，`sk-` 与 `tp-` 密钥均可（`tp-` 自动改用 token-plan 域名）；豆包 Seed 通过 WebSocket 双向流合成，`ark-` 密钥自动改用 agent-plan 地址，`seed-icl-2.0` 使用复刻音色且不支持独立语音指令；Breeze Blue 固定 `breeze-tts-2`，单次上限 1000 字。豆包协议需要适配器的 `ws` npm 依赖（安装时自动带入）。

### 自定义本地模型

“自定义本地模型（Custom local model）”用于连接本地或自建的 TTS 服务。默认预设等价于常见的 OpenAI 风格本地服务：`POST {BaseURL}/audio/speech`，使用 `Authorization: Bearer {{apiKey}}`，`response_format` 由音频格式决定，返回二进制音频；只需填写本地 Base URL（如 `http://127.0.0.1:8880/v1`）即可试用，API Key 可选。

在“连接供应商”步骤下方的“自定义请求（高级）”中可完全自定义：请求方法（GET/POST）、相对请求路径（可带查询串）、请求头（支持 `{{apiKey}}` 等占位符）、JSON 请求体模板、请求体编码（`JSON` 或表单 `application/x-www-form-urlencoded`）、取音方式（binary 二进制 / json-base64 / json-hex）与取音路径、返回音频格式（pcm/wav/mp3）与采样率。请求体模板支持占位符 `{{text}}`、`{{model}}`、`{{voice}}`、`{{format}}`（等于返回音频格式）、`{{sampleRate}}`、`{{instruction}}`、`{{apiKey}}`；当 `voice`/`instruction`/`apiKey` 对应占位符为空时，该字段或请求头会自动省略。`Content-Type` 由请求体编码自动设置（JSON 为 `application/json`，表单为 `application/x-www-form-urlencoded`）；GET 请求没有请求体，模板会转为查询参数。

例如连接本机 MOSS-TTS-Nano（`http://127.0.0.1:18083`）：请求方法 `POST`、路径 `api/generate`、请求体编码“表单”、模板 `{"text":"{{text}}","demo_id":"{{voice}}"}`、取音方式 `json-base64`、取音路径 `audio_base64`、返回格式 `wav`，无需 API Key；音色 ID 使用内置 `demo-1…demo-N` 或“我的音色”中的 `my-*`。连接步骤还提供“探测本地端口”按钮：后端在 `127.0.0.1` 上扫描常见本地服务端口（如 18083 / 8880 / 8000 / 8080 / 1234 等），点击结果即可填入 Base URL；API Key 对自定义协议为可选。

格式与流式：返回 `pcm` 时按配置的采样率封装为 WAV；`wav`/`mp3` 直接使用上游音频。仅当返回 `pcm`、采样率 24000 且取音方式为 binary 时支持 HTTP 流式；`json-*`、`wav`、`mp3` 仅完整音频。自定义协议不做只读目录查询，测试连接与刷新目录不可用，请在“目录管理”中手动维护模型与音色，保存后到音色工坊试听验证。仍不支持 WebSocket、URL 音频下载、multipart 或非 JSON 请求体。

## 配置与协议

提供的 SenseAudio 接口参考位于 [doc/sense.md](doc/sense.md)。

1. 新增配置，填写名称，选择协议，并设置相应地址、密钥、模型和音色。切换协议只更改请求格式，不会清空已有地址或目录。
2. “测试连接”查询目录，不执行合成。“拉取模型/音色”按 ID 去重追加返回结果，不覆盖已修改条目；在目录编辑区添加、重命名或移除条目。空白/重复 ID、无效选择在保存时拒绝。
3. OpenAI 兼容服务没有统一的公共系统音色目录，适配器提供可编辑的常用音色初始列表；按目标服务实际支持的 ID 配置。MiniMax 模型目录无法查询时保留预设或手动模型，音色查询可独立成功。目录测试成功不保证所有模型均有合成权限。
4. 左侧“接管语音合成”按钮是全局开关（影响所有供应商），点击后按钮底色变化示意开启/关闭；“设为当前供应商”选择当前配置，点击“保存更改”生效。供应商切换和接管状态也遵循保存机制。
5. 音色工坊 中模型、音色、指令切换先形成草稿，点击现有保存按钮写入 供应商适配器。外部配置发生变化后保存旧草稿会被拒绝，放弃草稿后读取最新选择。音色工坊 的内置配置不参与 供应商适配器 保存。

| 协议 | 地址示例 | 合成 | 目录 | 指令与标签 |
| --- | --- | --- | --- | --- |
| SenseAudio（商汤） | `https://api.senseaudio.cn` | `/v1/t2a_v2` JSON hex、SSE hex PCM | `/v1/models?mode=tts`、`/v1/get_voice` | 声明停顿 `<break time=500>`；不发送未声明的情绪参数 |
| OpenAI compatible | `https://api.openai.com/v1` | `/v1/audio/speech` 二进制音频 / PCM 流 | `/v1/models` 中名称含 tts / speech- 的模型；音色手动目录 | 已知支持的模型启用 `instructions`；兼容服务可在模型目录中设置该能力 |
| MiniMax（稀宇科技） | `https://api.minimax.io` 或目标服务地址 | `/v1/t2a_v2` JSON hex、SSE hex PCM | `/v1/get_voice`；模型预设或手动，兼容服务支持时也可获取 | 情绪枚举映射 `voice_setting.emotion`，2.8 声音标签按官方列表提供 |

Base URL 支持服务根地址、已有 `/v1` 和反向代理前缀，不接受 URL 用户名、密码、查询参数或片段。协议切换不代表不同平台的模型 ID、音色或凭据可以互用。HTTP 传输支持本地兼容服务；公网服务通常使用 HTTPS。自定义本地模型协议支持任意 JSON 请求体模板与自定义请求头；除此之外仍不支持 WebSocket、URL 音频下载、声音克隆创建、文生音色创建或非 JSON 请求体。

除腾讯云返回原生 16 kHz WAV 外，完整 WAV 请求 24 kHz、单声道 PCM16 后封装；MP3 使用上游音频。HTTP 流式请求固定 24 kHz 单声道 PCM16，SSE 处理跨网络分片的事件，排除末尾聚合音频以避免重复播放。能力可按供应商及模型关闭，关闭后 音色工坊 使用完整音频路径。上游返回不匹配的格式或采样元数据时拒绝，不把压缩音频伪装成 PCM。

手动目录中的模型可设置是否支持流式、语音指令；音色可限定适用模型。MiniMax 情绪受已知模型支持范围约束。只有实际支持时才开启能力，开启选项不会让上游凭空支持该功能。

## 保存、隔离与错误

供应商适配器 默认将 JSON 配置保存至当前 profile 的 `speech-provider-adapter/providers.json`，路径依据 `settings.documentPath`。可通过组件的普通 `storagePath` 配置指定其他文件；一份文件只交给一个 供应商适配器 实例使用。写入采用串行、修订检查和临时文件替换，浏览器只接收 `keyConfigured` 和适用时的 `secretIdConfigured`，不返回已保存的 API Key、SecretId 或 SecretKey。腾讯云 SecretKey 复用存储字段 `apiKey`，SecretId 使用 `secretId`；其他协议存储结构兼容。输入留空保留原值，显式清除才删除。备份此配置时按包含凭据的文件管理。

所有管理端点仅供同源页面使用，写操作要求 JSON，保存和目录查询还要求当前 revision。浏览器请求校验 Origin；桌面壳已校验应用来源并移除来源头的转发请求，使用管理页发送的专用请求头兼容。跨站、空来源及未标记的无来源写请求仍被拒绝；沿用宿主访问控制，部署到公网时保护整个宿主。只读 profile 拒绝保存。客户端原始异常、上游正文和密钥不会进入错误响应；上游请求不自动重试，取消和插件卸载会终止读取。刷新失败保留已有目录；不会偷偷换回内置云端供应商。

若另一个插件正在接管，先在该插件关闭接管。未配置密钥等情况下允许显示外部未就绪状态。目录错误、鉴权失败、限流、超时、配置冲突使用稳定错误码提示。

## 验证与扩展

在本插件目录运行 `pnpm test`，行为测试覆盖原有及新增协议、PCM/WAV、取消、目录、密钥保留、版本冲突、同源限制、接管注册和选择保存；音色工坊的通用注册与选择路由测试留在音色工坊仓库。真实账号的权限、音质和费用需使用你的服务配置自行验证；不要将密钥写入仓库。

协议调度位于 `protocols.mjs`，百炼 SSE 和腾讯云签名/合成实现位于 `cloud-providers.mjs`，持久化和目录校验位于 `store.mjs`，宿主注册与管理路由位于 `index.mjs`，管理页在 `ui/`。替换或扩展上游时保留请求取消、音频格式、大小上限及稳定错误约定。主插件接口详见音色工坊仓库的 `open-api.md`；本地相邻目录为 `../dsh-plugin-xiaomi-mimo-tts/open-api.md`。

## 发布（自动发包）

发布与主包一致，使用 GitHub Actions + npm Trusted Publishing（OIDC），无需在本机保存 npm token 或输入 OTP：

1. 首次配置：在 npm 包 `dsh-speech-provider-adapter` 的 Settings → Trusted Publisher 中添加 GitHub Actions：组织 `ppy-web`、仓库 `dsh-speech-provider-adapter`、工作流 `release.yml`（Environment 留空）。
2. 发布正式版：更新 `package.json` 版本（如 `0.1.1`）并提交，然后打标签并推送：`git tag v0.1.1 && git push origin v0.1.1`。工作流会校验标签与版本一致、执行 `release:check`、打包并 `npm publish --provenance --tag latest`。
3. 预发布：版本号含 `-`（如 `0.1.1-next.0`）自动发布到 `next` 标签；`latest` 不会被降级。
4. 本地校验：`pnpm release:check`（语法/JSON）、`pnpm test`（完整行为测试）、`pnpm pack:check`（打包预览）。

## English

This independent DSH Web plugin manages SenseAudio, OpenAI-compatible Speech, MiniMax, SiliconFlow, ElevenLabs, Fish Audio, Alibaba Cloud Bailian, Tencent Cloud and fully custom local-model profiles. Presets are documentation-based examples, not verified provider accounts. Fish Audio starts without a voice ID: refresh workspace voices or add a reference ID manually. Bailian uses a workspace-specific regional endpoint and API Key, with Qwen-Audio-TTS HTTP SSE; Tencent uses SecretId / SecretKey and TC3 signing for TextToVoice, with complete 16 kHz audio only and a conservative 150-character limit. Their catalogs are preset/manual and connection tests/refresh are disabled. Open its configuration in the DSH plugin manager, configure a profile, choose it as active, enable takeover, and save. The page supports English. 音色工坊 reuses its existing model/voice/instruction controls; selections remain drafts until Save and are persisted by 供应商适配器. Disable takeover to restore 音色工坊's built-in configuration.

Settings use a four-step flow: Connect provider → Configure models → Configure voices → Save and takeover. Steps are clickable and retain unsaved drafts. Models and voices are fetched from the provider's API when available (merged by ID, keeping existing entries) and can also be added manually; each list marks the active model/voice with a radio button. A global takeover button in the left sidebar controls all profiles, and its background shows on/off. Streaming, text limits, instructions and deletion live in the final step. Narrow settings surfaces use a provider dropdown. Long lists support name/ID search and Show more; capabilities and model scope expand on demand.

The adapter ships its own bundle patch and requires the updated 音色工坊, Web server and Settings services. No separate build is required for 供应商适配器. The settings form stays inside DSH; 音色工坊 opens it through the host plugin navigation. Credentials remain in a profile-local JSON file; browsers receive only key-presence metadata. Connection tests query catalogs without generating speech. Full audio and HTTP PCM streaming are supported. The custom local-model protocol supports arbitrary JSON body templates and custom request headers; WebSocket, URL audio downloads and non-JSON bodies remain outside this plugin.

DeepSeek TTS uses the [official TTS API](https://api-docs.deepseek.com/guides/tts/), with Stella and Tide voices, WAV and 24 kHz PCM streaming. Its model entry is a local placeholder; the API does not accept a model parameter. Catalog and connection tests are unavailable.
