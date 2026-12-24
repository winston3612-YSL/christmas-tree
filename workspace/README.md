# Interactive Particle Christmas Tree

桌面端可交互粒子圣诞树：Three.js 渲染 + MediaPipe 摄像头手势，支持旋转 / 缩放 / 炸开收回，以及 demo 照片 FOCUS 浏览。

## 运行

```bash
npm install
npm run dev
```

Chrome 桌面端打开本地地址，允许摄像头后即可用手势控制；拒绝权限时可用鼠标键盘完整体验。

## 操作

| 输入 | 作用 |
|---|---|
| 掌心移动 | 旋转 |
| 捏合 | 缩放 |
| 张开手掌 / 双手张开 | SCATTER 炸开 |
| 握拳 / 双手合拢 | TREE 收回 |
| 捏合停留 | FOCUS |
| 拖拽 / 滚轮 | 旋转 / 缩放 |
| 空格 | TREE ↔ SCATTER |
| `1` `2` `3` | 切换模式 |
| 点击照片 / 缩略图 | FOCUS |

可将自己的图片放到 `public/photos/1.jpg` … `8.jpg`；没有文件时自动使用内置 demo 图。
