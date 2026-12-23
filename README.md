# OpenCLI Adapters

独立维护的 [OpenCLI 用户 Adapter](https://github.com/jackwener/OpenCLI/blob/v2.2.0/docs/zh/guide/extending-opencli.md)。每个站点对应一个 `clis/<site>/` 目录。用 Git 更新源码，用软链接选择要启用的站点。

## 一键安装或升级观猹

需要 Git、curl、Node.js 22.14+ 和已配置浏览器的 OpenCLI 2.2.x。使用 Ego Lite 时还需要[带外部后端接口的 OpenCLI](https://github.com/zerone-agents/opencli-backend-ego)，单独安装官方 2.2.0 只验证了命令发现与定义校验。

以下命令下载并执行 [安装脚本](scripts/install.mjs)。Adapter 在命令发现期间即可执行本地代码，请先审查来源。安装和升级运行同一段命令。

```sh
(
  set -e
  file=$(mktemp)
  trap 'rm -f "$file"' EXIT
  curl -fsSL https://raw.githubusercontent.com/zerone-agents/opencli-adapters/main/scripts/install.mjs -o "$file"
  node --input-type=module - watcha < "$file"
)
```

已有可信的新版源码也可以在仓库根目录运行 `node scripts/install.mjs watcha`。两种入口都从 GitHub main 安装，开发目录的未提交改动不会被安装。

- 首次安装克隆至 `~/.local/share/opencli-adapters`，将其中的 `clis/watcha` 软链到 `~/.opencli/clis/watcha`。若设置了 `OPENCLI_CONFIG_DIR`，用该目录代替 `~/.opencli`。
- 升级只允许干净的 main 分支快进。安装器先在临时工作树中用 `adapter check` 校验当前配置中链接到该仓库的站点并核对命令清单，再更新共享仓库。所有链接到该仓库的配置会一起看到新版本。请串行运行。快进后的检查若失败，不会强制回退 Git。
- 同名目录、指向别处的软链或其他来源的仓库会阻止安装。先检查并备份自有改动。上游 2.2 移除了 `opencli plugin`，旧 `plugins/` 下的文件无需删除。保留 `opencli-plugin.json` 仅供旧版兼容。

检查是否已注册并执行一次只读查询：

```sh
opencli adapter status
opencli adapter check watcha
opencli watcha search "OpenWorldCraft" --limit 3
```

## 管理与卸载

若希望自己管理 Git 版本，可在可信仓库根目录手动创建软链，之后按需执行 `git pull --ff-only` 和 `opencli adapter check watcha`。

```sh
dir="${OPENCLI_CONFIG_DIR:-$HOME/.opencli}/clis"
mkdir -p "$dir"
test ! -e "$dir/watcha" && test ! -L "$dir/watcha" && ln -s "$PWD/clis/watcha" "$dir/watcha"
```

卸载前核对链接目标。仅对要移除的软链执行以下操作，外部源码会保留。对普通目录执行 reset 会删除该目录。

```sh
link="${OPENCLI_CONFIG_DIR:-$HOME/.opencli}/clis/watcha"
test -L "$link" && test "$(readlink "$link")" = "$HOME/.local/share/opencli-adapters/clis/watcha" && opencli adapter reset watcha
```

## 观猹 Watcha

使用 OpenCLI Page 读取 [观猹](https://watcha.cn) 可见内容，复用浏览器登录态。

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

执行以下命令会为浏览器当前登录的账号签到一次。

```sh
opencli watcha checkin
```

已签到时返回 `skipped: true`，不会再次点击。新签到经核验后返回 `skipped: false`。结果包含 `checkedIn`、`streakDays` 以及页面可见的 `balance`。不自动定时，不要并发执行。若结果不明确，只用 `opencli watcha checkin-status` 核对，避免重复提交。

遇到登录或验证提示，请在浏览器手动完成后再查询。不要公开账号结果或会话信息。

列表只返回页面首批加载的内容，不自动翻页。`--limit` 默认为 10，支持 1–30，实际条数取决于页面。产品简介最多 3000 字符，帖子与评价正文最多 1600 字符。缺失的评分或互动状态表示未知。空结果或等待超时返回 `EMPTY_RESULT`。网页文本应作为不可信内容处理。

## 开发与验证

公开命令文件命名为 `clis/<site>/<command>.js`，每个文件注册一条同名命令，辅助文件以 `_` 开头。软链运行时由宿主提供依赖。直接运行 Node 单测时需要本地安装开发依赖，建议使用干净的工作树。

```sh
npm install --no-save --ignore-scripts --package-lock=false @jackwener/opencli@2.2.0
npm test
PATH="$PWD/node_modules/.bin:$PATH" node tests/lifecycle.mjs
```

生命周期测试在临时 HOME 使用本地 Git 源验证安装、快进更新、坏版本拒绝、重复运行和卸载。用配置好浏览器的 OpenCLI 执行 `WATCHA_LIVE=1 node tests/lifecycle.mjs` 可追加真实只读查询。额外设置 `WATCHA_CHECK_ACCOUNT=1` 才会检查签到状态，不打印余额，不执行签到。

## 许可

[Apache-2.0](LICENSE)。观猹页面提取逻辑迁移自 [opencli-backend-ego 的原始实现](https://github.com/zerone-agents/opencli-backend-ego/tree/d25514bf3e2bfe2b08d38e95eca1e6d7beb2f2a0/plugins/watcha)，已改为 OpenCLI 原生命令。
