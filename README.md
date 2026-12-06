# 樱隐乡 · Sakura World

**简体中文** | [English](README.en.md)

一个轻量的日式神社 3D 网页游戏原型：两人联机、自由接管角色，并让云端或本地模型控制 NPC 的对话与行动。

## 功能

- 默认显示 5 位角色，18 位原创角色可选；模型 NPC 不会被预设随机散步接管。
- 两人同房间，浏览器预测自己的移动，服务器确认位置；其他角色平滑插值。
- 支持 OpenAI、Claude、DeepSeek、Gemini，以及本机 OpenAI 兼容接口。
- Qwen3-VL GGUF 本地运行示例，聊天按需附一张游戏画面；不截桌面。
- 轻量光照、远处简化人物、合并静态物件；免费 GLB 人物兼容测试默认关闭。

## 快速开始

需要 Node.js 20+、支持 WebGL 的现代浏览器。默认预设模式不需要模型或 API Key。

Windows：双击 **Launch.cmd**，进入带房主权限的窗口。**Stop.cmd** 停止游戏和公网隧道。

跨平台开发：

```sh
npm start
```

打开 http://localhost:4173 。命令行启动后的房主地址在本机 .runtime.json 的 url 字段；不要将该管理地址分享给朋友。

服务器只依赖 Node.js 内置模块，可直接启动。Three.js 0.182.0 默认由浏览器从 jsDelivr 加载；可选执行 npm install 安装本地引擎。免费人物测试的加载器仍按需从 CDN 加载。权重和第三方工具二进制不包含在仓库中。

## 操作

| 操作 | 按键 |
| --- | --- |
| 移动、奔跑、跳跃 | WASD / 方向键、Shift、空格 |
| 接管附近角色、交谈 | E、F |
| 世界聊天、挥手 | Enter、Q |
| 镜头、关闭面板 | 鼠标拖动 / 滚轮、Esc |

## 模型与联机

房主打开「世界设置 → 模型连接」，配置模型，再在「角色与性格」中分配给 NPC。API Key 默认仅保留在服务器内存，重启需重新填写；也可自行从 .env.example 创建本机 .env。不要提交真实凭据。

本地 Qwen：参见 [LOCAL-MODELS.md](LOCAL-MODELS.md)。已准备运行时与权重后，Windows 可双击 Launch-Local.cmd；其他平台可独立启动本地兼容模型服务再运行游戏。模型目录和权重由使用者单独配置。

双人：在世界中点击「邀请朋友」。局域网需要可达的房主地址；异地可用 Start-Public.cmd 建立临时公网隧道，Stop-Public.cmd 关闭。游戏服务器和房主电脑须保持运行。公开仓库不等于部署游戏服务器。

## 验证

```sh
npm run check
npm test
```

默认 35 项测试不需要 GPU、云端密钥或额外依赖。npm run test:local 是显式选择的真实本地模型测试，需要先启动模型；npm run test:local:chat 检查凛先走到玩家附近、再进行多轮聊天。CI 配置覆盖 Windows/Linux、Node 20/24；云端结果需上传 GitHub 后确认。

## 项目结构

| 路径 | 内容 |
| --- | --- |
| server.mjs、websocket.mjs | 房间、权限、同步与模型调度 |
| ai.mjs、local-model.mjs | 模型适配、世界状态与本机接口 |
| navigation.mjs、npc-policy.mjs | NPC 寻路、出现和行为策略 |
| public/ | 浏览器场景、角色、移动预测与 HUD |
| test/ | Node 内置测试和传输测试客户端 |
| .github/workflows/ci.yml | 自动语法检查与测试 |

## 开发与发布

[上传 GitHub](docs/GITHUB.md) · [贡献说明](CONTRIBUTING.md) · [安全说明](SECURITY.md) · [第三方授权](THIRD_PARTY_NOTICES.md)

当前仍是原型：单张地图、基础碰撞寻路，无永久存档或账号系统。严重网络延迟仍可能引起位置校正。开启更多角色可能与本地推理争用显存，浏览器无法准确读取可用显存。

原创源码与美术尚未指定开源许可证；第三方组件按各自许可证使用，Cesium Man 的署名保留在 public/assets/CREDITS.md。


## 已导入的免费美术（1.5）

默认使用 VRoid CC0 日系骨骼人物替换小春外观，并以 Hanamori CC0 包替换神社、茶屋、町屋、鸟居和石灯笼，加入狐狸石像、酒桶、告示牌与植物。真实模型和优化后的贴图已包含在 public/assets/art，默认自动加载。小春保留原来的角色身份、控制和AI逻辑；其余四位默认角色继续使用轻量外观。

人物为34,395面，12种环境素材合计9,492面（重复摆放另计）；全部贴图最大512像素。仅导入一位较精细人物，保留远距离简化外观和45 FPS上限。世界节奏中可关闭免费精细素材，刷新后回到程序模型；加载失败也保留相应备用模型。完整授权与修改记录见 public/assets/art/CREDITS.md。
