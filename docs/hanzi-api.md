# 汉字共享资料维护 API

Cloudflare Pages Functions 提供 `/api/hanzi`。共享字库保存在 D1 的 `hanzi_catalog` 表中，维护请求写入后立即生效，字库、字卡和默认演化树通过公开的 `/api/hanzi-data` 读取，不需要重新部署。每次写入都把被替换的版本连同操作人存入 `hanzi_catalog_history`（保留最近 200 版），可用于核对和回滚。浏览器里的个人编辑继续保存在本机。

本资源使用 [Suphy 站点 API 的通用配置](maintenance-api.md)。Agent 请求携带 `Authorization: Bearer <Agent 令牌>`，操作权限在[令牌配置页](maintenance-api.md#管理-agent-令牌)中设置。

## 读取

`GET /api/hanzi` 返回 `{ "revision": "...", "dataset": { ... } }`。字库记录在 `dataset.entries`，主题在 `dataset.groups`，树根和有序的直接子节点在 `dataset.tree`。读取当前的 `revision` 后再提交改动。

```sh
curl --fail-with-body 'https://suphy.pages.dev/api/hanzi' \
  -H "Authorization: Bearer ${SUPHY_AGENT_TOKEN}"
```


有字库权限时返回 `entries` 和 `groups`。有演化树权限时返回 `tree`。只授权其中一项的令牌会收到对应的数据部分。

## 更新

`PATCH /api/hanzi` 接收 `revision` 与按顺序执行的 `operations` 数组，最多 50 条。示例先从字库添加「栖」，再挂到树上的「木」下。

```json
{
  "revision": "<替换为 GET 返回的 revision>",
  "operations": [
    {
      "type": "character.upsert",
      "character": "栖",
      "fields": { "py": "qī", "en": "perch · roost", "st": 10, "example": "栖息" },
      "groups": ["nature"]
    },
    {
      "type": "tree.setParent",
      "character": "栖",
      "parent": "木"
    }
  ]
}
```

```sh
curl --fail-with-body -X PATCH 'https://suphy.pages.dev/api/hanzi' \
  -H "Authorization: Bearer ${SUPHY_AGENT_TOKEN}" \
  -H 'Content-Type: application/json' \
  --data-binary @update.json
```

| 操作 | 规则 |
| --- | --- |
| `character.upsert` | 新字需要 `py`、`en`、`st`。已有字只改传入的字段。可选字段为 `example`、`explain`、`trad`、`tradSt`、`words`、`sentence`、`pic`。`words` 是 1–8 个 `[词组, 拼音, 英文]` 三元组组成的数组，`sentence` 是一个 `[中文, 拼音, 英文]` 三元组，`pic` 是 `[文件名, 重复次数]`（文件名须为小写字母、数字与连字符加 `.png`/`.webp`/`.jpg`，次数 1–20；文件先经下面的图片上传接口存入媒体桶）。用 `null` 清空可选字段，繁体字及其笔画数须成对设置或清空。传 `groups` 会设置该字的主题归属。新字省略主题时进入补充字。 |
| `tree.setParent` | 将字添加到树中或移动到新的父节点下，并保留它的后代。父节点必须已在树中。可用从 0 开始的 `position` 指定在目标子节点列表中的位置。 |
| `tree.removeNode` | 从树中移除一个字，直接子字移到上一级，该字仍在字库。 |
| `character.remove` | 从共享字库和主题中移除一个字，同时应用上述树节点移除规则。 |

写操作分别要求字库或演化树的读写权限。删除仍在树上的字会同时修改两份资料，因此需要两项读写权限。若批次中有操作超出权限，返回 `403`，整批均不写入。

一批操作全部通过校验后才会写入。根节点保留，回环、缺失引用和无效字段会返回 `422`，`operationIndex` 指向从 0 开始的出错位置。版本过期或写入期间发生冲突时返回 `409`，重新读取并核对改动后再提交。

成功响应返回新的 `revision`、`committed: true`，以及 `characters`：本批涉及的每个字写入后的记录（已移除的为 `null`）。内容无变化时返回 `committed: false`，现有版本号继续有效。

## 上传示意图

有字库读写权限的令牌可把图片存入媒体桶，再用 `character.upsert` 的 `pic` 字段挂到字上。`POST /api/media?name=<文件名>` 直接接收图片字节，`Content-Type` 须与扩展名一致（`.png`、`.webp`、`.jpg`），大小 2 MB 以内，文件名只用小写字母、数字与连字符。同名文件已存在时返回 `409`。只有管理员可以加 `overwrite=1` 替换已有文件，Agent 令牌只能上传新文件名。

```sh
curl --fail-with-body -X POST 'https://suphy.pages.dev/api/media?name=hz-cat.png' \
  -H "Authorization: Bearer ${SUPHY_AGENT_TOKEN}" \
  -H 'Content-Type: image/png' \
  --data-binary @hz-cat.png
```

成功返回 `{ "key": "hz-cat.png", "url": "/media/hz-cat.png", "size": 12345, "contentType": "image/png" }`。随后在 PATCH 里给目标字设置 `"pic": ["hz-cat.png", 1]` 即可，次数大于 1 时字卡重复显示该图。

若后续 PATCH 失败，可用 `DELETE /api/media?name=<文件名>` 删除刚上传的图片。只允许删除 `hz-` 开头且字库中没有引用的图片，仍被引用时返回 `409`。
