# writing-studio

[English](README.en.md)

本地长篇小说写作面板：单用户、只绑定 `127.0.0.1`，直接读写你自己的 Markdown vault（与 Obsidian 兼容），面板自身的数据（SQLite）完全隔离在 vault 之外。

## 先看这两条

- **界面和 AI 提示词只有简体中文。** 项目配置里的 `localePreset` 只影响侧栏小节标题和 lint 规则（`en` 没有内置规则）。
- **没有身份验证。** 面板只在本机监听，但同一台机器上的其他进程都能读写你的 vault，也能用你配置的 AI CLI 花掉你的账号额度。详见 [SECURITY.md](SECURITY.md)。

## 这是什么

- **vault 编辑与草稿**：面板按项目配置列出章节树，可以改正文、草稿、你声明的侧栏文件和关系表。文件在别处改过时，保存会被拦下，不会覆盖。草稿也写在 vault 里，Obsidian 能看到。
- **侧栏**：显示设定索引、角色、写作状态和伏笔，文件在别处改动后会自动刷新。标为作者专属的内容不会放进写手 AI 的上下文，标记文字由 `authorOnlyMarkers` 配置。
- **改写与版本**：AI 改写先以对比形式显示，你确认后才进编辑器，再保存才写回 vault。改写前后和保存过的内容都有记录，可以对比和恢复。
- **设定冲突检查**：让 AI 对照设定检查当前章节，把矛盾列在面板里。
- **AI 后端**：支持 Claude Code、Codex、OpenCode、Grok CLI 和 Pi。内置的 `echo` 不需要外部程序，适合先试一遍流程。外部 CLI 目前只能用写手（writer）profile；规划（planner）profile 只有 `echo` 支持。
- **关系图**：项目配置了 `graph` 后，用图显示人物、地点等之间的关系。关系只来自你写的 Markdown 表格。默认显示与当前文档相关的局部 2D 图，可以切到全局 3D 图或列表。图数据不会自动交给 AI。写法见[关系表说明](docs/design/2026-07-22-worldgraph.md)。

## 你需要什么

- Node.js ≥ 22
- pnpm 11.5.2（仓库用 Corepack 声明了精确版本，`corepack enable` 后自动拿到对应版本）
- 一个想拿来写作的 Markdown vault（没有也行，仓库自带最小示例）
- macOS，如果你要用 Claude、OpenCode、Grok 或默认模式的 Codex 写作：它们靠 macOS 的 `sandbox-exec` 隔离文件访问。`echo`、`pi` 和 `WRITING_STUDIO_CODEX_SANDBOX=native` 的 Codex 不限平台，隔离程度见 [SECURITY.md](SECURITY.md)

## 安装

```bash
git clone https://github.com/lepetitprince716-prog/writing-studio-oss.git
cd writing-studio-oss
corepack enable
pnpm install
```

## 首次运行

clone 后可以直接 `pnpm dev`：如果还没有 `data/registry.json`，服务端会正常启动，`GET /api/projects` 返回空数组，不扫描也不修改任何 vault。想看到内容，先登记一个项目：

```bash
cp data/registry.example.json data/registry.json
pnpm dev
```

然后在浏览器打开 `http://localhost:5183`。

`registry.example.json` 默认启用仓库自带的最小示例 vault（`examples/basic-vault`）：一章正文、一份设定索引、一张角色卡、一份写作状态记录、一份两节点的关系网，全部是占位内容。请保留写作状态文件：`graph.stopSourceId` 指向它，缺了它，关系图的 writer 视角会报错。想从空列表开始，把这条目的 `enabled` 改成 `false`。

## 指向你自己的 vault

有两种方式登记一个真实项目。

**方式一：手写 registry 条目。** 编辑 `data/registry.json`，新增一条指向你 vault 的记录，再在 vault 内放一份 `.writing-studio/project.json`（可从 `examples/basic-vault/.writing-studio/project.json` 复制后按自己的目录结构调整）。两处的项目 id 必须一致。

