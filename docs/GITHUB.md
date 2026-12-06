# 上传到 GitHub

项目根目录是 `SakuraWorld`，不是它的父目录 `gpt workplace`。

## 第一次上传

在 GitHub 创建一个空仓库（建议名称 `sakura-world`），不要勾选自动生成 README、License 或 .gitignore。先选择 Private 也可以，以后再公开。

在项目目录打开终端：

```sh
git status
git remote add origin https://github.com/YOUR_USERNAME/sakura-world.git
git push -u origin main
```

将 `YOUR_USERNAME` 换成你的账号名。如果 `origin` 已存在，先用 `git remote -v` 确认它指向正确仓库，不要重复添加。推送时用 GitHub 正常登录流程，不要把访问令牌写进仓库 URL 或文件。

如果本地还没有初始提交：先在 Git 中设置自己的作者信息，再运行 `git add .` 和 `git commit -m "Initialize Sakura World project"`。不要使用示例或他人的身份提交。

```sh
git config user.name "你的提交作者名"
git config user.email "你在 GitHub 使用的提交邮箱或 noreply 邮箱"
git commit -m "Initialize Sakura World project"
```

这两项 config 仅设置当前项目。邮箱会写进提交记录，公开仓库建议使用 GitHub 提供的 noreply 邮箱。上面的中文占位内容必须替换为你自己的信息。

如果 D 盘出现 `detected dubious ownership`（文件系统不记录属主），可以只对当前命令指定已确认的项目路径：`git -c safe.directory="D:/gpt workplace/SakuraWorld" status`。同样可以用于 add、commit、remote、push。整理时使用了这种单次命令设置，没有修改全局信任列表。

## 后续更新

```sh
git status
git add .
git diff --cached --stat
git commit -m "Describe your changes"
git push
```

`.gitignore` 已排除 `llm apiKey/`、环境文件、模型权重、运行信息、日志和工具二进制。不要用 `git add -f` 把它们强行加入。检查截图是否包含房主地址或密钥。

## GitHub 仓库与游戏服务器

上传仓库是保存和分享源码，不会自动让游戏永久在线。这个游戏需要 Node.js HTTP/WebSocket 后端，不能只靠 GitHub Pages 托管完整联机功能。现有 Windows 启动器和临时公网分享仍可继续使用；本地 Qwen 权重单独保存在各自电脑上。

GitHub Actions 会在推送和 PR 时运行语法检查与离线测试。目前工作流仅完成本地同等命令验证，上传后才能查看云端运行结果。

## 许可证

项目尚未替你选择原创源码的开源许可证。你可以在决定公开授权范围后添加 LICENSE。第三方素材的现有许可证和署名必须保留，详见 `THIRD_PARTY_NOTICES.md`。
