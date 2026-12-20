<p align="center"><img src="nnk_box.webp" width="96" alt="大魔女图书馆"></p>

# 大魔女图书馆 · Manosaba Library

《魔法少女的魔女审判》玩家自发的非官方资料站。**main 是 Astro 重写的新站。** 旧站只保留在 `v1` 分支。

在线访问：<https://qwqsakuya.github.io/Manosaba-Library/>

## 新站包含

- 记忆剧场、选景与我的片单
- 剧情图谱、时间轴与 ADV 阅读器
- 13 位人物的完整档案、记录·规定、证物图鉴
- 绘像展厅、语音与音乐、全素材索引、立绘工坊
- 台词生成器、我的图书馆（收藏 / 笔记 / JSON 备份）

## 本机开发

需要 Node 22.23.4 或更新版本。

```bash
npm ci
npm run dev
npm run check
npm run build
npm run preview -- --host 127.0.0.1 --port 4324
```

GitHub Pages 从 `main` 用 Actions 部署，使用仓库子路径构建：

```bash
SITE_BASE=/Manosaba-Library/ npm run build
```

`dev` 时站点在 <http://127.0.0.1:4322/>。页面使用 hash 路由；例如 `#story/act01/0101Adv02/timeline`、`#gallery`、`#workshop/ema`、`#library`。

## 目录

- `src/` — Astro 页面、React 交互组件、四种语言文案与样式
- `data/` — 构建时读取的剧情、记录、证物、画廊、音频与素材索引
- `assets/` — 新站使用的本地 CG / 音频 / 字体；`assets/cg` 与 `assets/audio` 由页面按清单引用
- `scripts/` — 剧情与索引的构建数据生成脚本
- `tests/` — 用 `node --experimental-strip-types --test` 运行的验收测试
- `public/chara/` — 本机可选缓存；线上立绘工坊直接读 R2，不需要提交
- `DESIGN.md`、`ROADMAP.md`、`DATA_FORMAT.md` 等 — 设计、进度与数据契约

## 素材与旧站

- 大图、音讯与 workshop chara 清单来自 `https://r2.manosaba-library.com`（配置在 `data/r2-config.json`）。R2 的 CORS 只允许站点来源与本地开发端口。
- 旧站的 HTML/JS/CSS、旧证物图和旧字体已从 `main` 移除，原样保存在 `v1` 分支（`a31583c`）。
- 站内全部素材版权归原作方所有；自研代码与社区标注采用 CC BY-NC-SA 4.0。完整致谢见站内 `#credits`。
