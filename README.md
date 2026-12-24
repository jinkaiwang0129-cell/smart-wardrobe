# 衣境 · 智能电子衣柜 (Smart Wardrobe PWA)

个人轻量化手机端电子衣柜与虚拟假人试穿助手，采用 **GitHub Pages + Supabase 免费版** 零服务器架构（可直接复用现有 Supabase 项目与账号）。

## 核心功能

- **2.5D 拟物衣柜 / 货架双视图**：支持横向挂衣浏览、货架网格检索、按房间与关键字搜索。
- **清晰存放位置备注**：每件单品直接绑定「存放房间」与自由位置备注（如 `主卧衣柜 · 右边第二格`），随时一键切换 `在衣柜 / 待洗晾晒 / 换季收纳`。
- **3 秒极速入库**：支持手机拍照、相册/淘宝截图导入（电脑端支持 `Ctrl+V`），内置：
  - 浏览器本地免费 AI 抠图（`@imgly/background-removal`）
  - 电商白底图 0.2 秒快速去背
  - 中转站 AI 一键熨平变纯白底标准商品图（约 ¥0.03/张）
  - DeepSeek API 自动识图填表
- **175cm 可调身高男性假人穿搭台**：
  - 默认 175cm 纯白无脸男模（160~195cm 身高比例实时可调，支持切换女模或自传全身照）
  - 0 延迟实时 2D 人台叠穿 & 平铺搭配
  - **买前先试穿**：直接临时导入网购商品图，与衣柜现有裤子鞋子一起试穿，满意再一键收入衣柜
  - **中转站多图 AI 试穿**：兼容 `nano-banana-3`、`gpt-image-2.6-sunburst`、`gpt-image-2`、`gpt-image-1.5` 等 OpenAI 格式中转站模型（自动适配 `/chat/completions` 与 `/images/edits` 协议），同时保留 0 元「导出免费试穿包」兜底工作流
  - **DeepSeek 灵感搭**：结合衣柜现有单品自动推荐整套组合
- **穿搭集 & 取衣清单**：点开保存的穿搭方案，直接列出每件单品所在房间和位置备注，并支持每日穿着打卡。

## 本地运行

```bash
npm install
npm run dev
```

## 免费云端部署（GitHub Pages + Supabase）

1. **云端数据库与图床**：打开你的 Supabase 控制台 → `SQL Editor` → 复制运行 [`supabase/wardrobe_schema.sql`](supabase/wardrobe_schema.sql)（直接复用现有项目与登录账号，不会影响其他表）。
2. **托管到 GitHub Pages**：将本仓库推送至 GitHub，在仓库 `Settings → Pages` 将 Source 设为 **GitHub Actions**，`.github/workflows/deploy-pages.yml` 会自动构建部署。
3. **手机添加到主屏幕**：用手机 Safari / Chrome 打开 GitHub Pages 网址 →「添加到主屏幕」，即可像原生 App 一样全屏使用。
