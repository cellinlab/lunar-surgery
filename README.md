<!-- bip:project:start -->
# 给月亮做手术 · Lunar Surgery

[English](README.en.md) · 52 秒 · Three.js / ThreeRT

从一根缆索的火花旁飞进月面裂谷。最后一枚钉子刚刚落定，工程队就在无线电里听到了异样。

<p align="center">
  <a href="docs/still.jpg"><img src="docs/preview.gif" width="100%" alt="月壳缓缓张开，锚点闪出焊花，瞳孔收紧"></a>
</p>

<p align="center">
  <a href="docs/frame-12.jpg"><img src="docs/frame-12.jpg" width="32%" alt="锚点焊接"></a>
  <a href="docs/frame-889.jpg"><img src="docs/frame-889.jpg" width="32%" alt="月面裂谷"></a>
  <a href="docs/frame-1106.jpg"><img src="docs/frame-1106.jpg" width="32%" alt="睁眼"></a>
</p>

<p align="center"><sub>ThreeRT 原生渲染 · 3840 × 1608 · 24 fps · 点击剧照查看 4K 原图</sub></p>

## 放映

推荐使用 Node.js 24 和支持 WebGPU 的 Chrome。运行 `npm ci` 和 `npm run dev`，打开终端给出的地址。点击播放并开启声音，空格暂停或继续，M 静音，方向键前后跳三秒，Home 回片头。按 1 到 5 跳到 0 / 12 / 16.7 / 34 / 49.3 秒。地址加 `?t=16.7` 可停在指定秒，`?detail=low` 可降低几何密度。

运镜穿过成排的机械臂与缆索，最后切到天体尺度的月壳和动态瞳孔。机械结构、碎片轨迹与地形均由程序构建。月表是艺术设定，机械声采用舱内收听视角。

## 0.2 版镜头

42 秒，月壳从裂缝处张开。48.25 秒切近，能看见地球在角膜上的小块反光，也能看见瞳孔收紧时虹膜纤维的变化。

[眼球](src/ocular.js)分开构建巩膜、虹膜和瞳孔开口，叠加微小的视线移动。角膜高光由视线、眼球曲率和场景深度近似计算，前景的岩块会遮住它。

逐帧导出用[快门着色器](src/shutter.js)根据相机位移与深度做最多 13 次采样。硬切时关闭，独立运动的物体没有单独的速度场。浏览器和单张取样保留清晰画面。新混音加入本地拟音分轨 `orbit.wav`。分轨齐全时可以用 `node scripts/mix.mjs out/alternate.m4a` 另存一版。

## 离线输出

使用 [ThreeRT](https://github.com/meshy-dev/ThreeRT/tree/415c3d149534198051d77bb09ddcd3c4f9325cfe) 源码版本 `415c3d1`，在其目录执行 `npm ci`，按引擎说明准备 Rust、Cargo 和 Xcode 命令行工具。将 `THREERT_ROOT` 指向引擎根目录。编码需要带 libx264 的 FFmpeg。项目目录中运行以下命令。

```sh
npm run sample -- 12 16.7 34 49.3
npm run film
npm run encode
```

样张写入 `out/proof`。整片默认渲染 1248 帧，3840 × 1608，24 fps。PNG 序列在 `out/v2/master/seq`，MP4 在 `out/v2/master/delivery`。再次导出请为渲染与编码设置相同的新 `FRAMES` 目录，并用 `DEST` 指定新的视频目录。浏览器为实时预览，原生 Metal Hybrid 输出的光照和细节可能有差异，离线帧率不代表实时速度。

## 视频封面版

完成上面的整片渲染和编码后，执行 `npm run cover`。默认在 `out/v2/covers` 导出三张无字 4K JPG、带片头的 4K 和 HD 视频，以及记录取帧位置和 SHA-256 的 `frames.json`。再次运行请用 `COVERS` 指向尚不存在的输出目录。自定义过 `FRAMES` 或 `DEST` 时，请保持与编码时一致。

片头从第 1073 / 889 / 1178 帧开始取景，帧号从零算起。依次展示月壳睁眼、裂谷全貌、瞳孔收缩，各用 16、12 和 8 帧。首张 JPG 是视频的第一帧。片头声音取自本片混音。正片完整后移 1.5 秒，视频流直接复制，音频重新编码，总时长 53.5 秒。镜头和声音选择见 [opening.mjs](scripts/opening.mjs)。

## 制作与验证

舱板、月面、巩膜与新版虹膜纹理由 ImageGen 生成。无线电对白「等等……它在动」使用豆包 Seed TTS 3.0 预置 narrator 音色合成，混音时加入带通和短延迟。配乐与环境音由 Sound 为本片生成，混音见 [mix.mjs](scripts/mix.mjs)。已包含混好的 AAC，分轨仅本地保存，正常播放和编码无须重新混音。

运行 `npm test` 检查场景，`npm run build && npm run test:browser` 检查 Chrome 两种视口的播放、静音与定位。可从[镜头和场景](src/scene.js)开始修改。代码采用 [MIT](LICENSE)，未部署在线版本。

欢迎到[造物矩阵](https://zaowujuzhen.com/about)分享你的创作过程。兑换码 **GITHUB** 对应[一个月的会员礼物](https://zaowujuzhen.com/prime?plan=monthly&discount=GITHUB)，每个账号一次，具体以领取页为准。
<!-- bip:project:end -->

<!-- bip:creator:start -->
## 关于作者

你好，我是 **Cell 细胞**。我写代码，也写文章，把好奇心做成作品，探索更自主的工作与生活。

- [个人站 · cellinlab.com](https://cellinlab.com/)：作品、文章与联系入口。
- [造物矩阵](https://zaowujuzhen.com/about)：连接正在创造的人、作品与实践；公开创作记录、会员内容与交流是其中的一部分。
- [X · @cellinlab](https://x.com/cellinlab)：公开探索和开发进展。

扫码加我微信，备注 **GitHub** 就行。点击图片可查看原图。

<table>
  <tr>
    <td align="center" width="33%"><a href="public/wetouch/wechat.webp"><img src="public/wetouch/wechat.webp" alt="Cell 细胞个人微信二维码" width="180"></a><br>个人微信</td>
    <td align="center" width="33%"><a href="public/wetouch/wechat-channels.webp"><img src="public/wetouch/wechat-channels.webp" alt="Cell 细胞视频号二维码" width="180"></a><br>视频号</td>
    <td align="center" width="33%"><a href="public/wetouch/wechat-official.webp"><img src="public/wetouch/wechat-official.webp" alt="Cell 细胞呀微信公众号二维码" width="180"></a><br>公众号 · Cell 细胞呀</td>
  </tr>
</table>

## 赞助

如果这些项目对你有帮助，也欢迎支持我的持续探索。

<table>
  <tr>
    <td align="center" width="50%"><img src="public/sponsor/zfb.webp" alt="支付宝赞助二维码" width="180"><br>支付宝</td>
    <td align="center" width="50%"><img src="public/sponsor/wx.webp" alt="微信赞赏二维码" width="180"><br>微信赞赏</td>
  </tr>
</table>
<!-- bip:creator:end -->

## License

[MIT](LICENSE)。使用模板请保留原许可证中的版权和许可声明。作者介绍、联系与赞助区是可配置内容，不是额外的授权条件。
