<div align="center">
  <img src="./assets/logo.svg" width="96" height="96" alt="宝可梦牧场 Logo" />
  <h1>🐾 宝可梦牧场 (PokéRanch)</h1>
  <p><b>每个用 Codex / Gemini / Claude Code / DeepSeek Harness (<code>dsh</code>) / Cursor / Windsurf / OpenCode 写代码的人必装的摸鱼神器</b><br/>
  每次向 AI 发起<b>人工手动提问</b>，自动推进你的宝可梦牧场：草丛遇怪抓捕、同行队伍升级进化、培育屋生蛋孵 5V 异色闪光！</p>

  <p>
    <a href="./README.md"><b>🇺🇸 English</b></a> ·
    <a href="#-一键安装"><b>一键安装</b></a> ·
    <a href="#-玩法亮点"><b>玩法亮点</b></a> ·
    <a href="#-隐私与触发规则"><b>隐私与触发</b></a> ·
    <a href="#-支持与赞赏"><b>☕ 打赏支持</b></a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/Antigravity-原生%20MCP%20App-4285F4?style=flat-square" alt="Antigravity" />
    <img src="https://img.shields.io/badge/Codex-原生插件%20%2B%20监听-10A37F?style=flat-square" alt="Codex" />
    <img src="https://img.shields.io/badge/Claude%20Code-原生插件-D97757?style=flat-square" alt="Claude Code" />
    <img src="https://img.shields.io/badge/中英自适应-EN%20%2F%20中文-0ea5e9?style=flat-square" alt="中英自适应" />
    <a href="#-支持与赞赏"><img src="https://img.shields.io/badge/☕_打赏赞助-微信_%2F_支付宝-ea4aaa?style=flat-square" alt="打赏赞助" /></a>
  </p>
</div>

---

<div align="center">
  <table>
    <tr>
      <td align="center">
        <img src="./docs/demo-ranch-zh.png" width="420" alt="宝可梦牧场 46x40 不可思议迷宫与同行牧场中文高清截图" /><br/>
        <sub><b>🗺️ 46×40 不可思议迷宫与 A* 同行牧场</b>（雷达小地图 · 地牢训练家 · 宝可追踪闪光草丛）</sub>
      </td>
      <td align="center">
        <img src="./docs/demo-bag-zh.png" width="420" alt="NDS 掌机五口袋训练家背包与技能机中文高清截图" /><br/>
        <sub><b>🎒 NDS 五口袋训练家背包</b>（精灵球 · 伤药糖果 · 一次性技能机 · 进化石与携带道具）</sub>
      </td>
    </tr>
    <tr>
      <td align="center">
        <img src="./docs/demo-battle-root-zh.png" width="420" alt="掌机双屏战斗界面与训练师精灵球槽位中文高清截图" /><br/>
        <sub><b>⚔️ NDS 掌机双屏战斗台</b>（多宠训练家对决 <code>EXP ×2</code> · 精灵球槽位 · 实时天气）</sub>
      </td>
      <td align="center">
        <img src="./docs/demo-battle-zh.png" width="420" alt="@pkmn/sim 回合制四招面板与招式简介中文高清截图" /><br/>
        <sub><b>🔥 <code>@pkmn/sim</code> 正统第九世代战斗</b>（四招卡带 · 持久 PP · 接触判定与招式雷达）</sub>
      </td>
    </tr>
    <tr>
      <td align="center">
        <img src="./docs/demo-party-zh.png" width="420" alt="队伍真实六维能力值与梦特性面板中文高清截图" /><br/>
        <sub><b>🐾 队伍真实六维能力值与梦特性</b>（紫金梦特性 · 性格修正 <code>▲/▼</code> · 携带对战道具）</sub>
      </td>
      <td align="center">
        <img src="./docs/demo-pokedex-zh.png" width="420" alt="255 只宝可梦闪光图鉴详情与多特性弹窗中文高清截图" /><br/>
        <sub><b>📖 255 只全世代闪光图鉴</b>（闪光切换 · 普通/梦特性 · 种族值与完整进化链）</sub>
      </td>
    </tr>
  </table>
</div>

---

## ✨ 为什么做这个？

