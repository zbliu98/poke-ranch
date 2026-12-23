<div align="center">
  <img src="./assets/logo.svg" width="96" height="96" alt="宝可梦牧场 Logo" />
  <h1>🐾 宝可梦牧场 (PokéRanch)</h1>
  <p><b>每个用 Codex / Gemini / Claude Code 写代码的人必装的摸鱼神器</b><br/>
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
        <img src="./docs/demo-ranch-zh.png" width="420" alt="宝可梦牧场中文高清截图" /><br/>
        <sub><b>🇨🇳 简体中文界面</b>（随中文提问/系统语言自动切换）</sub>
      </td>
      <td align="center">
        <img src="./docs/demo-ranch-en.png" width="420" alt="PokéRanch English HD Screenshot" /><br/>
        <sub><b>🇺🇸 English UI</b>（顶栏一键切换 <code>EN / 中文</code>）</sub>
      </td>
    </tr>
    <tr>
      <td align="center">
        <img src="./docs/demo-battle-root.png" width="420" alt="原版风格宝可梦战斗界面" /><br/>
        <sub><b>⚔️ 原版掌机战斗界面</b>（背面动图 · 战斗/背包/宝可梦/逃跑）</sub>
      </td>
      <td align="center">
        <img src="./docs/demo-battle-fight.png" width="420" alt="四选一招式与PP克制面板" /><br/>
        <sub><b>🔥 回合制四招指令</b>（真实速度先手 · 先制技 · PP · 实时克制提示）</sub>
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

- **🌿 原作回合制速度对战、四选一技能与技能机系统**：完整还原宝可梦六维种族值 + 性格 + 个体值公式、**真实速度（Spe）先后手与先制技能（电光一闪/子弹拳/飞水手里剑 +1，神速 +2）**！每回合你从首位 **4 个招式** 中出招，只要对方未倒下就会**用自己的招式实时反击**；可自由把野生怪打成红血/1 HP（按真实残血比例提升捕捉率最高 **+45%**）后再退出丢球，也可直接击倒拿 **`2.2×` 海量练级经验**！商店支持用 **🍬 神奇糖果** 兑换 **16 张经典技能机**（含 **TM54 点到为止**），严格遵循原作学习面！
- **🗺️ 4 大探索地区（高图经验倍率暴涨）**：常磐森林（`EXP ×1.0`）/ 华蓝水洞（`×1.5`）/ 冠军之路（`×2.0`）/ 第零区巨坑（`×2.8`），把一图抓的低级怪带进高图队伍蹭提问经验，升级速度直接翻倍！
- **🐾 升级与进化**：首位 100% 经验、同行 6 只 60% 共享；内置 **67 只真实宝可梦**（含御三家、**伊布 5 分支进化**、快龙/烈咬陆鲨/班基拉斯/巨金怪/多龙巴鲁托准神线），支持等级进化与 5 种进化石。
- **🎬 全套宝可梦实战演出动画**：内置 **18 属性专属技能特效**（喷射火焰 / 十万伏特 / 水炮 / 精神强念 / 地震 / 暗影球等 + 血条扣血 + 震屏 + 克制浮字）、**精灵球抛物线投掷 → 红光吸入 → 1–3 次摇晃 → 三星收服/挣脱**、**喂果爱心**、**白光闪烁进化变形**与**蛋晃动破壳**全套流畅动画（支持点击秒跳过）！
- **🥚 培育屋生蛋 & 硬核遗传**：支持同蛋组异性配对 + **百变怪万能配对**（每 4 次提问产 1 颗蛋）；支持 **🧶 红线（遗传 5 项个体冲 5V/6V）**、**🪨 不变之石（遗传性格）**、**🌟 闪耀护符（3 倍闪光率）**；队伍带 **燃烧虫 / 火神蛾（火焰之躯）** 孵蛋步数 **×2**！

---

## 🚀 一键安装

> 环境要求：Node.js ≥ 18（运行时 **零 `node_modules` 依赖**！）

### 方式 1：跨端一键安装（推荐，同时适配 Antigravity + Codex + Claude Code）
```bash
git clone https://github.com/zbliu98/poke-ranch.git
cd poke-ranch
node ./bin/poke-ranch.js install
```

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
    <tr>
      <td align="center">
        <img src="./docs/demo-battle-root.png" width="420" alt="原版风格宝可梦战斗界面" /><br/>
        <sub><b>⚔️ 原版掌机战斗界面</b>（背面动图 · 战斗/背包/宝可梦/逃跑）</sub>
      </td>
      <td align="center">
        <img src="./docs/demo-battle-fight.png" width="420" alt="四选一招式与PP克制面板" /><br/>
        <sub><b>🔥 回合制四招指令</b>（真实速度先手 · 先制技 · PP · 实时克制提示）</sub>
      </td>
    </tr>
  </table>
</div>

<p align="center">
  <a href="https://github.com/zbliu98/poke-ranch">
    <img src="https://img.shields.io/badge/⭐_点个_Star-晒出你的异色闪光-f59e0b?style=for-the-badge" alt="Star" />
  </a>
</p>

- ☕ 牧场界面右上角也内置了 **`☕ 打赏`** 入口，点击即可直接弹出双码打赏窗口！
- ✨ 欢迎在 Issues / 评论区晒出你的 **异色闪光** 或 **6V 准神**！

## 📄 开源协议与免责声明
代码以 MIT 协议开源；宝可梦名称及立绘/动图素材版权归任天堂 / Creatures / GAME FREAK 所有，通过开源 [PokéAPI](https://pokeapi.co/) 加载，仅供个人学习与非商业粉丝娱乐。
