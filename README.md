# QQ 增强 · qq-enhance（SnowLora 版）

QQNT 功能插件合集：防撤回 · 记住浏览位置 · 右键复读 · 发送时自动 pangu · 引用不带 @ · 戳一戳无冷却 · 卡片用浏览器打开 · 本地表情包（支持 GitHub 云端同步、聊天图片右键保存和 Telegram 贴纸包同步）。

> LiteLoaderQQNT 版在 [liteloader 分支](https://github.com/LilycleHeart/qqnt-enhance/tree/liteloader)。

main 分支是 **SnowLora 版**：由 SnowLora 外部注入，不修改 QQ 安装文件。需要 SnowLora 0.3.0 及以上（见 `snowlora-plugin.json` 的 `minSnowLora`），在 Windows 版 QQ 9.9.36 上开发和测试。外观相关的（主题、Markdown、@ 高亮、名字颜色、入场动画）在姊妹插件 **[琉璃 Liuli · qqnt-liuli-theme](https://github.com/LilycleHeart/qqnt-liuli-theme)** 里。

## 设置导航

在「QQ 设置 → QQ 增强」按 Ctrl + K，输入关键词后可用方向键和回车跳到对应控件。搜索匹配设置名称与说明，不读取凭据或聊天内容。

- 「功能」管理会话、浏览、输入和自动更新偏好。
- 「本地表情」管理表情目录、斜杠搜索和 QQ 原生表情入口。
- 「云同步」将 GitHub、Telegram 的连接、同步选项与操作状态分开显示。
- 「数据」查看防撤回数据占用。清空本地记录有独立确认步骤。

## 功能

| 功能 | 说明 |
|---|---|
| **防撤回** | 别人撤回的消息照常显示，标「已撤回 · 撤回人」。自己用管理员身份撤回别人的也保留；自己撤回自己的不管（保留「重新编辑」）。只能还原加载器启动后收到的消息 |
| **记住浏览位置** | 切回会话时停在上次看到的地方；上次在底部就留在底部 |
| **右键复读** | 消息右键菜单「转发」下面加「复读」，调内核 `forwardMsgWithComment` 原样转发回当前会话 |
| **发送时自动 pangu** | 发出去的文本自动在中英文、中文与数字之间补空格。消息开头打两个逗号（`,,` 或 `，，`）则这条不处理，逗号本身也会去掉 |
| **引用时不带 @** | 点「引用」或双击消息引用后，删掉 QQ 自动插入的 `@对方` |
| **戳一戳无冷却** | 右键头像点「戳一戳」不再受 10 秒冷却限制，可以连续戳。点的时候把界面自己的处理截下来，直接调内核 `sendNudge` 发，冷却判断不会跑。**默认关闭**，需要时在设置页打开 |
| **卡片用浏览器打开** | 点 B 站、腾讯文档等「QQ小程序」分享卡片，取卡片里的网页链接用默认浏览器打开，不再弹「文件已损坏，请重新安装QQ」。没有网页链接的卡片照旧交给 QQ |
| **隐藏群成员动态标签** | 群成员列表里，不再显示群昵称后面的「更新说说 / 更新动态」标签。**默认关闭**，需要时在设置页打开 |
| **暂停 QQ 自动更新** | **默认关闭**。开启后，仅在 QQ 下次推送对应配置时关闭自动更新和自动安装开关。保留手动检查更新，不中断已有下载，不处理强制更新 |
| **本地表情包** | 表情面板底部多一个「本地表情」分类：每个子文件夹是一个分组，另有独立的收藏分组。点一下直接发送，Ctrl/Shift + 点击发完不收起面板；底栏文件夹可拖动排序，设置页能隐藏 QQ 自带的「搜索表情」「默认表情」「我的收藏」 |
| **斜杠搜索本地表情** | 在聊天框输入 `/文件名` 搜索本地表情，预览文件名和分组，点击或按 ↑↓ 选中后回车发送。默认关闭 |
| **本地表情云端同步（GitHub）** | 支持私有或公开仓库，按 Git blob SHA 跳过未变图片，大批量保存时分批提交。收藏和分组排序可跨设备同步，支持代理、启动自动拉取和可选的镜像删除。Token 独立存储，系统加密可用时加密，不写入配置或日志 |
| **聊天图片右键保存到本地表情** | 在消息图片上右键点「保存到本地表情」，可预览图片、选择或新建分组、加入收藏。分组内按 MD5 去重，可选保存后同步到 GitHub |
| **Telegram 贴纸包同步** | 使用免费的 Bot Token，按链接或短名添加贴纸包，勾选要同步的包并自定义分组。按 `file_unique_id` 跳过已同步的贴纸，静态 `.webp` 原样保存，动态 `.webm`、`.tgs` 和动画 `.webp` 自动转为透明 GIF，可联动推送到 GitHub |

设置：QQ 设置窗左侧「**QQ 增强**」，每项可单独开关。暂停或恢复 QQ 自动更新从下一次配置推送起生效。如果当前 QQ 版本不下发对应开关，插件不会拦截下载或隐藏提醒。

## 安装

QQ 增强可在 SnowLora 插件市场单独安装。需要 SnowLora 0.3.0 或更高版本。

1. 打开「QQ 设置 → SnowLora」，点击「刷新插件市场」。
2. 首次安装时，在「插件市场」搜索「QQ 增强」并点击「安装」。已安装旧版时，在「已安装」找到「QQ 增强」并点击「更新」。
3. 重启 QQ，在「QQ 设置 → QQ 增强」管理功能和表情。更新会保留原有偏好。

也可以从 [GitHub Releases](https://github.com/LilycleHeart/qqnt-enhance/releases/latest) 下载 `qq-enhance-<版本>.zip`，在「QQ 设置 → SnowLora → 从本地安装」选择该文件。请使用发布附件中的插件 ZIP。

手动放置（开发者）：把本仓库文件复制到 SnowLora 目录下的 `assets/qq-enhance/`，确认 `snowlora-plugin.json` 里的规则分别是 `script: main.js` 和 `script: settings-hook.js`，然后重启 QQ。

## 数据与配置

目录：`QQ userData\snowlora\qq-enhance`（Windows 上通常是 `%APPDATA%\QQ\snowlora\qq-enhance`）。

| 文件 | 内容 |
|---|---|
| `config.json` | 各功能开关、表情文件夹位置和同步设置 |
| `stickers\` | 默认的表情文件夹（设置页可换成别的文件夹） |
| `sticker-favs.json` | 本地表情的收藏 |
| `sticker-meta.json` | 本地表情的分组排序 |
| `cloud-token.dat` | 独立存储的 GitHub Token |
| `cloud-sync-state.json` | GitHub 同步状态和最近的同步结果 |
| `tg-token.dat` | 独立存储的 Telegram Bot Token |
| `tg-packs.json` | Telegram 贴纸包清单、勾选状态和分组 |
| `tg-sync-state.json` | Telegram 贴纸同步记录和最近的同步结果 |
| `tg-venv\` | 动态贴纸转码用的 Python 虚拟环境 |
| `anti-recall\messages\<msgId>.json` | 被撤回消息的原文 |
| `anti-recall\recalled.json` | 撤回列表（重启后仍有标记） |
| `plugin.log` | 日志 |

表情文件夹默认位置：如果原来的 LiteLoader 数据目录还在，**优先沿用** `%APPDATA%\LiteLoaderQQNT\data\qq-enhance\stickers`（旧表情不用搬）；否则用上面目录下的 `stickers\`。

迁移：首次运行会把旧数据目录里的 `config.json`、`sticker-favs.json`、`anti-recall`、`sticker-cache` 复制过来，**`stickers` 保留在原路径不复制**。

Token 文件优先使用 Electron 系统加密。系统加密不可用时，Token 以 Base64 编码独立保存，此时设置页会提示。

## 斜杠搜索本地表情

在 QQ 设置 → QQ 增强中打开「本地表情包」和「斜杠搜索本地表情」。聊天框内单独输入 `/猫` 或 `/cat` 就会按文件名筛选，忽略大小写，可省略扩展名。完全匹配、文件名前缀、其他包含关键词的文件依次显示，同等匹配时优先收藏。最多显示 16 项，可以继续输入缩小范围。

点击预览发图，或按 ↑↓ 选中再回车。直接回车仍由 QQ 处理。按 Esc 可收起候选，保留原文。输入法组词、引用、图片和多行草稿不会触发。发送成功后只清除未被改动的查询。未收到发送确认时，请先核对聊天记录再重试。

## Telegram 动态贴纸转码

静态贴纸可直接同步。动态贴纸需要 Python 3，请在 PowerShell 中运行以下命令安装转码依赖：

```powershell
$tgVenv = Join-Path $env:APPDATA 'QQ\snowlora\qq-enhance\tg-venv'; python -m venv $tgVenv; if ($LASTEXITCODE -eq 0) { & (Join-Path $tgVenv 'Scripts\python.exe') -m pip install rlottie-python imageio-ffmpeg Pillow }
```

安装后在「QQ 增强 → Telegram 贴纸包同步」中点「测试连接」，可同时检查 Bot Token 和转码环境。

## 与 LiteLoader 版的差异

- **配置与数据**：配置从 `LiteLoader.api.config` 改成数据目录下的本地 JSON，数据目录从 `LiteLoader.path.data\qq-enhance` 改到 `QQ userData\snowlora\qq-enhance`（见上一节）。
- **通信**：SnowLora 没有 preload / IPC，renderer 改走 console token 通道，并提供 `window.qq_enhance` 兼容层；琉璃的「卡片用浏览器打开」靠它避免重复处理。
- **Vue 实例**：LiteLoader 版由 renderer hook 注入 `element.__VUE__`，这里改为从 `#app.__vue_app__` 根 vnode 反向遍历、MutationObserver 回填。
- **设置页**：只在 QQ 设置窗里挂「QQ 增强」页（仍用 `setting-*` 标签 + CSS 重绘），主窗不再有齿轮按钮和页内对话框。
- **多窗口**：主窗、设置窗、独立聊天窗（`chatPoolWin=1` 的 `#/chat`）注入；无路由（空 hash / `#/`）、`#/av`、托盘、截图、登录窗、`hiddenWindow` 跳过；同一文档只注入一次。

## 已知限制

- **设置入口只有一处**：QQ 设置窗（`#/setting`）里的「QQ 增强」页。设置页在文档加载时就要求 URL 已带 `#/setting`；设置窗若先以空 hash 加载，需要等它跳到 `#/setting` 后才会注入。
- 防撤回只能恢复**加载器启动后**收到的消息，启动前的历史无法还原；它依赖对 `webContents.send` 的代理，属于侵入式 hook，不需要时请在设置里关掉。
- 同一 WebContents 的重复触发（`did-finish-load` / `dom-ready` / `did-navigate-in-page`）由页面内标记 + 主进程 in-flight Map 去重，不会重复执行 renderer；若注入当天 renderer 出错，本页不会自动重试（刷新窗口即可）。
- 复读、本地表情包会调用内核发送接口（与手动操作等价），不建议高频使用。
- 设置页的 `setting-*` 标签是轻量 CSS 重绘，不是 LiteLoader 原生组件；功能一致，观感有差异。

## 目录结构

```
snowlora-plugin.json  插件清单：id、版本、minSnowLora、两条规则（main.js / settings-hook.js）
main.js               主进程：配置读写、防撤回、pangu 与 sendNudge hook、桥接方法、窗口注入与去重、旧数据迁移
cloud-sync.js         GitHub 表情同步、分批提交和元数据合并
tg-sync.js            Telegram 贴纸包管理、增量下载和转码调度
tg-convert.py         将 Telegram 动态贴纸转为透明 GIF
settings-hook.js      设置窗创建钩子：让「QQ 增强」页在设置窗里挂上
renderer.js           由 main.js 注入页面的 renderer 包
settings-ui.js        设置页 UI 源，构建时拼进 renderer.js
vue-bridge.js         Vue 实例访问兼容层，构建时拼进 renderer.js
build.py              从 LiteLoader 版源码拼出 renderer.js
```

## 构建 renderer

`renderer.js` 由上游 LiteLoader 版源码拼成。`build.py` 的默认路径指向作者本地的备份目录，换机器后不存在，用前请显式传入 LiteLoader 版插件目录：

```powershell
python build.py <qq-enhance LiteLoader 版目录>
```

脚本会将 `settings-ui.js`、`vue-bridge.js` 拼入输出的基础 `renderer.js`。重新生成时需合回 SnowLora 版的表情同步、斜杠搜索、聊天图片菜单与自动更新设置。

## 验证斜杠搜索

安装 Playwright 及 Chromium 后运行 `node dev/sticker-search-browser.cjs`。脚本在独立页面模拟 QQ 输入框和表情列表，不会连接 QQ 或发送真实消息。可通过 `PLAYWRIGHT_MODULE` 和 `CHROMIUM_EXECUTABLE` 指定现有依赖和浏览器路径。

## 验证自动更新开关

运行 `node --test dev/automatic-updates.test.cjs` 可在模拟的 SnowLora 环境中检查插件启动、开关切换与配置兼容性，无需启动 QQ。

## 发布

```bash
node <snowlora-plugins>/tools/pack-plugin.mjs <插件暂存目录> --repo LilycleHeart/qqnt-enhance
gh release create "v<版本>" --repo LilycleHeart/qqnt-enhance "dist/qq-enhance-<版本>.zip"
```

这里**不需要** `--latest=false`：本仓库没有 LiteLoader 一键安装器，`releases/latest` 没有别的用途，SnowLora 版就是这个仓库的最新 release。

暂存目录只放根目录的运行脚本、`tg-convert.py`、`snowlora-plugin.json` 和 `README.md`。发布后将打包工具生成的 `dist/*.index-entry.json` 同步到[套件索引](https://github.com/LilycleHeart/snowlora-plugins)和 [SnowLuma 索引](https://github.com/SnowLuma/snowlora-plugins)，按各仓库的上架说明校验公开下载地址、文件大小与 SHA-256。

## 风险提示

移植机制本身不改 QQ 文件。**防撤回**（拦截消息、落盘）和**发送类**（复读、表情包、pangu）属于行为层面的修改，是否触发风控无法保证。建议默认关闭不用的项。

配置 GitHub 或 Telegram 同步后，手动测试连接、同步，或启用的自动同步触发时，插件会访问对应的 GitHub REST API 或 Telegram Bot API。未配置同步时，插件不会向这两个服务发起请求。

## 问题反馈

到 [Issues](https://github.com/LilycleHeart/qqnt-enhance/issues) 提。请附上 QQ 与 SnowLora 的版本号，以及数据目录里 `plugin.log` 的相关片段。

## 致谢

本插件基于加载器 [SnowLora](https://github.com/SnowLuma/SnowLora) 由 MliKiowa开发，SnowLuma 维护，MIT 许可。

暂停自动更新的配置开关参考了 [LiteLoaderQQNT-NoUpdate-reload](https://github.com/Simon404Error/LiteLoaderQQNT-NoUpdate-reload)。
