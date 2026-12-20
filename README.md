# 拾文 · 文言文划译

[打开拾文网页版](https://zieng-7111.github.io/shiwen-reader/)

浏览器可直接试读《桃花源记》。翻译其他文段，请在右上角设置中填写个人 HTTPS API 地址、模型名和限额密钥，接口需支持 Chat Completions 和浏览器跨域访问。密钥仅保留在当前页面内存中。文档与扫描件在浏览器内解析，确认翻译或开启自动翻译后，选文及可选的上下文发送给指定服务商。请核对 OCR 易错字。

## Windows 桌面版

[下载 Windows 版](../../releases/latest/download/Shiwen.exe) 后双击打开。可使用自定义 API 或已登录的 Codex CLI。

![拾文阅读界面](preview.png)

## 接入自己的 API

点击右上角齿轮，打开「翻译服务设置 / API」。填写兼容 OpenAI Chat Completions 的地址（例如 https://api.openai.com/v1）、服务商提供的模型 ID 和自己的 API Key，点击「保存并使用 API」。随后划选一句话试译。API 模式无需安装 Codex，模型应支持按提示输出 JSON。

仅使用可信服务。远程地址须使用 HTTPS，本机可用 http://127.0.0.1:端口/v1。基础路径会自动补上 /chat/completions。服务商可能按量收费。密钥由 Windows 当前账户加密保存到 %LOCALAPPDATA%\ShiwenReader\api.bin。切换服务地址须重新输入密钥。点击「清除配置并用 Codex」删除本机 API 配置。

## 复制粘贴翻译

复制文言文后，在阅读界面按 Ctrl+V，或点击「粘贴翻译」后输入文字。核对后点击「开始翻译」或按 Ctrl+Enter。每次最多 3,000 字，可复制译文或收藏，当前文档和阅读位置不变。

## 阅读与翻译

1. 点击「导入文档」或按 Ctrl+O，选择 .docx、.doc、.pdf 或 .txt 文件。也可以把文件拖进窗口。
2. 在左侧按住鼠标左键划过要翻译的原文。松开后，右侧显示白话译文和字词注解。一次最多选 3,000 字。
3. 关闭「自动翻译」后，先选中文字，再点击「翻译选文」。选文旁的铅笔可修正错字后再翻译。
4. 在设置中打开「结合上下文翻译」，下一次划选时会附上前后各最多 80 字，帮助辨别多义词。
5. 点击字号可切换字体和行距。F11 切换专注阅读，划选后恢复双栏。PDF 用底部按钮、页码输入框或左右方向键翻页。

导入时在本机提取、重排文字。Word 读取主文档，支持常规 Word 97–2003 文档和 DOCX。较长的文档按段落分节，复杂图文、批注、脚注、页眉页脚等可能不会保留。无法读取的旧版 Word 可另存为 DOCX。纯图片 Word 可另存为 PDF。扫描版 PDF 自动尝试调用 Windows 中文 OCR，混合图文页可点「识别本页」。古籍竖排、多栏、异体字或模糊扫描可能有错漏，请核对原文。加密文件请在有权访问的前提下解除密码后导入。

## 环境与数据

- 适用 Windows 10/11 x64，需要 .NET Framework 4.8、Microsoft Edge WebView2 运行时。选择 Codex 模式时需安装并登录 Codex CLI。已用 CLI 0.145.0 测试。机器应能从 PATH 找到 codex.exe 或 Windows npm 版 Codex 的安装目录。
- 示例《桃花源记》的部分选文有内置译注。其他翻译使用所选 API 或 Codex CLI 的登录状态，需联网并占用账户额度。文档解析在本机完成。默认从文档中仅发送选中片段。不要选中不适宜提交给在线服务的内容。模型可能误解古义，重要释义应对照可靠注本。
- 程序不改写原文档。历史记录限本次会话，收藏的原文、译文、文件名和设置保存在 %LOCALAPPDATA%\ShiwenReader\reader.json。WebView2 缓存、运行库和输出格式文件位于同一应用数据目录。Codex 模式通过标准输入提交给 Codex CLI，使用临时会话和只读模式。
- 点击「设置」中的「第三方组件许可」可查阅 WebView2 SDK 与 PDFium 的许可。相同许可随 native.zip 内的 Notices.txt 一同分发。

## 从源码编译

用 Windows PowerShell 或 PowerShell 运行 build.ps1。编译需要本机的 .NET Framework 4.8 编译器和 Windows 10 或 11 SDK。完成后可执行文件位于 build\Shiwen.exe。依赖文件已经随源码包含。

- src\Main.cs 负责窗口、文件选择和本机存储。
- src\Reading.cs 读取 Word、TXT 和 PDF，按需调用系统 OCR。
- src\Translator.cs 组装翻译请求，验证返回的结构，处理取消和超时。
- src\index.html、style.css、ui.js 实现界面、鼠标选择与交互。scene.js 绘制山水插图，sample.js 提供示例译注。
- native.zip 包含 Microsoft.Web.WebView2 1.0.2903.40 的 x64 加载器及 .NET 程序集、PDFium 153.0.7999.0 和许可。更换这些运行库时同步更新 Main.cs 的 lib-v1 目录版本。




