# 上课偷吃零食 · Snack Sneak

**[直接玩网页版](https://mars-1010.github.io/judeng-study/snack/?v=4)　·　[挑战同一桌，第 7 课](https://mars-1010.github.io/judeng-study/snack/?desk=1987&lesson=7)　·　[反馈问题或建议](https://github.com/Mars-1010/snack-sneak/issues/new?template=playtest.yml)**

同桌，你的薯片袋能不能小点声？

点三个一样的零食，等猫老师转身再按住偷吃。老师要回头时赶紧松手，吃了一半的进度会保留。长按一堆零食可以先看下面有什么。越往后，空位越紧，猫老师还会假装转身。

- **闯关**　每完成一课都能收贴纸、选装备。第七课起要连清多盘，还会碰到封条、熄灯和连续查岗。
- **同桌挑战**　用同一局号重现同一张桌子，也可以玩 30 秒计分赛。两人各玩各的，无需实时联网匹配。
- **给试玩的朋友**　说说第一次犹豫该点哪里、输掉后想不想再来一局。反馈是公开的，截图请遮住个人信息。也可以直接在微信回给邀请你的人。

## 授权范围

本仓库的原创游戏代码、测试、构建脚本和示例素材生成器使用 [MIT 许可证](LICENSE)。可以修改、再发布和商用，分发时请保留版权和许可声明。第三方依赖按各自的许可使用，二维码组件的声明见 [THIRD_PARTY.txt](THIRD_PARTY.txt)。

**线上试玩版的猫老师形象与动画、零食图、贴纸、背景、宣传图、配乐和音效不随代码授权。** 本仓库不包含这些文件，也不包含自习室或摄像头模块。请使用自己的素材或下方生成的独立示例素材。链接到线上试玩页不授予使用该页素材的权利。

## 先跑规则测试

安装 Node.js 18 或以上版本，在仓库根目录运行下列命令。不需要下载原版素材，规则测试只调用 Node.js 内置模块。

```sh
npm test
```

测试覆盖拿取顺序、封条、装备组合、存档迁移、布局可解性及连续闯关。随仓库提供 240 组基础布局。需要重新生成时，`npm run layouts` 会改写 `project/layouts.js`。

## 本地玩示例版

准备 Python 3、Pillow 和带 libmp3lame 的 FFmpeg。推荐在 Python 虚拟环境中安装 Pillow。如果找不到 FFmpeg，可通过环境变量 `FFMPEG` 指定可执行文件的路径。

```sh
python3 -m pip install "Pillow>=9.2"
python3 demo_assets.py
npm ci
npm run build
npm run test:all
python3 -m http.server 8080 --bind 127.0.0.1 --directory web
```

打开 [本地游戏](http://127.0.0.1:8080/)。示例版是简笔画和静音音轨，方便独立开发。生成器会跳过已存在的素材。网页构建会将 `project/assets/` 的游戏文件复制到 `web/assets/`，请在源目录里替换自己的图片和音频。分享链接使用当前部署地址，手机无法访问电脑的回环地址。

## 微信小游戏

生成示例素材后，用[微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)按「小游戏」导入 [project](project)。这里有 `game.js`、`game.json` 和 `project.config.json`，无需先构建网页版。项目使用占位 AppID，正式上传需要换成自己的小游戏 AppID。请勿提交密钥、上传凭据或本地私有配置。

两端共用同一份游戏逻辑。网页和微信各自在设备上保存进度。好友挑战只携带关卡、局号、装备编号或目标分数。微信分享卡在已有对局时，会先询问是否接新挑战。微信接口的自动化测试采用模拟环境，正式发布前请在真机上检查触摸、声音、后台恢复和分享。

## 从哪里改

| 文件 | 负责内容 |
| --- | --- |
| [desk.js](project/desk.js) · [endless.js](project/endless.js) | 托盘、连盘、回头时机与难度 |
| [school.js](project/school.js) | 装备、贴纸和存档迁移 |
| [round.js](project/round.js) | 30 秒计分赛 |
| [play.js](project/play.js) · [classroom.js](project/classroom.js) | 画面、手势与界面状态 |
| [game.js](project/game.js) · [browse.js](browse.js) | 微信与网页入口、音频和分享 |
| [demo_assets.py](demo_assets.py) | 生成 32 个游戏占位文件和网页版宽屏背景 |
