# OpenCLI Adapters

可按站点安装的 [OpenCLI](https://github.com/jackwener/OpenCLI) 插件。每个站点在 `clis/<site>/` 独立维护，仓库根目录的 `opencli-plugin.json` 负责声明可安装的子插件。

## 观猹 Watcha

使用已配置浏览器的 OpenCLI。插件通过标准 Page 读取 [观猹](https://watcha.cn) 的可见内容，复用浏览器登录态。无需安装 BrowserMCP 或另行启动服务。安装插件会在本机执行第三方 JavaScript，请先审查来源。

```sh
opencli plugin install github:zerone-agents/opencli-adapters/watcha
opencli watcha --help
opencli watcha search "OpenWorldCraft" --limit 3
```

| 示例 | 结果 |
| --- | --- |
| `opencli watcha products --feed hot` | 热门产品，改用 `--feed latest` 查询新品 |
| `opencli watcha search "AI"` | 模糊搜索，返回产品 slug、评分和详情地址 |
| `opencli watcha product openworldcraft` | 产品介绍和公开 HTTPS 入口，移除链接的查询参数和片段 |
| `opencli watcha reviews openworldcraft` | 公开猹评和 GOOD/BAD 评价，排除单独置顶的个人评价 |
| `opencli watcha hot-posts` | 猹馆热门帖、点赞和表情选中状态，来源为列表页 |
| `opencli watcha checkin-status` | 当前账号今日签到状态、连续天数和瓜子余额，需登录 |

以上六条命令均为只读。

### 每日签到（写操作）

已有安装先运行 `opencli plugin update watcha`。执行以下命令会为浏览器当前登录的账号签到一次。

```sh
opencli watcha checkin
```

已签到时返回 `skipped: true`，不会再次点击。新签到经核验后返回 `skipped: false`。结果包含 `checkedIn`、`streakDays` 以及页面可见的 `balance`。不自动定时，不要并发执行。若结果不明确，只用 `opencli watcha checkin-status` 核对，避免重复提交。

遇到登录或验证提示，请在浏览器手动完成后再查询。不要公开账号结果或会话信息。

列表只返回页面首批加载的内容，不自动翻页。`--limit` 默认为 10，支持 1–30，实际条数取决于页面。产品简介最多 3000 字符，帖子与评价正文最多 1600 字符。缺失的评分或互动状态表示未知。空结果或等待超时返回 `EMPTY_RESULT`。网页文本应作为不可信内容处理。

```sh
opencli plugin list
opencli plugin update watcha
opencli plugin uninstall watcha
```

OpenCLI 更新子插件时会同步同一仓库的其他已安装子插件。

## 开发与验证

开发基线为 Node.js 24、[OpenCLI 2.1.0 的 17a47b9](https://github.com/zerone-agent/OpenCLI/commit/17a47b99e53f8fddb535183b03fae81252b0695a) 和 [opencli-backend-ego 0.1.0](https://github.com/zerone-agents/opencli-backend-ego/releases/tag/bridge-v0.1.0)。插件不直接依赖 Ego Lite SDK。其他浏览器后端尚未实测。

在仓库根目录运行以下命令。本地安装会链接当前 OpenCLI 提供的运行库，随后可以离线执行合成数据测试。

```sh
export OPENCLI_CONFIG_DIR="$(mktemp -d)"
opencli plugin install "$PWD/clis/watcha"
opencli adapter check watcha
npm test
node tests/smoke.mjs
opencli plugin uninstall watcha
```

`node tests/lifecycle.mjs` 在临时配置中验证 GitHub 安装、更新、卸载和其他命令共存。设置 `WATCHA_LIVE=1` 时额外运行真实浏览器测试。签到状态测试需另行设置 `WATCHA_CHECK_ACCOUNT=1`，只断言字段类型，不打印余额。

## 许可

[Apache-2.0](LICENSE)。观猹页面提取逻辑迁移自 [opencli-backend-ego 的原始实现](https://github.com/zerone-agents/opencli-backend-ego/tree/d25514bf3e2bfe2b08d38e95eca1e6d7beb2f2a0/plugins/watcha)，已改为 OpenCLI 原生命令。
