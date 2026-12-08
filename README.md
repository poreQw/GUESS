# 环球现场 · 世界新闻地球

基于 Vite、原生 JavaScript 和 Three.js 的 3D 新闻地球演示。地球上的标记和右侧报道均为示例内容，不是实时新闻。

在线演示：<https://poreqw.github.io/GUESS/>

地球陆地轮廓使用 `world-atlas` 提供的 Natural Earth 110m 国家边界数据，适合全球示意浏览，不用于导航或精确测量。

## 本地运行

```bash
npm install
npm run dev
```

拖动地球可旋转，滚轮可缩放；点击地球上的标记或右侧新闻条目可查看报道详情。顶部的分类按钮可筛选新闻，右上角按钮可重置视角。

## 生产构建

```bash
npm run build
npm run preview
```

推送到 `main` 分支后，GitHub Actions 会自动构建 Vite 产物并更新 GitHub Pages 根目录。
