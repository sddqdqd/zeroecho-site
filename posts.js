/**
 * ZeroEcho 教程与文章数据中心
 *
 * 【如何发布新教程？】
 * 只需要在下面的 ZEROECHO_POSTS 数组最前面，复制一个 { ... } 对象并填好内容即可。
 * content 字段支持常用 Markdown 语法：
 *   - 标题：## 二级标题 / ### 三级标题
 *   - 加粗：**重点内容**
 *   - 行内代码：`命令或代码`
 *   - 代码块：使用 ```bash ... ``` 包裹
 *   - 列表：以 "- " 开头
 *   - 引用：以 "> " 开头
 */

window.ZEROECHO_POSTS = [
  {
    id: "cloudflare-domain-guide",
    title: "从零开始：免费域名托管到 Cloudflare 并配置专属邮箱",
    category: "建站与网络",
    date: "2026-12-14",
    readTime: "4 min",
    tags: ["DNS", "Cloudflare", "Email Routing"],
    summary: "梳理域名解析（A / CNAME / MX）的底层工作流程，以及如何把域名托管至 Cloudflare 并零成本开启自定义前缀邮件转发。",
    content: `## 1. 域名是如何运作的？

网络底层通信只认 IP 地址，域名本质上是全球分布式的「电话簿」：

- **A 记录**：将域名直接指向一台服务器的 IPv4 地址。
- **CNAME 记录**：为域名设置别名，指向另一个域名。
- **MX 记录**：指明该域名的邮件应投递到哪台邮件服务器。

## 2. 为什么要托管 DNS 到 Cloudflare？

将域名的 Nameserver 改为 Cloudflare 后，产权仍留在原注册商，但可以免费获得：

- 全球秒级生效的 DNS 解析与自动 HTTPS 证书
- 免费的代理 CDN 与源站 IP 隐藏
- 免费的 **Email Routing** 自定义后缀收信转发

## 3. 排查 DNS 是否生效的小命令

修改完 Nameserver 或 MX 记录后，可以在终端直接查询 1.1.1.1 校验全网解析状态：

\`\`\`bash
# 查询当前权威 Nameserver
nslookup -type=ns zeroecho.me 1.1.1.1

# 查询邮件交换记录（MX）
nslookup -type=mx zeroecho.me 1.1.1.1
\`\`\`

> 提示：开启 Cloudflare Email Routing 之前，记得先把原注册商自动导入的旧 MX / SPF 记录清理干净，避免冲突。`
  },
  {
    id: "linux-first-kernel-module",
    title: "嵌入式 Linux 驱动入门：编写并加载第一个内核模块",
    category: "Linux 驱动",
    date: "2026-12-14",
    readTime: "5 min",
    tags: ["Linux", "Kernel", "i.MX6ULL"],
    summary: "记录 Linux 可加载内核模块（LKM）的最小骨架、交叉编译 Makefile 写法，以及使用 insmod / rmmod / dmesg 调试的完整流程。",
    content: `## 1. 内核模块最小骨架

与普通用户态程序不同，内核模块没有 \`main()\` 函数，而是通过 \`module_init\` 与 \`module_exit\` 注册装载和卸载回调：

\`\`\`c
#include <linux/init.h>
#include <linux/module.h>
#include <linux/kernel.h>

static int __init hello_init(void)
{
    printk(KERN_INFO "hello: module loaded\\n");
    return 0;
}

static void __exit hello_exit(void)
{
    printk(KERN_INFO "hello: module unloaded\\n");
}

module_init(hello_init);
module_exit(hello_exit);
MODULE_LICENSE("GPL");
\`\`\`

## 2. 常用上板调试命令

将编译好的 \`.ko\` 文件通过 NFS 共享到开发板后，执行以下命令验证：

\`\`\`bash
# 加载内核模块
sudo insmod hello.ko

# 查看已加载模块列表与内核日志
lsmod | grep hello
dmesg | tail -n 10

# 卸载内核模块
sudo rmmod hello
\`\`\`

> 注意：编译模块使用的内核源码树必须与目标板运行的 \`uname -r\` 版本和配置保持一致，否则 \`vermagic\` 校验会拒绝加载。`
  },
  {
    id: "how-to-publish-here",
    title: "站点使用说明：如何在本站发布新教程与替换背景",
    category: "站点笔记",
    date: "2026-12-14",
    readTime: "2 min",
    tags: ["教程", "指南", "DIY"],
    summary: "三步学会替换全屏背景壁纸、在 posts.js 中添加新的 Markdown 教程，以及推送到 Cloudflare Pages 自动上线。",
    content: `## 1. 替换全屏柔焦背景

将你喜欢的高清横屏壁纸重命名为 \`bg.jpg\`，直接放到网站根目录（与 \`index.html\` 同级）即可自动生效。

- 如需调整背景模糊度或暗度，修改 \`style.css\` 顶部的 \`--wallpaper-blur\` 和 \`--wallpaper-dim\` 变量即可。

## 2. 发布一篇新教程

打开 \`posts.js\`，在 \`ZEROECHO_POSTS\` 数组顶部新增一条记录：

\`\`\`javascript
{
  id: "my-new-post",
  title: "你的教程标题",
  category: "分类名",
  date: "2026-12-15",
  readTime: "3 min",
  tags: ["标签1", "标签2"],
  summary: "一句话摘要",
  content: "## 正文标题\\n\\n在这里直接写 Markdown 内容..."
}
\`\`\`

## 3. 自动上线

修改完成后执行 \`git push\` 推送到 GitHub，Cloudflare Pages 会在约 20 秒内自动完成全网部署。`
  }
];
