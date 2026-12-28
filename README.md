# Collect

[打开 HTML 作品集](https://lhlyu.github.io/collect/)

每件作品都可以在浏览器中独立运行。第一件作品是[日蚀 Eclipse](https://lhlyu.github.io/collect/eclipse/)，拖动月亮或点击开关，就能在白昼和星夜之间切换。

## 添加作品

1. 在 `docs/` 下新建一个用小写英文和短横线命名的目录，例如 `docs/paper-plane/`。把入口 `index.html`、封面和所需资源放在一起。
2. 在 [docs/index.html](docs/index.html) 的 `<nav>` 中复制一条 `<a class="work">`，修改链接、封面、编号、标题和简介。新作品可以放在最前面。
3. 作品内用 `../index.html` 返回作品集。资源和链接使用相对路径，确保在 GitHub Pages 的 `/collect/` 子路径下也能打开。

## 预览和发布

直接打开 [docs/index.html](docs/index.html)，或在仓库根目录运行以下命令，然后访问 [本地预览](http://127.0.0.1:8000/)。

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

GitHub Pages 从 `main` 分支的 `/docs` 发布，推送后自动更新。无需安装依赖或运行构建命令。