**方式二：用脚手架命令生成空骨架并自动登记：**

```bash
pnpm --filter @writing-studio/server create-project -- \
  --id my-novel --name "项目显示名" --vault /absolute/path/to/your-vault --locale zh-CN
```

`--locale` 接受 `zh-CN`（默认）或 `en`；它决定骨架里的文件名和标题，以及用哪套 lint 规则，不会让界面或 AI 提示词变成英文。骨架里的设定索引与角色卡示例条目只是待填标记，填入真实内容或把示例复制到注释外之后请删掉标记本身。新项目的写作状态停点默认为空：这时作者视角能看到完整关系图和一条「还没有停点」的提示，writer 视角是空的。在停点段落写入章节引用后，writer 视角才显示截至该章的内容；只新建章节不会推进停点。

`vaultRoot` 可以写绝对路径，也可以写相对 `registry.json` 所在目录的路径。

手写或改过 `project.json` 之后，可以用 `pnpm --filter @writing-studio/server validate-config -- <绝对路径的 vault 根目录> [--json]` 单独校验它——只读检查 schema 和跨字段约束（比如 `graph.stopSourceId` 能否解析），不修改任何文件。

## 配置一个项目

vault 内的 `.writing-studio/project.json` 描述项目结构。下面是常用字段的节选，不能直接当完整文件用；完整示例在 `examples/basic-vault/.writing-studio/project.json`：

```jsonc
{
  "schemaVersion": 1,
  "id": "项目标识符，须与 registry 条目一致",
  "displayName": "项目显示名",
  "localePreset": "zh-CN",           // 或 "en"；见上面的说明
  "contentTree": { "root": "正文目录名", "levels": [ /* 章节树层级模式 */ ] },
  "draftsDir": "草稿目录名",
  "sidebarSources": [ /* 侧栏数据源：设定索引、角色卡、写作状态等 Markdown 文件的解析规则 */ ],
  "graph": { "schemaVersion": 1 /* 可选，声明后启用只读关系图 */ },
  "aiProfiles": {
    "writer": { "readable": ["允许 AI 读取的 glob"], "forbidden": [], "contextSources": ["自动注入的侧栏数据源 id"] },
    "planner": { /* 必填，字段同 writer；外部 CLI 目前用不到，照抄示例即可 */ },
    "defaultProfile": "writer"
  },
  "defaultAgentId": "默认使用的 agent id，如 echo"
}
```

几个安全相关的字段值得记住：

- `aiProfiles.<name>.readable` / `forbidden`：glob allow/deny，deny 始终优先。
- `contextSources`：每轮自动注入模型上下文的侧栏数据源，作者专属内容会先被过滤，`plain` 类型的数据源不能自动注入。
- `lint`：自定义 style 规则、按 id 禁用内置规则、替换成语堆叠检测词表。
- `graph`：需要自己的 `schemaVersion`（当前 1）、关系文件路径，以及可解析停点的数据源 id；不配置就不暴露关系图入口。

写作状态数据源（`sidebarSources` 里 `parserConfig.kind` 为 `writingStatus` 的条目）按 `parserConfig.sectionHeadings` 里的标题名去写作状态文件里找对应小节；不写这个字段时，各小节按 `localePreset` 对应语言的默认标题匹配（`zh-CN` 下故事线小节默认标题是「故事线」，其余小节同理）。如果你的写作状态文件用了别的标题——不管是历史遗留还是自定义习惯——把实际标题填进 `sectionHeadings.storylines`（以及其他对应字段：`stopPoint`、`activeForeshadow`、`characterOneLiners`、`redLines`、`expressionBaseline`），解析才认得出来。

全部字段以 `packages/contract` 里的 zod schema 为准。

## 运行

```bash
pnpm dev          # 并行启动 server + web，开发模式
pnpm build        # web 生产构建
```

常用环境变量覆盖：