每天用 **Codex**、**Antigravity (Gemini)**、**Claude Code** 写代码，经常要等 AI 思考、跑单测、查日志几十秒到几分钟。与其干瞪眼或刷手机，不如在等待的间隙养一窝真·宝可梦：

- **0 Token 零打扰**：Antigravity 里每次提问只会在回复上方弹出 1 行超轻量战报，**不消耗任何模型上下文 Token**。
- **严格只认人工手动提问**：支持主对话与 `/btw` 侧边提问；自动屏蔽后台子代理、Swarm、`/automation` 定时任务和 Codex `exec/subagent`。
- **四端共用同一份本机存档（双向实时同步 + 跨进程去重锁）**：不管你在 **Antigravity (Gemini)**、**Codex**、**Claude Code** 还是 **Gemini CLI** 提问，全都原子写入同一份 `~/.poke-ranch/save.json`；内置内核级 Codex 跨进程去重锁（同时开 Antigravity 和本机网页绝不重复计次），并监听存档变动实现侧边栏 ↔ 网页端毫秒级实时同步！
- **全链路中英语言自适应**：发中文问句弹中文战报、发英文问句弹英文战报，牧场界面也自动跟随系统语言，并支持顶栏一键 **`EN / 中文`** 切换。
- **内置侧边栏 MCP App + 独立本机网页双形态**：在 Antigravity 右侧边栏直接边等 AI 边丢精灵球，也可以打开 `http://127.0.0.1:8766` 配合 Codex 实时 SSE 同步游玩。

---

## 🎮 玩法亮点

- **🏛️ 46×40 大型多回环不可思议迷宫、雷达小地图与地牢训练师（`EXP ×2`）**：每发 1 次手动提问解锁 **+1 层全新程序化 BSP 迷宫**（`24×21` 加长纵向视野 + 立柱大厅、耳房、草丛中庭与多回环交叉走廊，内置 `rot.js` 视野迷雾、PixiJS WebGL 动态光影与右上角**可一键切换掌机跟随/全图俯瞰的雷达小地图**）。踩踏 **16-bit 宝可追踪摇晃/四芒星闪光草丛**抓怪、拾取地图道具球/金球，还能在每层挑战 **像素地牢训练师** 赢取与原作一致的 **2 倍对战经验与双倍赏金**！
- **⚔️ `@pkmn/sim` 正统第九世代回合制战斗引擎**：完整接入 Pokémon Showdown 官方核心引擎，支持真实**六维能力值公式**（含性格 `▲/▼` 修正）、**速度与先制技先后手**、**原版特性联动**（威吓、日照、扬沙、谜拟丘画皮每场仅一次、火焰之躯严格区分接触/非接触招式）、**对战携带道具**（剩饭、生命宝珠、气势披带、讲究头带/眼镜、文柚果）、**跨战持久化 PP 消耗与补剂**、**野生战术 AI** 以及**换人实时预览四招克制**！
- **📖 255 只全世代互动图鉴 & 127 招式全场景简介**：覆盖第 1–9 世代 **255 只宝可梦**（四大探索地区：常磐森林 `1.0×` / 华蓝水洞 `1.5×` / 冠军之路 `2.0×` / 第零区巨坑 `2.8×`，每图 40+ 野生池）。图鉴支持点击展开**专属图鉴介绍、身高体重、栖息线索、种族值与家族进化链**；队伍页、升级学招、技能机教学（21 张一次性技能机，可买可换可捡）与战斗内均可随时查看完整**技能简介**！
- **🏡 A* 自主寻路同行牧场 & 培育屋硬核遗传**：6 只同行宝可梦在牧场草地自主绕水池栅栏散步、跳跃、打盹与互动；培育屋支持同蛋组或**百变怪万能配对**（每 4 问产 1 蛋），完美支持 **🧶 红线（遗传 5V）**、**🪨 不变之石（遗传性格）**、**🌟 闪耀护符（3× 闪光率）** 与 **火焰之躯（孵蛋速度 ×2）**！

---

## 🚀 一键安装

> 环境要求：Node.js ≥ 18（运行时 **零 `node_modules` 依赖**！）

