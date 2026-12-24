# 关系图：怎么写关系表

关系图显示人物、地点、组织等之间的关系。关系只来自 vault 里的一个 Markdown 文件，路径由 `graph.relationsFile` 指定。用脚手架新建的中文项目默认叫 `关系网.md`，英文项目叫 `relationship-graph.md`。

## 1. 在面板里怎么用

图是只读的，可以浏览、搜索、筛选，也可以点开出处。要改关系，就关掉图，在编辑器里改这个 Markdown 文件。

默认显示与当前文档相关的局部 2D 图，展开 1 层，最多 3 层；也可以切到全局 3D 图或列表。

普通的 Obsidian 双链不会自动变成关系。在关系表里，双链只用来写章节和出处。

关系图不会自动交给 AI。勾选“writer-safe 预览”会切到 writer 视角，只显示截至停点可以公开的内容，不等于 AI 实际收到的上下文。

## 2. 表格怎么写

文件里可以有四个表格章节：节点类型、关系类型、节点、关系。只有“关系”必需。中文和英文的章节名与表头都能识别，还可以用 `graph.aliases` 追加自己的叫法。

```markdown
# 关系网

## 节点类型

| ID | 名称 | 视觉族 |
| --- | --- | --- |
| character | 人物 | character |

## 关系类型

| ID | 名称 | 视觉族 | 有向 | 反向名称 |
| --- | --- | --- | --- | --- |
| ally | 盟友 | custom | false | 盟友 |
| owns | 持有 | item | true | 持有者 |

## 节点

| ID | 名称 | 别名 | 类型 | 生效章 | 揭示章 | 失效章 | 可见性 | 置信 | 出处 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| char:roleA | 角色A | RoleA | character | @start | [[正文/第一部/第1章.md\|第1章]] | | public | confirmed | [[角色设定.md#角色A\|角色A]] |
| char:roleB | 角色B | RoleB | character | @start | [[正文/第一部/第3章.md\|第3章]] | | public | confirmed | [[角色设定.md#角色B\|角色B]] |

## 关系

| ID | 源 | 关系 | 目标 | 生效章 | 揭示章 | 失效章 | 可见性 | 置信 | 出处 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| rel:r001 | @char:roleA | ally | @char:roleB | [[正文/第一部/第3章.md\|第3章]] | [[正文/第一部/第5章.md\|第5章]] | | public | confirmed | [[正文/第一部/第5章.md#示例小节\|第5章]] |
```

通用英文模板位于 `examples/basic-vault/relationship-graph.md`。

写错的地方会列在关系图的“图体检”里。

### 2.1 ID、类型与两端

- 每个节点和每条关系都要有 ID，例如 `char:roleA`、`rel:r001`。ID 可用英文字母、数字和 `. _ : / -`，最长 128 个字符。改显示名称时，ID 保持不变。
- 节点类型和关系类型的 ID 自己起，没有固定清单。
- `视觉族` 只决定颜色和图例，可用的值是 `character`、`faction`、`place`、`item`、`event`、`skill`、`species`、`rule`、`foreshadow`、`custom`、`unknown`。
- `有向` 写 `true` 或 `false`。`反向名称` 是从目标往回读时的叫法，无向关系写成和名称一样即可。
- `源` 和 `目标` 优先写 `@ID`，也可以写唯一的名称或别名。找不到时会自动补一个节点并给出警告；同名的有多个时，这条关系不会显示。
- 多个 `别名` 或多个 `出处` 用分号隔开，半角全角都行。
- 表格里的双链要把 `|` 写成 `\|`。

### 2.2 三个时间字段

- `生效章`：从哪一章起，这个人物或关系在故事里成立。
- `失效章`：从哪一章起不再成立，这一章本身已经算失效。
- `揭示章`：正文在哪一章告诉读者。writer 视角按它决定能不能显示。

时间可以写章节双链、`@start` 或留空。`@start` 表示故事开始前就成立，留空表示未知。全书统一编号的项目可以直接写章号；每卷重新编号的项目要写双链。`失效章` 必须晚于 `生效章`。

### 2.3 可见性、置信与出处

- `可见性` 写 `public` 或 `authorOnly`。
- `置信` 写 `confirmed`、`inferred` 或 `question`。
- writer 视角只显示同时满足以下条件的内容：`public`、`confirmed`、到停点为止已经生效、已经揭示并且还没失效、关系的两端都可见。生效章或揭示章留空的不显示。
- `出处` 写双链，例如 `[[正文/第二部/第71章.md#某标题|第71章]]`。文件或标题不存在，或者同一文件里有重复标题，都会列进“图体检”。

## 3. 项目配置

在 `.writing-studio/project.json` 里加上 `graph`，关系图入口才会出现：

```json
{
  "graph": {
    "schemaVersion": 1,
    "relationsFile": "relationship-graph.md",
    "stopSourceId": "writing_status",
    "typeSources": [
      { "sourceId": "characters", "defaultTypeId": "character" },
      {
        "sourceId": "setting_index",
        "sectionTypeIds": { "Places": "place", "Factions": "faction" }
      }
    ],
    "aliases": {
      "sections": { "relations": ["Relationships"] },
      "relations": { "revealedAt": ["Revealed in"] }
    }
  }
}
```

- `relationsFile`：vault 内的相对路径，以 `.md` 结尾。不能是绝对路径，不能含 `..`，路径上也不能有符号链接。
- `stopSourceId`：写作状态数据源的 id，关系图从那里读停点。停点有多个章节引用，或者找不到对应章节时，writer 视角会报错。没写停点时，writer 视角是空的。
- `typeSources`：从哪些侧栏数据源补充节点。每项写 `defaultTypeId`、`sectionTypeIds` 或两者都写；`sectionTypeIds` 按小节标题决定类型。
- `aliases`：追加章节名和表头的叫法。写错的键会让项目配置无效。

一张图最多 5,000 个节点、15,000 条关系，超过会报错。全局 3D 图超过 1,000 个节点或 3,000 条关系时只显示一部分。
