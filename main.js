(() => {
  "use strict";

  const posts = Array.isArray(window.ZEROECHO_POSTS) ? window.ZEROECHO_POSTS : [];

  /* =========================================================
     1. Toast 提示 + 一键复制邮箱
     ========================================================= */
  const toastEl = document.getElementById("toast");
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2400);
  }

  const copyEmailBtn = document.getElementById("copy-email-btn");
  if (copyEmailBtn) {
    copyEmailBtn.addEventListener("click", async () => {
      const email = copyEmailBtn.dataset.email;
      try {
        await navigator.clipboard.writeText(email);
      } catch {
        const input = document.createElement("input");
        input.value = email;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      showToast(`已复制邮箱：${email}`);
    });
  }

  /* =========================================================
     2. 实时时钟（UTC+8 北京时间）
     ========================================================= */
  const heroClockEl = document.getElementById("hero-clock");
  const heroDateEl = document.getElementById("hero-date");
  const miniClockEl = document.getElementById("mini-clock");
  const yearEl = document.getElementById("year");

  function updateClock() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const bj = new Date(utcMs + 8 * 3600000);

    const hh = pad(bj.getHours());
    const mm = pad(bj.getMinutes());
    const ss = pad(bj.getSeconds());

    heroClockEl.textContent = `${hh}:${mm}:${ss}`;
    miniClockEl.textContent = `${hh}:${mm}`;
    yearEl.textContent = String(bj.getFullYear());

    const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    heroDateEl.textContent = `${bj.getFullYear()} / ${pad(bj.getMonth() + 1)} / ${pad(bj.getDate())} · ${weekdays[bj.getDay()]}`;
  }

  updateClock();
  setInterval(updateClock, 1000);

  /* =========================================================
     3. 聚合搜索框 + 站内教程实时过滤
     ========================================================= */
  const ENGINES = {
    local: {
      placeholder: "搜索站内教程标题、标签或关键词…（按 / 快速聚焦）",
      url: null,
    },
    bing: {
      placeholder: "使用 Bing 必应搜索全网…",
      url: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}`,
    },
    google: {
      placeholder: "使用 Google 搜索全网…",
      url: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
    },
    github: {
      placeholder: "在 GitHub 中搜索仓库与代码…",
      url: (q) => `https://github.com/search?q=${encodeURIComponent(q)}`,
    },
    bilibili: {
      placeholder: "在 B站 搜索视频教程…",
      url: (q) => `https://search.bilibili.com/all?keyword=${encodeURIComponent(q)}`,
    },
  };

  let currentEngine = "local";
  let currentCategory = "全部";
  let searchQuery = "";

  const engineTabs = document.querySelectorAll(".engine-tab");
  const searchForm = document.getElementById("search-form");
  const searchInput = document.getElementById("search-input");
  const searchClear = document.getElementById("search-clear");
  const postsGrid = document.getElementById("posts-grid");
  const postsEmpty = document.getElementById("posts-empty");
  const postCountEl = document.getElementById("post-count");
  const categoryBar = document.getElementById("category-bar");

  engineTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      currentEngine = tab.dataset.engine;
      engineTabs.forEach((t) => t.classList.toggle("active", t === tab));
      searchInput.placeholder = ENGINES[currentEngine].placeholder;
      searchInput.focus();
      if (currentEngine === "local") {
        searchQuery = searchInput.value.trim();
        renderPosts();
      } else if (searchQuery) {
        searchQuery = "";
        renderPosts();
      }
    });
  });

  searchInput.addEventListener("input", () => {
    const val = searchInput.value.trim();
    searchClear.classList.toggle("hidden", val.length === 0);
    if (currentEngine === "local") {
      searchQuery = val;
      renderPosts();
    }
  });

  searchClear.addEventListener("click", () => {
    searchInput.value = "";
    searchClear.classList.add("hidden");
    searchQuery = "";
    renderPosts();
    searchInput.focus();
  });

  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    if (!q) {
      searchInput.focus();
      return;
    }
    if (currentEngine === "local") {
      searchQuery = q;
      renderPosts();
      document.getElementById("tutorials-section").scrollIntoView({ behavior: "smooth" });
    } else {
      window.open(ENGINES[currentEngine].url(q), "_blank", "noopener,noreferrer");
    }
  });

  // 按 "/" 快速聚焦搜索框（在游戏弹窗未打开时生效）
  window.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== searchInput) {
      const gameOpen = document.getElementById("game-modal")?.classList.contains("open");
      if (gameOpen) return;
      e.preventDefault();
      searchInput.focus();
    }
  });

  /* =========================================================
     4. 教程列表渲染 + 分类筛选 + 轻量 Markdown 阅读器
     ========================================================= */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderInlineMarkdown(text) {
    return escapeHtml(text)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }

  function renderMarkdown(md) {
    const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
    const html = [];
    let inCode = false;
    let codeBuf = [];
    let inList = false;

    const closeList = () => {
      if (inList) {
        html.push("</ul>");
        inList = false;
      }
    };

    for (const line of lines) {
      if (line.trim().startsWith("```")) {
        closeList();
        if (!inCode) {
          inCode = true;
          codeBuf = [];
        } else {
          html.push(`<pre><code>${escapeHtml(codeBuf.join("\n"))}</code></pre>`);
          inCode = false;
        }
        continue;
      }

      if (inCode) {
        codeBuf.push(line);
        continue;
      }

      const trimmed = line.trim();
      if (!trimmed) {
        closeList();
        continue;
      }

      if (trimmed.startsWith("### ")) {
        closeList();
        html.push(`<h3>${renderInlineMarkdown(trimmed.slice(4))}</h3>`);
      } else if (trimmed.startsWith("## ")) {
        closeList();
        html.push(`<h2>${renderInlineMarkdown(trimmed.slice(3))}</h2>`);
      } else if (trimmed.startsWith("> ")) {
        closeList();
        html.push(`<blockquote>${renderInlineMarkdown(trimmed.slice(2))}</blockquote>`);
      } else if (trimmed.startsWith("- ")) {
        if (!inList) {
          html.push("<ul>");
          inList = true;
        }
        html.push(`<li>${renderInlineMarkdown(trimmed.slice(2))}</li>`);
      } else {
        closeList();
        html.push(`<p>${renderInlineMarkdown(trimmed)}</p>`);
      }
    }

    closeList();
    if (inCode) {
      html.push(`<pre><code>${escapeHtml(codeBuf.join("\n"))}</code></pre>`);
    }
    return html.join("\n");
  }

  function buildCategories() {
    const cats = ["全部", ...new Set(posts.map((p) => p.category))];
    categoryBar.innerHTML = "";
    cats.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cat-pill${cat === currentCategory ? " active" : ""}`;
      btn.textContent = cat;
      btn.addEventListener("click", () => {
        currentCategory = cat;
        categoryBar.querySelectorAll(".cat-pill").forEach((b) => b.classList.toggle("active", b === btn));
        renderPosts();
      });
      categoryBar.appendChild(btn);
    });
  }

  function renderPosts() {
    const q = searchQuery.toLowerCase();
    const filtered = posts.filter((p) => {
      const catOk = currentCategory === "全部" || p.category === currentCategory;
      if (!catOk) return false;
      if (!q) return true;
      const hay = `${p.title} ${p.summary} ${p.category} ${(p.tags || []).join(" ")} ${p.content}`.toLowerCase();
      return hay.includes(q);
    });

    postCountEl.textContent = `${filtered.length} 篇`;
    postsGrid.innerHTML = "";
    postsEmpty.classList.toggle("hidden", filtered.length > 0);

    filtered.forEach((post) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "post-card";
      card.innerHTML = `
        <div>
          <div class="post-meta">
            <span class="post-cat">${escapeHtml(post.category)}</span>
            <span>${escapeHtml(post.date)} · ${escapeHtml(post.readTime || "3 min")}</span>
          </div>
          <h3 class="post-title" style="margin-top:12px;">${escapeHtml(post.title)}</h3>
          <p class="post-summary" style="margin-top:8px;">${escapeHtml(post.summary)}</p>
        </div>
        <div class="post-footer">
          <div class="post-tags">
            ${(post.tags || []).slice(0, 3).map((t) => `<span class="post-tag">#${escapeHtml(t)}</span>`).join("")}
          </div>
          <span class="post-read-link">阅读 →</span>
        </div>
      `;
      card.addEventListener("click", () => openReader(post));
      postsGrid.appendChild(card);
    });
  }

  // 阅读器弹窗控制
  const readerModal = document.getElementById("reader-modal");
  const readerCloseBtn = document.getElementById("reader-close-btn");
  const readerMeta = document.getElementById("reader-meta");
  const readerTitle = document.getElementById("reader-title");
  const readerTags = document.getElementById("reader-tags");
  const readerBody = document.getElementById("reader-body");

  function openReader(post) {
    readerMeta.innerHTML = `<span class="post-cat">${escapeHtml(post.category)}</span><span>${escapeHtml(post.date)}</span><span>·</span><span>${escapeHtml(post.readTime || "3 min")}</span>`;
    readerTitle.textContent = post.title;
    readerTags.innerHTML = (post.tags || []).map((t) => `<span class="post-tag">#${escapeHtml(t)}</span>`).join("");
    readerBody.innerHTML = renderMarkdown(post.content);
    readerModal.classList.add("open");
    readerModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeReader() {
    readerModal.classList.remove("open");
    readerModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  readerCloseBtn.addEventListener("click", closeReader);
  readerModal.addEventListener("click", (e) => {
    if (e.target === readerModal) closeReader();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && readerModal.classList.contains("open")) {
      closeReader();
    }
  });

  buildCategories();
  renderPosts();

  /* =========================================================
     5. 顶栏极简环境白噪音开关（点击循环：雨夜 -> 深空 -> 关闭）
     ========================================================= */
  const ambientBtn = document.getElementById("ambient-btn");
  const ambientDot = document.getElementById("ambient-dot");
  const ambientLabel = document.getElementById("ambient-label");

  const AMBIENT_STATES = [
    { key: "off", label: "雨夜静音" },
    { key: "rain", label: "雨夜白噪" },
    { key: "drone", label: "深空低鸣" },
  ];
  let ambientIdx = 0;
  let audioCtx = null;
  let ambientNodes = [];

  function stopAmbient() {
    ambientNodes.forEach((n) => {
      try {
        if (typeof n.stop === "function") n.stop();
        n.disconnect();
      } catch {
        // ignore
      }
    });
    ambientNodes = [];
  }

  function playAmbient(mode) {
    stopAmbient();
    if (mode === "off") return;

    if (!audioCtx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      audioCtx = new Ctor();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();

    const master = audioCtx.createGain();
    master.gain.value = 0.16;
    master.connect(audioCtx.destination);
    ambientNodes.push(master);

    if (mode === "rain") {
      const len = audioCtx.sampleRate * 3;
      const buf = audioCtx.createBuffer(2, len, audioCtx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        let last = 0;
        for (let i = 0; i < len; i++) {
          last = 0.96 * last + 0.04 * (Math.random() * 2 - 1);
          d[i] = last * 2.2;
        }
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 920;
      filter.Q.value = 0.7;
      src.connect(filter);
      filter.connect(master);
      src.start();
      ambientNodes.push(src, filter);
    } else if (mode === "drone") {
      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 460;
      filter.connect(master);
      ambientNodes.push(filter);
      [110, 164.81, 246.94].forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = idx === 0 ? "sine" : "triangle";
        osc.frequency.value = freq;
        g.gain.value = idx === 0 ? 0.25 : 0.09;
        osc.connect(g);
        g.connect(filter);
        osc.start();
        ambientNodes.push(osc, g);
      });
    }
  }

  ambientBtn.addEventListener("click", () => {
    ambientIdx = (ambientIdx + 1) % AMBIENT_STATES.length;
    const st = AMBIENT_STATES[ambientIdx];
    ambientLabel.textContent = st.label;
    ambientDot.classList.toggle("on", st.key !== "off");
    playAmbient(st.key);
  });

  /* =========================================================
     6. 极轻量背景漂浮微光粒子与柔波
     ========================================================= */
  const canvas = document.getElementById("echo-canvas");
  const ctx = canvas.getContext("2d");
  let w = 0;
  let h = 0;
  const flakes = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initFlakes() {
    flakes.length = 0;
    const n = Math.min(42, Math.floor((w * h) / 28000));
    for (let i = 0; i < n; i++) {
      flakes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.8 + 0.6,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.12 - Math.random() * 0.24,
        a: Math.random() * 0.35 + 0.12,
        tint: i % 3 === 0 ? "244, 114, 182" : "186, 230, 253",
      });
    }
  }

  function tick() {
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.x += f.vx;
      f.y += f.vy;
      if (f.y < -10) {
        f.y = h + 10;
        f.x = Math.random() * w;
      }
      if (f.x < 0) f.x = w;
      if (f.x > w) f.x = 0;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${f.tint}, ${f.a})`;
      ctx.fill();
    }
    requestAnimationFrame(tick);
  }

  resize();
  initFlakes();
  tick();
  window.addEventListener("resize", () => {
    resize();
    initFlakes();
  });
})();