```bash
WRITING_STUDIO_DATA_DIR=/absolute/path      # 面板自有数据（SQLite、registry）的落盘位置，默认仓库内 data/
WRITING_STUDIO_REGISTRY_PATH=/absolute/path/to/registry.json   # 只改 registry 文件位置
WRITING_STUDIO_PORT=8787                    # server 端口
WRITING_STUDIO_WEB_PORT=5183                # web 端口，Vite 会把 API/WebSocket 代理到上面的 server 端口
WRITING_STUDIO_RUN_TIMEOUT_MS=600000        # 对话/改写等单次 Agent CLI 调用超时，默认 300000（5 分钟）
WRITING_STUDIO_GENERATE_TIMEOUT_MS=900000   # 整章生成（generate 来源的 run）超时，默认 600000（10 分钟）
```

不要提交个人的 `data/registry.json` 或任何 `.sqlite` 文件，`.gitignore` 已经排除了它们，唯一保留的模板是 `data/registry.example.json`。

正文编辑器优先使用本机安装的 `LXGW WenKai`（霞鹜文楷），未安装时依次回退到思源宋体、系统宋体。不联网加载字体，想用就自行安装。

## 接一个 AI 后端

内置 `echo` 后端不需要任何外部程序，适合先跑通整条 UI/API 流程。要接真实模型，给对应 CLI 配置可执行文件路径：`WRITING_STUDIO_CLAUDE_PATH`、`WRITING_STUDIO_CODEX_PATH`、`WRITING_STUDIO_OPENCODE_PATH`、`WRITING_STUDIO_GROK_PATH` 默认从 `PATH` 按裸命令名查找；`WRITING_STUDIO_PI_PATH` 默认是 `~/.local/bin/pi`（绝对路径，不查 `PATH`）。所有路径都可以显式覆盖：

```bash
WRITING_STUDIO_CLAUDE_PATH=/path/to/claude \
WRITING_STUDIO_CODEX_PATH=/path/to/codex \
WRITING_STUDIO_CODEX_SANDBOX=seatbelt \
WRITING_STUDIO_OPENCODE_PATH=/path/to/opencode \
WRITING_STUDIO_GROK_PATH=/path/to/grok \
WRITING_STUDIO_PI_PATH=/path/to/pi \
pnpm dev
```

面板会逐个探测这些 CLI，只让你选当前可用的。

模型目录只是选择器提示，不是白名单。想覆盖某个 agent 的预设模型列表，在面板数据目录（`WRITING_STUDIO_DATA_DIR`，默认 `data/`）新增 `agent-models.json`：

```json
{
  "opencode": [
    { "id": "provider/model-id", "label": "自定义显示名", "isDefault": true }
  ]
}
```

安全模型与凭据边界（哪些进程能读写你的 vault、AI CLI 用谁的凭据跑）见 [SECURITY.md](SECURITY.md)。

## 测试

```bash
pnpm typecheck    # 全仓类型检查（contract 变更的门禁）
pnpm test         # contract + server + web 全部工作区的测试
pnpm verify       # typecheck → build → test，按顺序跑
```

有些测试只在 macOS 上运行，在其他平台显示 skipped 是正常的。可选的测试开关见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 参考文档

- [SECURITY.md](SECURITY.md) — 威胁模型、身份验证边界、沙箱平台限制、AI CLI 凭据模型
- [CONTRIBUTING.md](CONTRIBUTING.md) — 开发环境、`pnpm verify`、工作区结构
- [docs/design/2026-07-22-worldgraph.md](docs/design/2026-07-22-worldgraph.md) — 关系图的 Markdown 表格怎么写、时间和可见性字段的含义、`graph` 配置
- [docs/design/2026-07-24-context-menu.md](docs/design/2026-07-24-context-menu.md) — 面板内右键菜单的组件、定位与各交互面规范
- `examples/basic-vault/` — 最小可运行的 vault 模板，含项目配置示例

## License

[MIT](LICENSE)
