# 环球现场 · 全球新闻与自然事件

基于 Vite、原生 JavaScript 和 Three.js 的 3D 地球浏览器，分为“全球新闻”和“全球自然事件”两个视图。全球新闻由 GDELT DOC API 提供真实新闻标题、媒体来源国、语言、时间与原文链接；自然事件视图保留 NASA EONET 活跃事件和 USGS 全球地震目录。

在线演示：<https://poreqw.github.io/GUESS/>

地球陆地轮廓使用 `world-atlas` 提供的 Natural Earth 110m 国家边界数据，适合全球示意浏览，不用于导航或精确测量。

新闻数据来自 [GDELT DOC API](https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/)，使用官方 JSONP 输出避开浏览器跨域限制，查询最近 1 天、最多 100 条的全球报道，并将成功结果缓存 10 分钟。不再按来源国限制每国文章数，以保留上游返回的更多报道。GDELT 请求间隔与重试限制可减少 API 限流；网络失败时会继续使用有效缓存。新闻标记使用媒体来源国的国家中心估算位置，**不是报道中事件的发生地点**；新闻中的语言和来源链接来自上游数据。新闻地图上的标记与脉冲仅用于展示媒体报道来源分布。支持在面板中手动刷新实时数据。

自然事件数据来自 [NASA EONET API v3](https://eonet.gsfc.nasa.gov/docs/v3) 和 [USGS 地震 GeoJSON feeds](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php)。事件坐标和来源由上游提供；对于区域几何，地球标记使用估算范围中心。选择“野火”事件会显示程序生成的 3D 火焰、烟柱和余烬动画；野火与其他自然事件的脉冲都只是视觉示意，不代表真实火场范围、强度或测量影响范围。若一个数据接口不可用，页面会标出部分数据源故障并继续显示可用来源；若某个视图的数据源不可用，则显示错误，不会用虚构内容替代。

点击“全域透视”可透过半透明地球查看球体两侧的新闻来源国或自然事件点；该视图是视觉演示，不代表地球内部测量数据。

## 本地运行

```bash
npm install
npm run dev
```

拖动地球可旋转，滚轮可缩放；点击地球上的标记或右侧条目可查看详情和上游来源。新闻视图可按媒体来源国筛选，自然事件视图可按事件类别筛选，右上角按钮可重置视角。

## 生产构建

```bash
npm run build
npm run preview
```

推送到 `main` 分支后，GitHub Actions 会自动构建 Vite 产物并更新 GitHub Pages 根目录，包括首页和 `solar.html` 太阳系页面。