### 方式 1：全平台一键自动适配安装（推荐）
自动检测并一键接入你电脑上已安装的所有主流 AI Agent（共用同一份 `~/.poke-ranch/save.json` 实时互通）：
```bash
git clone https://github.com/zbliu98/poke-ranch.git
cd poke-ranch
node ./bin/poke-ranch.js install
```

| 已适配主流 Agent | 自动接入方式 |
| :--- | :--- |
| **Antigravity (Gemini)** | 原生侧边栏 MCP App + `PreInvocation` 0-Token 战报横幅 |
| **Codex (OpenAI)** | 零侵入只读监听 `~/.codex/sessions`，内置跨进程去重锁 |
| **Claude Code** | 自动写入 `~/.claude/settings.json` `UserPromptSubmit` Hook |
| **Gemini CLI** | 自动写入 `~/.gemini/settings.json` `BeforeAgent` Hook |
| **DeepSeek Harness (`dsh`)** | 自动写入 `$DSH_HOME/profiles/*/cordis.patch.yml` MCP 客户端 + Cordis 提示词插件（`adapters/dsh-plugin.mjs`） |
| **Cursor** | 自动写入 `~/.cursor/hooks.json` `beforeSubmitPrompt` Hook |
| **Windsurf (Cascade)** | 自动写入 `~/.codeium/windsurf/hooks.json` `pre_user_prompt` Hook |
| **OpenCode** | 自动安装 `~/.config/opencode/plugins/poke-ranch.js`（`chat.message` 插件） |
| **Cline / Roo Code / Zed / Aider 等任意 Agent** | 标准 Stdio MCP（`node server/mcp-server.js`）或 `node ./bin/poke-ranch.js tick --source=<名称>` |

### 方式 2：Codex 原生插件市场
```bash
codex plugin marketplace add zbliu98/poke-ranch
# 独立本机网页牧场（配合 Codex 实时 SSE 弹窗）：
node ./bin/poke-ranch.js serve
```

### 方式 3：Claude Code 原生插件市场
```text
/plugin marketplace add zbliu98/poke-ranch
/plugin install poke-ranch@poke-ranch-marketplace
```

---

## 🔒 隐私与触发规则
- **100% 纯本机运行**：绝不上传任何提问正文，Hook 仅在本地读取字数与是否含代码来计算经验加成。
- **零侵入 Codex**：只读监听 `~/.codex/sessions/`，不改动你的 Codex 配置与 `notify` Hook。
- 卸载只需 `node ./bin/poke-ranch.js uninstall`，默认完整保留你的 `~/.poke-ranch/save.json` 存档。

## 💖 支持与赞赏

PokéRanch 永久免费、100% 本地开源。如果这个小插件让你在等 AI 跑任务时多了一点快乐，欢迎点个 Star 或扫码请作者喝杯咖啡 ☕：

<div align="center">
  <table>
    <tr>
      <td align="center">
        <img src="./assets/sponsor-wechat.jpg" width="220" alt="微信支付收款码" /><br/>
        <b>💚 微信支付</b>
      </td>
      <td align="center">
        <img src="./assets/sponsor-alipay.jpg" width="220" alt="支付宝收款码" /><br/>
        <b>💙 支付宝</b>
      </td>
    </tr>
  </table>
</div>

<p align="center">
  <a href="https://github.com/sponsors/zbliu98">
    <img src="https://img.shields.io/badge/💖_GitHub_Sponsors-赞助支持-ea4aaa?style=for-the-badge" alt="GitHub Sponsors" />
  </a>
  &nbsp;
  <a href="https://github.com/zbliu98/poke-ranch">
    <img src="https://img.shields.io/badge/⭐_点个_Star-晒出你的异色闪光-f59e0b?style=for-the-badge" alt="Star" />
  </a>
</p>

- ☕ 牧场界面右上角也内置了 **`☕ 打赏`** 入口，点击即可直接弹出双码打赏窗口！
- ✨ 欢迎在 Issues / 评论区晒出你的 **异色闪光** 或 **6V 准神**！

## 📄 开源协议与免责声明
代码以 MIT 协议开源；宝可梦名称及立绘/动图素材版权归任天堂 / Creatures / GAME FREAK 所有，通过开源 [PokéAPI](https://pokeapi.co/) 加载，仅供个人学习与非商业粉丝娱乐。
