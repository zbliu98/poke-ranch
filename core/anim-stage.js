// Shared Zero-Dependency Interactive Animation Stage for PokéRanch (Web UI & MCP App)
// Supports: Battle + 18-Type Signature Skill VFX, Poké Ball Throw/Absorb/Shake/Starburst,
// Razz Berry Heart Toss, Evolution White-Glow Morph, and Egg Wobble/Crack Hatch!
(function (global) {
  let activeCleanup = null;

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function findSpecies(catalog, id) {
    return (catalog?.species || []).find((s) => s.id === id) || null;
  }

  function spriteUrl(sp, shiny, preferGif = true) {
    if (!sp) return '';
    if (preferGif) return shiny ? (sp.gifShiny || sp.artShiny) : (sp.gif || sp.art);
    return shiny ? sp.artShiny : sp.art;
  }

  function artUrl(sp, shiny) {
    if (!sp) return '';
    return shiny ? sp.artShiny : sp.art;
  }

  function formatIvs(ivs, isZh) {
    if (!ivs) return '';
    const labels = isZh
      ? [['hp', 'HP'], ['atk', '攻'], ['def', '防'], ['spa', '特攻'], ['spd', '特防'], ['spe', '速']]
      : [['hp', 'HP'], ['atk', 'Atk'], ['def', 'Def'], ['spa', 'SpA'], ['spd', 'SpD'], ['spe', 'Spe']];
    return labels.map(([k, z]) => `${z}:${ivs[k] === 31 ? '★31' : ivs[k]}`).join('  ');
  }

  function renderVfxHtml(move, reverse) {
    const vfx = move?.vfx || 'beam';
    const color = move?.color || '#f59e0b';
    const icon = move?.icon || '💥';
    const dirCls = reverse ? 'vfx-rev' : 'vfx-fwd';

    if (vfx === 'bolt') {
      return `<div class="vfx-layer ${dirCls} vfx-bolt" style="--vfx-c:${color}">
        <svg viewBox="0 0 120 140" class="vfx-bolt-svg"><path d="M72 4 L34 62 L62 62 L40 136 L94 56 L64 56 Z" fill="${color}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>
        <span class="vfx-spark s1">⚡</span><span class="vfx-spark s2">✨</span><span class="vfx-spark s3">⚡</span>
      </div>`;
    }
    if (vfx === 'slash') {
      return `<div class="vfx-layer ${dirCls} vfx-slash" style="--vfx-c:${color}">
        <span class="slash-bar b1"></span><span class="slash-bar b2"></span><span class="slash-bar b3"></span>
        <span class="vfx-icon-burst">${icon}</span>
      </div>`;
    }
    if (vfx === 'ring') {
      return `<div class="vfx-layer ${dirCls} vfx-ring" style="--vfx-c:${color}">
        <span class="ring-wave r1"></span><span class="ring-wave r2"></span><span class="ring-wave r3"></span>
        <span class="vfx-icon-burst">${icon}</span>
      </div>`;
    }
    if (vfx === 'quake') {
      return `<div class="vfx-layer ${dirCls} vfx-quake" style="--vfx-c:${color}">
        <span class="quake-pillar p1">🪨</span><span class="quake-pillar p2">🌋</span><span class="quake-pillar p3">🪨</span>
      </div>`;
    }
    if (vfx === 'orb') {
      return `<div class="vfx-layer ${dirCls} vfx-orb" style="--vfx-c:${color}">
        <div class="orb-ball">${icon}</div>
      </div>`;
    }
    // Default: beam
    return `<div class="vfx-layer ${dirCls} vfx-beam" style="--vfx-c:${color}">
      <div class="beam-core"></div>
      <span class="vfx-icon-burst">${icon}</span>
    </div>`;
  }

  function effBadgeText(eff, isZh) {
    if (eff >= 4) return isZh ? '🔥 4× 四倍克制！' : '🔥 4× SUPER EFFECTIVE!';
    if (eff >= 2) return isZh ? '⚡ 2× 效果拔群！' : '⚡ 2× SUPER EFFECTIVE!';
    if (eff === 0) return isZh ? '🛡️ 属性免疫！' : '🛡️ NO EFFECT!';
    if (eff < 1) return isZh ? '🛡️ 效果不太好…' : '🛡️ Not very effective…';
    return '';
  }

  function mountStage(innerHtml) {
    if (activeCleanup) activeCleanup();
    const el = document.createElement('div');
    el.className = 'anim-backdrop';
    el.innerHTML = `<div class="anim-card">${innerHtml}</div>`;
    document.body.appendChild(el);

    const timers = [];
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      timers.forEach(clearTimeout);
      el.remove();
      if (activeCleanup === close) activeCleanup = null;
    };
    activeCleanup = close;

    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('[data-anim-close]')) {
        close();
      }
    });

    const after = (ms, fn) => {
      const id = setTimeout(() => { if (!closed) fn(); }, ms);
      timers.push(id);
    };

    return { el, after, close };
  }

  function hpBarColorClass(hp, maxHp) {
    const r = hp / Math.max(1, maxHp);
    if (r <= 0.25) return 'hp-low';
    if (r <= 0.55) return 'hp-mid';
    return '';
  }

  // 0. LIVE INTERACTIVE TURN-BASED POKÉMON BATTLE ARENA (Speed Order + Dual Attacks + Multi-Turn!)
  function openTurnBattle(initialWild, initialLead, { catalog, isZh, defaultMode = 'ko', onTurn }) {
    let wild = initialWild;
    let lead = initialLead;
    let leadSp = lead.species || findSpecies(catalog, lead.speciesId);
    let wildSp = wild.species || findSpecies(catalog, wild.speciesId);
    let leadName = lead.nickname || (isZh ? leadSp.zh : leadSp.en);
    let wildName = isZh ? wildSp.zh : wildSp.en;
    const isRare = Boolean(wild.shiny || wildSp.rarity === 'legendary');
    let curMode = defaultMode;
    let rareKoArmed = false;
    let animating = false;
    let ended = false;

    const leadInitHp = wild.leadHp ?? wild.leadMaxHp ?? 50;
    const leadMaxHp = wild.leadMaxHp || 50;
    const wildInitHp = wild.hp ?? wild.maxHp ?? 50;
    const wildMaxHp = wild.maxHp || 50;
    const leadSpe = wild.leadSpe || 20;
    const wildSpe = wild.wildSpe || 20;

    const renderMoveBtns = () => (wild.moveMatchups || []).map((m) => {
      const mName = isZh ? m.zh : m.en;
      const effBadge = m.eff === 0
        ? (isZh ? '❌ 无效 0×' : '❌ 0×')
        : m.eff >= 4 ? (isZh ? '🔥 4×克制!' : '🔥 4×!')
        : m.eff >= 2 ? (isZh ? '⚡ 2×克制!' : '⚡ 2×!')
        : m.eff < 1 ? (isZh ? `🛡️ ${m.eff}×抵抗` : `🛡️ ${m.eff}×`)
        : '';
      const effCls = m.eff === 0 ? 'mv-immune' : m.eff >= 2 ? 'mv-super' : m.eff < 1 ? 'mv-resist' : '';
      return `<button class="move-cmd-btn ${effCls}" style="--mv-c:${m.color}" data-pick-move="${m.id}" ${animating || ended ? 'disabled' : ''}>
        <div class="mv-top"><span>${m.icon} <b>${esc(mName)}</b></span><span class="mv-pow">${isZh ? '威力' : 'BP'} ${m.power}</span></div>
        <div class="mv-meta">
          ${m.priority ? `<span class="mv-tag prio">⚡${isZh ? `先制+${m.priority}` : `Prio+${m.priority}`}</span>` : ''}
          ${m.stab ? `<span class="mv-tag stab">${isZh ? '本系' : 'STAB'}</span>` : ''}
          ${m.falseSwipe ? `<span class="mv-tag fs">${isZh ? '必留1HP' : 'Leaves 1HP'}</span>` : ''}
          ${effBadge ? `<span class="mv-tag ${effCls}">${effBadge}</span>` : ''}
        </div>
      </button>`;
    }).join('');

    const { el, after, close } = mountStage(`
      <div class="battle-arena" id="tb-arena">
        <div class="arena-top-hud">
          <div class="hp-box">
            <div class="hp-head"><span>${wild.shiny ? '✨' : ''}${esc(wildName)}</span><b>Lv.${wild.level}</b></div>
            <div class="hp-track"><div class="hp-fill ${hpBarColorClass(wildInitHp, wildMaxHp)}" id="tb-wild-hp" style="width:${Math.round((wildInitHp / wildMaxHp) * 100)}%"></div></div>
            <div class="hp-nums"><span id="tb-wild-hp-txt">HP ${wildInitHp}/${wildMaxHp}</span><span class="spe-tag">⚡${isZh ? '速' : 'Spe'} ${wildSpe}</span></div>
          </div>
          <div class="arena-wild-wrap">
            <div class="pad"></div>
            <img id="tb-wild-img" class="arena-sprite wild-sp ${wild.shiny ? 'shiny-glow' : ''}"
                 src="${spriteUrl(wildSp, wild.shiny, true)}"
                 onerror="this.onerror=null;this.src='${artUrl(wildSp, wild.shiny)}'" alt="" />
          </div>
        </div>
        <div id="tb-vfx-slot"></div>
        <div id="tb-pop-slot" class="arena-pop-slot"></div>
        <div class="arena-bot-hud" style="margin-top:10px">
          <div class="arena-lead-wrap">
            <div class="pad"></div>
            <img id="tb-lead-img" class="arena-sprite lead-sp ${lead.shiny ? 'shiny-glow' : ''}"
                 src="${spriteUrl(leadSp, lead.shiny, true)}"
                 onerror="this.onerror=null;this.src='${artUrl(leadSp, lead.shiny)}'" alt="" />
          </div>
          <div class="hp-box">
            <div class="hp-head"><span>${lead.shiny ? '✨' : ''}${esc(leadName)}</span><b>Lv.${lead.level}</b></div>
            <div class="hp-track"><div class="hp-fill ${hpBarColorClass(leadInitHp, leadMaxHp)}" id="tb-lead-hp" style="width:${Math.round((leadInitHp / leadMaxHp) * 100)}%"></div></div>
            <div class="hp-nums"><span id="tb-lead-hp-txt">HP ${leadInitHp}/${leadMaxHp}</span><span class="spe-tag">⚡${isZh ? '速' : 'Spe'} ${leadSpe}</span></div>
          </div>
        </div>
      </div>
      <div class="anim-caption" id="tb-caption">
        ⚔️ ${isZh
          ? `第 ${(wild.battleTurn || 0) + 1} 回合 · ${leadSpe >= wildSpe ? `我方速度更快 (${leadSpe} ≥ ${wildSpe}) 先手出招！` : `对方速度更快 (${wildSpe} > ${leadSpe})，或使用先制技抢攻！`}`
          : `Turn ${(wild.battleTurn || 0) + 1} · ${leadSpe >= wildSpe ? `You're faster (${leadSpe} ≥ ${wildSpe} Spe)!` : `Foe is faster (${wildSpe} > ${leadSpe} Spe) — or use a Priority move!`}`}
      </div>
      <div class="mode-switch-row" id="tb-mode-row">
        <button class="mode-pill" data-set-mode="weaken" aria-pressed="${curMode === 'weaken'}">⚔️ ${isZh ? '手下留情 (留1HP抓怪)' : 'Hold Back (Leave 1HP)'}</button>
        <button class="mode-pill ko" data-set-mode="ko" aria-pressed="${curMode === 'ko'}">💥 ${isZh ? `全力击倒 (+${wild.koExpPreview || 100} EXP)` : `KO Grind (+${wild.koExpPreview || 100} EXP)`}</button>
      </div>
      <div id="tb-rare-warn" style="display:${isRare && curMode === 'ko' ? 'block' : 'none'};font-size:11.5px;color:#b91c1c;font-weight:800;margin-bottom:6px">
        ⚠️ ${isZh ? '注意：这是闪光/传说宝可梦！击倒将无法捕捉，建议切换「手下留情」留 1 HP 再丢球！' : 'Warning: Shiny/Legendary! Switch to Hold Back to leave 1 HP for catching!'}
      </div>
      <div class="move-cmd-grid" id="tb-moves">${renderMoveBtns()}</div>
      <div class="anim-footer" style="margin-top:8px;display:flex;gap:6px">
        <button class="act-btn ghost" style="flex:1" data-anim-close="1" id="tb-exit-btn">${isZh ? '🔴 退出战斗去丢球' : '🔴 Back to Throw Ball'}</button>
      </div>
    `);

    const arena = el.querySelector('#tb-arena');
    const leadImg = el.querySelector('#tb-lead-img');
    const wildImg = el.querySelector('#tb-wild-img');
    const leadHpBar = el.querySelector('#tb-lead-hp');
    const wildHpBar = el.querySelector('#tb-wild-hp');
    const leadHpTxt = el.querySelector('#tb-lead-hp-txt');
    const wildHpTxt = el.querySelector('#tb-wild-hp-txt');
    const vfxSlot = el.querySelector('#tb-vfx-slot');
    const popSlot = el.querySelector('#tb-pop-slot');
    const caption = el.querySelector('#tb-caption');
    const movesEl = el.querySelector('#tb-moves');
    const modeRow = el.querySelector('#tb-mode-row');
    const warnEl = el.querySelector('#tb-rare-warn');
    const exitBtn = el.querySelector('#tb-exit-btn');

    function setHpUi(side, hp, maxHp) {
      const pct = Math.max(0, Math.min(100, Math.round((hp / Math.max(1, maxHp)) * 100)));
      const bar = side === 'wild' ? wildHpBar : leadHpBar;
      const txt = side === 'wild' ? wildHpTxt : leadHpTxt;
      bar.style.width = `${pct}%`;
      bar.classList.remove('hp-low', 'hp-mid');
      const cls = hpBarColorClass(hp, maxHp);
      if (cls) bar.classList.add(cls);
      txt.textContent = `HP ${hp}/${maxHp}`;
    }

    function playSingleAction(act, onFinish) {
      const isLeadAtk = act.side === 'lead';
      const atkImg = isLeadAtk ? leadImg : wildImg;
      const defImg = isLeadAtk ? wildImg : leadImg;
      const atkName = isLeadAtk ? leadName : wildName;
      const mvName = isZh ? act.move.zh : act.move.en;
      const prioStr = act.priority ? (isZh ? ` [先制+${act.priority}]` : ` [Prio+${act.priority}]`) : '';

      caption.innerHTML = `${isLeadAtk ? '⚔️' : '⚠️'} <b>${esc(atkName)}</b>${prioStr} ${isZh ? '使出了' : 'used'} <b>${act.move.icon} ${esc(mvName)}</b>!`;
      atkImg.classList.add(isLeadAtk ? 'anim-lunge-r' : 'anim-lunge-l');
      vfxSlot.innerHTML = renderVfxHtml(act.move, !isLeadAtk);
      if (act.move.vfx === 'quake') arena.classList.add('anim-shake');

      after(440, () => {
        if (act.eff === 0 || act.damage === 0) {
          popSlot.innerHTML = `<div class="eff-pop resist">${act.move.id === 'splash' ? (isZh ? '💦 什么也没发生…' : '💦 Nothing happened…') : (isZh ? '🛡️ 属性无效 0×!' : '🛡️ No Effect!')}</div>`;
        } else {
          defImg.classList.add('anim-hit');
          arena.classList.add('anim-shake');
          setHpUi(isLeadAtk ? 'wild' : 'lead', act.hpAfter, act.maxHp);
          const effStr = act.eff >= 4 ? (isZh ? ' 4×四倍!' : ' 4×!') : act.eff >= 2 ? (isZh ? ' 2×拔群!' : ' 2×!') : act.eff < 1 ? (isZh ? ' 抵抗' : ' Resisted') : '';
          const heldStr = act.heldAt1 ? (isZh ? ' · 🗡️留1HP!' : ' · 🗡️Held at 1HP!') : '';
          popSlot.innerHTML = `<div class="eff-pop ${act.eff >= 2 ? 'super' : 'resist'}">-${act.damage} HP${effStr}${heldStr}</div>`;
        }
      });

      after(920, () => {
        arena.classList.remove('anim-shake');
        atkImg.classList.remove('anim-lunge-r', 'anim-lunge-l');
        defImg.classList.remove('anim-hit');
        vfxSlot.innerHTML = '';
        onFinish();
      });
    }

    el.addEventListener('click', async (e) => {
      const modeBtn = e.target.closest('[data-set-mode]');
      if (modeBtn && !animating && !ended) {
        curMode = modeBtn.dataset.setMode;
        rareKoArmed = false;
        el.querySelectorAll('[data-set-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.setMode === curMode)));
        if (warnEl) warnEl.style.display = (isRare && curMode === 'ko') ? 'block' : 'none';
        return;
      }
      const mvBtn = e.target.closest('[data-pick-move]');
      if (!mvBtn || mvBtn.disabled || animating || ended) return;
      const pickedId = mvBtn.dataset.pickMove;
      const pickedObj = (wild.moveMatchups || []).find((x) => x.id === pickedId);
      const effectiveMode = pickedObj?.falseSwipe ? 'weaken' : curMode;

      if (isRare && effectiveMode === 'ko' && !rareKoArmed) {
        rareKoArmed = true;
        if (warnEl) {
          warnEl.textContent = isZh ? '⚠️ 再次点击该技能确认全力击倒闪光/传说！' : '⚠️ Click again to confirm KO on this Shiny/Legendary!';
          warnEl.style.display = 'block';
        }
        return;
      }

      animating = true;
      movesEl.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      if (warnEl) warnEl.style.display = 'none';

      try {
        const res = await onTurn(pickedId, effectiveMode);
        if (!res || !res.ok || !res.turnAnim) {
          animating = false;
          movesEl.innerHTML = renderMoveBtns();
          return;
        }
        const ta = res.turnAnim;
        caption.innerHTML = `⚡ <b>${esc(isZh ? ta.speedReasonZh : ta.speedReasonEn)}</b>`;

        const finishTurn = () => {
          // Refresh latest wild & lead state if still in grass
          const nextWild = res.state?.wildQueue?.find((w) => w.id === wild.id);
          const nextLead = res.state?.party?.[0];
          if (nextWild) wild = nextWild;
          if (nextLead) lead = nextLead;

          if (ta.outcome === 'ko') {
            ended = true;
            wildImg.classList.add('anim-faint');
            popSlot.innerHTML = `<div class="reward-pop">💥 +${ta.expGain} EXP · +${ta.coinBonus} 🪙</div>`;
            const lvStr = (ta.levelUps || []).length
              ? (isZh ? ` · 🎉 ${ta.levelUps.map((x) => `${x.zh}→Lv.${x.level}`).join('、')}` : ` · 🎉 ${ta.levelUps.map((x) => `${x.en}→Lv.${x.level}`).join(', ')}`)
              : '';
            caption.innerHTML = isZh
              ? `💥 <b>第 ${ta.turn} 回合击倒胜利！</b>获得海量经验 <b>+${ta.expGain} EXP</b> · <b>+${ta.coinBonus} 金币</b>${esc(lvStr)}`
              : `💥 <b>Turn ${ta.turn} KO Victory!</b> Massive <b>+${ta.expGain} EXP</b> · <b>+${ta.coinBonus} Coins</b>${esc(lvStr)}`;
            modeRow.style.display = 'none';
            movesEl.style.display = 'none';
            exitBtn.className = 'act-btn gold';
            exitBtn.textContent = isZh ? '太棒了！继续' : 'Awesome! Continue';
          } else if (ta.outcome === 'fainted') {
            ended = true;
            leadImg.classList.add('anim-faint');
            popSlot.innerHTML = `<div class="eff-pop resist">+${ta.expGain} EXP</div>`;
            caption.innerHTML = isZh
              ? `🛡️ <b>${esc(leadName)} 体力耗尽！</b>已安全撤回牧场恢复满血（+${ta.expGain} 实战经验）。野生 ${esc(wildName)} 剩余 HP <b>${ta.wildEndHp}/${ta.wildMaxHp}</b>，可换首位续战或丢球！`
              : `🛡️ <b>${esc(leadName)} fainted!</b> Safely healed at Ranch (+${ta.expGain} EXP). Wild ${esc(wildName)} has <b>${ta.wildEndHp}/${ta.wildMaxHp} HP</b> left — switch lead or throw a ball!`;
            modeRow.style.display = 'none';
            movesEl.style.display = 'none';
            exitBtn.className = 'act-btn gold';
            exitBtn.textContent = isZh ? '返回牧场换人' : 'Return to Ranch';
          } else {
            // Both survived -> immediately ready for next turn!
            animating = false;
            rareKoArmed = false;
            if (ta.weakened) wildImg.classList.add('anim-weakened-pulse');
            const weakHint = ta.weakened
              ? (isZh ? ` · <b style="color:#b45309">💥已残血虚弱，现在丢球捕捉率大涨！</b>` : ` · <b style="color:#b45309">💥Low HP — great time to throw a Poké Ball!</b>`)
              : '';
            const bonusHint = ta.expGain > 0 ? ` (+${ta.expGain} EXP)` : '';
            caption.innerHTML = isZh
              ? `⚔️ 第 ${ta.turn + 1} 回合：请选择下一招${bonusHint}${weakHint}`
              : `⚔️ Turn ${ta.turn + 1}: Choose your next move${bonusHint}${weakHint}`;
            movesEl.innerHTML = renderMoveBtns();
            if (ta.weakened) {
              exitBtn.className = 'act-btn gold';
              exitBtn.textContent = isZh ? '🔴 野生怪已残血！立刻去丢球' : '🔴 Low HP! Go Throw Poké Ball';
            }
          }
        };

        after(260, () => {
          const acts = ta.actions || [];
          if (acts.length === 0) { finishTurn(); return; }
          playSingleAction(acts[0], () => {
            if (acts.length >= 2) {
              after(160, () => playSingleAction(acts[1], finishTurn));
            } else {
              finishTurn();
            }
          });
        });
      } catch {
        animating = false;
        movesEl.innerHTML = renderMoveBtns();
      }
    });

    return close;
  }

  // 1. BATTLE + SIGNATURE MOVE VFX ANIMATION
  function playBattle(anim, { catalog, isZh, onDone }) {
    const leadSp = findSpecies(catalog, anim.leadId);
    const wildSp = findSpecies(catalog, anim.wildId);
    const leadName = isZh ? anim.leadZh : (anim.leadEn || anim.leadZh);
    const wildName = isZh ? anim.wildZh : (anim.wildEn || anim.wildZh);
    const moveName = isZh ? anim.move.zh : anim.move.en;
    const counterName = isZh ? anim.counterMove.zh : anim.counterMove.en;
    const isKo = anim.mode === 'ko';

    const { el, after, close } = mountStage(`
      <div class="battle-arena" id="anim-arena">
        <div class="arena-top-hud">
          <div class="hp-box">
            <div class="hp-head"><span>${anim.wildShiny ? '✨' : ''}${esc(wildName)}</span><b>Lv.${anim.wildLevel}</b></div>
            <div class="hp-track"><div class="hp-fill" id="wild-hp" style="width:100%"></div></div>
          </div>
          <div class="arena-wild-wrap">
            <div class="pad"></div>
            <img id="anim-wild-img" class="arena-sprite wild-sp ${anim.wildShiny ? 'shiny-glow' : ''}"
                 src="${spriteUrl(wildSp, anim.wildShiny, true)}"
                 onerror="this.onerror=null;this.src='${artUrl(wildSp, anim.wildShiny)}'" alt="" />
          </div>
        </div>
        <div id="anim-vfx-slot"></div>
        <div id="anim-pop-slot" class="arena-pop-slot"></div>
        <div class="arena-bot-hud">
          <div class="arena-lead-wrap">
            <div class="pad"></div>
            <img id="anim-lead-img" class="arena-sprite lead-sp ${anim.leadShiny ? 'shiny-glow' : ''}"
                 src="${spriteUrl(leadSp, anim.leadShiny, true)}"
                 onerror="this.onerror=null;this.src='${artUrl(leadSp, anim.leadShiny)}'" alt="" />
          </div>
          <div class="hp-box">
            <div class="hp-head"><span>${anim.leadShiny ? '✨' : ''}${esc(leadName)}</span><b>Lv.${anim.leadLevel}</b></div>
            <div class="hp-track"><div class="hp-fill" id="lead-hp" style="width:100%"></div></div>
          </div>
        </div>
      </div>
      <div class="anim-caption" id="anim-caption">⚔️ ${esc(leadName)} ${isZh ? '使出了' : 'used'} <b>${anim.move.icon} ${esc(moveName)}</b>!</div>
      <div class="anim-footer">
        <button class="act-btn gold" style="width:100%" data-anim-close="1" id="anim-ok-btn">${isZh ? '跳过动画' : 'Skip'}</button>
      </div>
    `);

    const arena = el.querySelector('#anim-arena');
    const leadImg = el.querySelector('#anim-lead-img');
    const wildImg = el.querySelector('#anim-wild-img');
    const wildHp = el.querySelector('#wild-hp');
    const leadHp = el.querySelector('#lead-hp');
    const vfxSlot = el.querySelector('#anim-vfx-slot');
    const popSlot = el.querySelector('#anim-pop-slot');
    const caption = el.querySelector('#anim-caption');
    const okBtn = el.querySelector('#anim-ok-btn');

    // Step 1: Lead lunges + launches signature move
    after(120, () => {
      leadImg.classList.add('anim-lunge-r');
      vfxSlot.innerHTML = renderVfxHtml(anim.move, false);
      if (anim.move.vfx === 'quake') arena.classList.add('anim-shake');
    });

    // Step 2: Impact on Wild Pokémon + effectiveness badge
    after(560, () => {
      wildImg.classList.add('anim-hit');
      arena.classList.add('anim-shake');
      const effText = effBadgeText(anim.leadEff, isZh);
      if (effText) {
        popSlot.innerHTML = `<div class="eff-pop ${anim.leadEff >= 2 ? 'super' : 'resist'}">${effText}</div>`;
      }
      if (anim.won) {
        wildHp.style.width = isKo ? '0%' : '14%';
        wildHp.classList.add(isKo ? 'hp-low' : 'hp-low');
      } else {
        wildHp.style.width = '74%';
      }
    });

    after(980, () => {
      arena.classList.remove('anim-shake');
      wildImg.classList.remove('anim-hit');
      leadImg.classList.remove('anim-lunge-r');
      vfxSlot.innerHTML = '';

      if (anim.won) {
        if (isKo) {
          wildImg.classList.add('anim-faint');
          popSlot.innerHTML = `<div class="reward-pop">💥 +${anim.expGain} EXP · +${anim.coinBonus} 🪙</div>`;
          const lvStr = (anim.levelUps || []).length
            ? (isZh ? ` · 🎉 ${anim.levelUps.map((x) => `${x.zh}→Lv.${x.level}`).join('、')}` : ` · 🎉 ${anim.levelUps.map((x) => `${x.en}→Lv.${x.level}`).join(', ')}`)
            : '';
          caption.innerHTML = isZh
            ? `💥 <b>击倒成功！</b>获得海量练级经验 <b>+${anim.expGain} EXP</b> · <b>+${anim.coinBonus} 金币</b>${esc(lvStr)}`
            : `💥 <b>KO Victory!</b> Massive <b>+${anim.expGain} EXP</b> · <b>+${anim.coinBonus} Coins</b>${esc(lvStr)}`;
        } else {
          wildImg.classList.add('anim-weakened-pulse');
          popSlot.innerHTML = `<div class="reward-pop">${isZh ? '💥 残血虚弱 +35% 捕捉率' : '💥 Weakened! +35% Catch Rate'}</div>`;
          caption.innerHTML = isZh
            ? `⚔️ <b>削弱成功！</b>${esc(wildName)} 进入残血状态（+35% 捕捉率），获 <b>+${anim.expGain} EXP</b>！`
            : `⚔️ <b>Weakened!</b> ${esc(wildName)} is at low HP (+35% catch rate) · <b>+${anim.expGain} EXP</b>!`;
        }
        okBtn.textContent = isZh ? '太棒了！继续' : 'Awesome! Continue';
        if (onDone) onDone();
      } else {
        // Wild counter-attacks!
        caption.innerHTML = `⚠️ ${esc(wildName)} ${isZh ? '反击使出了' : 'countered with'} <b>${anim.counterMove.icon} ${esc(counterName)}</b>!`;
        wildImg.classList.add('anim-lunge-l');
        vfxSlot.innerHTML = renderVfxHtml(anim.counterMove, true);

        after(420, () => {
          leadImg.classList.add('anim-hit');
          arena.classList.add('anim-shake');
          leadHp.style.width = '16%';
          leadHp.classList.add('hp-low');
        });
        after(850, () => {
          arena.classList.remove('anim-shake');
          vfxSlot.innerHTML = '';
          popSlot.innerHTML = `<div class="eff-pop resist">+${anim.expGain} EXP</div>`;
          caption.innerHTML = isZh
            ? `🛡️ <b>暂未打过</b>（对方战力约 ${anim.gap}×）· 获 +${anim.expGain} 实战经验，建议换克制属性首位或升级再战！`
            : `🛡️ <b>Too strong</b> (~${anim.gap}× power) · +${anim.expGain} EXP — switch to a type-advantage lead or level up!`;
          okBtn.textContent = isZh ? '撤退整备' : 'Regroup';
          if (onDone) onDone();
        });
      }
    });

    return close;
  }

  // 2. POKÉ BALL THROW -> ABSORB -> WOBBLE -> STARBURST / BREAK FREE
  function playCatch(anim, { catalog, isZh, onDone }) {
    const sp = findSpecies(catalog, anim.wildId);
    const name = isZh ? anim.wildZh : (anim.wildEn || anim.wildZh);
    const ballCls = `ball-${anim.ballId || 'poke_ball'}`;

    const { el, after, close } = mountStage(`
      <div class="catch-stage" id="catch-stage">
        <div class="pad catch-pad"></div>
        <img id="catch-mon" class="catch-mon ${anim.wildShiny ? 'shiny-glow' : ''}"
             src="${artUrl(sp, anim.wildShiny)}" alt="${esc(name)}" />
        <div id="catch-flash" class="capture-flash"></div>
        <div id="catch-ball" class="css-pokeball ${ballCls} anim-ball-arc">
          <div class="pb-top"></div>
          <div class="pb-band"></div>
          <div class="pb-btn"></div>
        </div>
        <div id="catch-stars" class="catch-stars"></div>
      </div>
      <div class="anim-caption" id="catch-caption">${isZh ? `丢出了精灵球瞄准 ${esc(name)}…` : `Throwing Poké Ball at ${esc(name)}…`}</div>
      <div id="catch-details" class="anim-subdetails" style="display:none"></div>
      <div class="anim-footer">
        <button class="act-btn gold" style="width:100%" data-anim-close="1" id="catch-ok-btn">${isZh ? '跳过动画' : 'Skip'}</button>
      </div>
    `);

    const mon = el.querySelector('#catch-mon');
    const ball = el.querySelector('#catch-ball');
    const flash = el.querySelector('#catch-flash');
    const stars = el.querySelector('#catch-stars');
    const caption = el.querySelector('#catch-caption');
    const details = el.querySelector('#catch-details');
    const okBtn = el.querySelector('#catch-ok-btn');

    // 450ms: Absorb Pokémon into Poké Ball
    after(450, () => {
      flash.classList.add('active');
      mon.classList.add('anim-absorb');
      caption.textContent = isZh ? '吸入精灵球中…' : 'Absorbing into Poké Ball…';
    });

    // 820ms: Ball drops and wobbles (1..3 times)
    after(820, () => {
      flash.classList.remove('active');
      ball.classList.remove('anim-ball-arc');
      ball.classList.add('anim-ball-center');
    });

    const totalShakes = anim.shakes || 2;
    for (let i = 0; i < totalShakes; i++) {
      after(980 + i * 440, () => {
        ball.classList.remove('anim-ball-wobble');
        void ball.offsetWidth;
        ball.classList.add('anim-ball-wobble');
        caption.textContent = (isZh ? '摇晃中' : 'Wiggling') + ' ' + '●'.repeat(i + 1) + '○'.repeat(Math.max(0, 3 - i - 1));
      });
    }

    const resolveAt = 1040 + totalShakes * 440;
    after(resolveAt, () => {
      ball.classList.remove('anim-ball-wobble');
      if (anim.caught) {
        ball.classList.add('pb-locked');
        stars.innerHTML = '<span class="cstar s1">⭐</span><span class="cstar s2">✨</span><span class="cstar s3">⭐</span>';
        caption.innerHTML = isZh
          ? `🎉 <b>收服成功！</b>${anim.wildShiny ? '✨闪光 ' : ''}${esc(name)} (Lv.${anim.wildLevel}) 已加入${anim.dest === 'party' ? '同行队伍' : '电脑箱'}！`
          : `🎉 <b>Gotcha!</b> Caught ${anim.wildShiny ? '✨ Shiny ' : ''}${esc(name)} (Lv.${anim.wildLevel})!`;
        // Reveal proud caught art & IVs right below
        after(450, () => {
          ball.style.opacity = '0';
          mon.classList.remove('anim-absorb');
          mon.classList.add('anim-caught-reveal');
          details.style.display = 'block';
          details.innerHTML = `<div>+${anim.catchExp || 0} EXP · +${anim.bonusCoins || 0} 🪙</div><div style="margin-top:4px">${esc(formatIvs(anim.ivs, isZh))}</div>`;
        });
        okBtn.textContent = isZh ? '太棒了！继续摸鱼' : 'Awesome! Continue';
      } else {
        ball.classList.add('anim-ball-burst');
        mon.classList.remove('anim-absorb');
        mon.classList.add(anim.fled ? 'anim-flee-dash' : 'anim-breakout');
        caption.innerHTML = anim.fled
          ? (isZh ? `💨 <b>${esc(name)} 挣脱并逃进了草丛…</b>` : `💨 <b>${esc(name)} broke free and fled…</b>`)
          : (isZh ? `😅 <b>差点就抓到了！</b>${esc(name)} 挣脱了出来，再丢一颗试试！` : `😅 <b>So close!</b> ${esc(name)} broke free — try another ball!`);
        okBtn.textContent = isZh ? '知道了' : 'OK';
      }
      if (onDone) onDone();
    });

    return close;
  }

  // 3. RAZZ BERRY HEART TOSS (Quick 1.0s juicy mini-animation!)
  function playBerry(anim, { catalog, isZh }) {
    const sp = findSpecies(catalog, anim.wildId);
    const name = isZh ? anim.wildZh : (anim.wildEn || anim.wildZh);
    const { el, after, close } = mountStage(`
      <div class="catch-stage" style="min-height:175px">
        <div class="pad catch-pad"></div>
        <img id="berry-mon" class="catch-mon" src="${artUrl(sp, anim.wildShiny)}" alt="" />
        <div class="berry-fly">🍓</div>
        <div id="berry-hearts" class="catch-stars"></div>
      </div>
      <div class="anim-caption">${isZh ? `🍓 喂了蔓莓果，<b>${esc(name)}</b> 变得温顺了（捕捉率 +28%）！` : `🍓 Fed a Razz Berry! <b>${esc(name)}</b> calmed down (+28% catch rate)!`}</div>
    `);
    after(380, () => {
      el.querySelector('#berry-mon').classList.add('anim-happy-hop');
      el.querySelector('#berry-hearts').innerHTML = '<span class="cstar s1">💕</span><span class="cstar s2">🍓</span><span class="cstar s3">💖</span>';
    });
    after(1250, close);
    return close;
  }

  // 4. EVOLUTION WHITE-GLOW SILHOUETTE MORPH
  function playEvolve({ fromId, toId, shiny, level, bst, ivs }, { catalog, isZh }) {
    const oldSp = findSpecies(catalog, fromId);
    const newSp = findSpecies(catalog, toId);
    const fromName = isZh ? oldSp.zh : oldSp.en;
    const toName = isZh ? newSp.zh : newSp.en;

    const { el, after, close } = mountStage(`
      <div class="evo-stage">
        <div class="evo-rays" id="evo-rays"></div>
        <img id="evo-img" class="evo-mon anim-evo-glow" src="${artUrl(oldSp, shiny)}" alt="" />
        <div id="evo-flash" class="capture-flash"></div>
      </div>
      <div class="anim-caption" id="evo-caption">✨ ${isZh ? `什么？！<b>${esc(fromName)}</b> 的样子……` : `What?! <b>${esc(fromName)}</b> is evolving…`}</div>
      <div id="evo-details" class="anim-subdetails" style="display:none"></div>
      <div class="anim-footer">
        <button class="act-btn gold" style="width:100%" data-anim-close="1" id="evo-ok-btn">${isZh ? '跳过动画' : 'Skip'}</button>
      </div>
    `);

    const img = el.querySelector('#evo-img');
    const flash = el.querySelector('#evo-flash');
    const rays = el.querySelector('#evo-rays');
    const caption = el.querySelector('#evo-caption');
    const details = el.querySelector('#evo-details');
    const okBtn = el.querySelector('#evo-ok-btn');

    after(1050, () => { flash.classList.add('active'); });
    after(1250, () => {
      img.src = artUrl(newSp, shiny);
      img.classList.remove('anim-evo-glow');
      img.classList.add('anim-caught-reveal');
      rays.classList.add('active');
      flash.classList.remove('active');
      caption.innerHTML = isZh
        ? `🎉 <b>恭喜！${esc(fromName)} 进化成了 ${esc(toName)}！</b>`
        : `🎉 <b>Congratulations! ${esc(fromName)} evolved into ${esc(toName)}!</b>`;
      details.style.display = 'block';
      details.innerHTML = `<div>Lv.${level} · ${isZh ? `种族总值跃升至 ${bst || newSp.bst}！` : `BST jumped to ${bst || newSp.bst}!`}</div>${ivs ? `<div style="margin-top:4px">${esc(formatIvs(ivs, isZh))}</div>` : ''}`;
      okBtn.textContent = isZh ? '太棒了！继续摸鱼' : 'Awesome! Continue';
    });

    return close;
  }

  // 5. EGG WOBBLE -> CRACK -> BABY HATCH
  function playHatch({ pokemon, dest }, { catalog, isZh }) {
    const sp = findSpecies(catalog, pokemon.speciesId);
    const name = isZh ? sp.zh : sp.en;

    const { el, after, close } = mountStage(`
      <div class="evo-stage">
        <div class="evo-rays" id="hatch-rays"></div>
        <div id="hatch-egg" class="big-egg anim-egg-wobble">🥚</div>
        <img id="hatch-img" class="evo-mon" style="display:none" src="${artUrl(sp, pokemon.shiny)}" alt="" />
        <div id="hatch-flash" class="capture-flash"></div>
      </div>
      <div class="anim-caption" id="hatch-caption">🥚 ${isZh ? '咦？宝可梦蛋好像要破壳了……' : 'Oh? The Pokémon Egg is hatching…'}</div>
      <div id="hatch-details" class="anim-subdetails" style="display:none"></div>
      <div class="anim-footer">
        <button class="act-btn gold" style="width:100%" data-anim-close="1" id="hatch-ok-btn">${isZh ? '跳过动画' : 'Skip'}</button>
      </div>
    `);

    const egg = el.querySelector('#hatch-egg');
    const img = el.querySelector('#hatch-img');
    const flash = el.querySelector('#hatch-flash');
    const rays = el.querySelector('#hatch-rays');
    const caption = el.querySelector('#hatch-caption');
    const details = el.querySelector('#hatch-details');
    const okBtn = el.querySelector('#hatch-ok-btn');

    after(980, () => { flash.classList.add('active'); });
    after(1180, () => {
      egg.style.display = 'none';
      img.style.display = 'block';
      img.classList.add('anim-caught-reveal');
      if (pokemon.shiny) img.classList.add('shiny-glow');
      rays.classList.add('active');
      flash.classList.remove('active');
      caption.innerHTML = isZh
        ? `🐣 <b>破壳诞生！</b>${pokemon.shiny ? '✨闪光 ' : ''}${esc(name)} (Lv.1 · ${dest === 'party' ? '已入队' : '已入电脑箱'})！`
        : `🐣 <b>Hatched!</b> ${pokemon.shiny ? '✨ Shiny ' : ''}${esc(name)} (Lv.1 · ${dest === 'party' ? 'Joined Party' : 'Sent to Box'})!`;
      details.style.display = 'block';
      details.innerHTML = `<div>${esc(formatIvs(pokemon.ivs, isZh))}</div>`;
      okBtn.textContent = isZh ? '太棒了！继续摸鱼' : 'Awesome! Continue';
    });

    return close;
  }

  const api = { openTurnBattle, playBattle, playCatch, playBerry, playEvolve, playHatch };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.RanchAnim = api;
})(typeof window !== 'undefined' ? window : globalThis);
