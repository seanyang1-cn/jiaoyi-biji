# 交易笔记

这是一份可以定期打开的个人交易笔记站点，用来回看每月最值得记住的 Case Study 和心态笔记。内容是整理自阿豬搵錢日記的学习笔记，不是公开转载，也不是交易建议。

界面采用 [shadcn/ui](https://ui.shadcn.com/) 的 sidebar-01 布局：左边是栏目标题，右边是正文。笔记写在 `src/data/notes.ts` 里，之后要加新的月份或文章，改这一份数据即可。

侧栏另有始终可见的“我的交易”分组：交易概览、个人复盘。

- `/trading`：单页交易概览，含 KPI、累计胜率和标签表格；表格标签通过 URL 同步：`?tab=positions`（默认）、`?tab=closed`、`?tab=stats`。当前持仓显示 Excel 的 23 个业务栏目，可展开交易明细。
- `/trading/reviews`：个人复盘列表，详情在文章布局中阅读。
- 旧的 `/trading/positions`、`/trading/closed` 会 replace 重定向到对应标签，不再单独维护页面。

交易页面使用官方 [new-york-v4/dashboard-01](https://ui.shadcn.com/view/new-york-v4/dashboard-01) 的布局和组件尺寸，数据来自 `public/trading/snapshot.json`，不在浏览器重新计算账本口径。Remain 总 R 读取工作簿 `持仓!I4` 的保存缓存，缺失时显示破折号。

本机编辑需要通过源项目的本地服务打开本页面；普通静态站点只读。编辑服务同时提供生产构建和同源 API，见下一节。

## 安装

需要 Node.js 20 或更新版本（`npm run test:trading` 使用 Node 内置 TypeScript 类型剥离，建议 Node 24）。

```bash
cd jiaoyi-biji
npm install
```

## 本地打开

开发时用：

```bash
npm run dev
```

终端里会给出本地地址，默认是 `http://localhost:5173`。浏览器打开即可，改文件后页面会自动刷新。

预览生产构建用：

```bash
npm run build
npm run preview
```

`npm run preview` 同样会给出本地地址，用来确认打包后的站点能否正常打开。

本机开发下，启动数据库服务后整页刷新即可看到最新数据；静态预览只显示明确标注时间的只读快照。


## 本机交易网站服务（数据库版）

交易数据主来源是源项目的 SQLite 数据库 `outputs/trading_web/trading.sqlite`，不再读写 Excel。只在 Mac 本机使用，服务只监听 `127.0.0.1`：

```bash
cd ../jiaoyi-biji
npm run build
cd ../trade_journal_v2
node automation/trading_web_service.mjs \
  --db outputs/trading_web/trading.sqlite \
  --target-project ../jiaoyi-biji \
  --port 5202
```

打开 `http://127.0.0.1:5202/trading`。页面通过同源 `/api/trading/state` 读取 `schemaVersion: 2` 的完整数据，可维护持仓的 Initial Stop、Moving Stop、Target、Theme、TradeType、Notes，维护交易计划（新增／编辑／取消／历史）、风险比例，并从固定目录 `ibkr_reports` 扫描导入报表。所有写入都携带 revision，在单一事务内校验、计算并递增版本；失败整体回滚。

已平仓历史和既有 EpisodeKey、顺序、进出场时间、复盘链接保持不变。新轮次的初始风险在首次入库时冻结，之后不随止损、计划或风险比例变化。缺少初始风险的历史轮次在“全部已平仓”页可补录一次，补录后固定。

服务不可用或直接打开静态预览时，页面回退到 `public/trading/snapshot.json` 并明确标注为只读快照，不参与编辑。`node:sqlite` 需要 Node 24.14.1（本机已确认）。

初始化／重建数据库（仅首次，已有正式库会被拒绝覆盖）。历史冻结行读归档工作簿，手工字段（止损、Theme 等）默认读取当前工作簿，避免丢失后续网页编辑：

```bash
node automation/trading_migrate.mjs \
  --workbook outputs/trade_journal_excel/IBKR_Trade_Journal_Auto.xlsx.bak-web-<时间>-<pid>.xlsx \
  --settings-workbook outputs/trade_journal_excel/IBKR_Trade_Journal_Auto.xlsx \
  --db outputs/trading_web/trading.sqlite
```

备份与恢复：先停止服务，把 `outputs/trading_web/trading.sqlite`（含同目录 `-wal`/`-shm`，若存在）复制到安全位置；恢复时同样在服务停止状态下复制回去。不要把数据库放进网站公开目录或提交到 Git。

修改前端后需要重新执行 `npm run build` 再启动服务。

## 只读快照回退

`public/trading/snapshot.json` 仅用于本机服务未运行时的只读回退，不再由每日导入更新。需要刷新只读快照时，可临时运行迁移脚本生成新库，再由服务读取；编辑、计划和导入始终以数据库为准。
