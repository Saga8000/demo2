(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => document.querySelectorAll(s);
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const money = (n, r = Math.round(n * 100) / 100) => new Intl.NumberFormat(CURRENCY.locale, { style: "currency", currency: CURRENCY.code, minimumFractionDigits: r % 1 ? 2 : 0 }).format(r);
  const byId = id => PRODUCTS.find(p => p.id === id);
  const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked: keep in memory */ } };
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const CLOSE = icon("M5 5l14 14M19 5L5 19"), PREV = icon("M15 5l-7 7 7 7"), NEXT = icon("M9 5l7 7-7 7");
  const HEART = icon("M12 20.5C5 15.5 2.5 12 2.5 8.5A4.8 4.8 0 0 1 12 7a4.8 4.8 0 0 1 9.5 1.5c0 3.500-2.5 7-9.5 12z");

  const setPaused = (btn, paused) => { btn.classList.toggle("stopped", paused); btn.setAttribute("aria-label", paused ? "Play" : "Pause"); return paused; };
  // Left and right arrow keys work anywhere inside a moving section.
  const arrowKeys = (section, turn) => $(section).addEventListener("keydown", e => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (by) { e.preventDefault(); turn(by); }
  });

  /* ---------- Daily offers: prices ---------- */
  const today = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  let day = today(), deals = pickDeals();
  // One product per category. Gift box items stay out, so the box is always the cheaper way to buy them.
  function pickDeals() {
    if (!SALE.on) return [];
    return SALE.categories.map((cat, i) => {
      const pool = PRODUCTS.filter(p => p.cat === cat && !BOX.items.some(([id]) => id === p.id));
      return { p: pool[day % pool.length], off: SALE.discounts[(day + i) % SALE.discounts.length] };
    });
  }
  const offOf = p => deals.find(d => d.p === p)?.off || 0;
  const priceOf = p => Math.round(p.price * (100 - offOf(p)) / 100); // whole rupees
  const priceTag = (p, qty = 1) => offOf(p)
    ? `<span class="price sale"><span class="vh">Now </span>${money(priceOf(p) * qty)} <s><span class="vh">was </span>${money(p.price * qty)}</s></span>`
    : `<span class="price">${money(p.price * qty)}</span>`;

  /* ---------- Photos and colours ---------- */
  const chosen = {}; // product id -> colour key picked by the shopper
  const validColor = (p, c) => p.colors ? (p.colors.includes(c) ? c : p.colors[0]) : null;
  const colorOf = p => validColor(p, chosen[p.id]);
  const src = (p, c, n = 1, small) => `img/${p.id}-${p.colors ? c : n}${small ? "-s" : ""}.webp`;
  const alt = (p, c) => c ? `${p.name} in ${COLORS[c].name.toLowerCase()}` : p.name;
  // Every picture the gallery shows: real photos first, then close-ups of the main one.
  const viewsOf = p => [
    ...Array.from({ length: p.photos || 1 }, (_, i) => ({ n: i + 1 })),
    ...(p.zoom || []).map(at => ({ n: 1, at })),
  ];
  const frame = v => v.at ? `transform:scale(2.3);transform-origin:${v.at[0]}% ${v.at[1]}%` : "";
  const sizeText = p => p.sizes ? `${p.sizes[0]} to ${p.sizes.at(-1)} cm` : p.age || "One size";
  const swatches = (p, sel) => p.colors ? `<div class="swatches" role="group" aria-label="Colour">${p.colors.map(c =>
    `<button type="button" class="swatch" style="--c:${COLORS[c].hex}" data-color="${c}" aria-pressed="${c === sel}" aria-label="${COLORS[c].name}" title="${COLORS[c].name}"></button>`).join("")}</div>` : "";

  /* ---------- Movement shared by every product card ---------- */
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const SPRING = "cubic-bezier(.3, 1.5, .5, 1)";
  const inflate = el => still.matches || el?.animate([{ transform: "scale(.6)", opacity: 0 }, {}], { duration: 420, easing: SPRING });
  // Cards swing up into place the first time they scroll into view.
  const arrivals = new IntersectionObserver(seen => seen.filter(s => s.isIntersecting).forEach((s, i) => {
    arrivals.unobserve(s.target);
    if (!still.matches) s.target.animate([{ transform: `translateY(90px) rotate(${i % 2 ? 5 : -5}deg)` }, {}], { duration: 700, delay: i * 70, easing: "cubic-bezier(.2, 1.3, .4, 1)", fill: "backwards" });
  }));
  // Section headings tip forward and stand up as they come into view.
  const headings = new IntersectionObserver(seen => seen.filter(s => s.isIntersecting).forEach(s => {
    headings.unobserve(s.target);
    if (!still.matches) s.target.animate([{ transform: "perspective(700px) rotateX(-75deg)", transformOrigin: "50% 100%" }, { transform: "perspective(700px)", transformOrigin: "50% 100%" }], { duration: 900, easing: "cubic-bezier(.25, 1.6, .45, 1)" });
  }), { rootMargin: "0px 0px -8% 0px" });
  $$("main h2, .foot h2").forEach(h => headings.observe(h));
  const h1 = $("#hero-title");
  h1.innerHTML = h1.textContent.split(" ").map(w => `<span class="word">${w}</span>`).join(" ");
  if (!still.matches) h1.querySelectorAll(".word").forEach((w, i) => w.animate([{ transform: "translateY(60%) rotate(6deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 800, delay: 60 * i, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "backwards" }));
  const arrive = box => box.querySelectorAll(".card").forEach(c => arrivals.observe(c));
  // Filtering and sorting: cards that stay glide to their new place, new ones pop in.
  function rearrange(box, render) {
    const old = new Map([...box.children].map(c => [c.dataset.id, c.getBoundingClientRect()]));
    render();
    if (!old.size || still.matches) return arrive(box);
    [...box.children].forEach(c => {
      const a = old.get(c.dataset.id), b = c.getBoundingClientRect();
      if (b.top > innerHeight || b.bottom < 0) arrivals.observe(c);
      else if (!a) inflate(c);
      else if (a.left !== b.left || a.top !== b.top) c.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, {}], { duration: 550, easing: "cubic-bezier(.2, 1.15, .4, 1)" });
    });
  }
  // A new colour spreads up from the swatches over the old photo.
  function recolour(img, url) {
    if (still.matches || img.getAttribute("src") === url) { img.src = url; return; }
    img.parentNode.querySelectorAll(".ghost").forEach(g => g.remove());
    const ghost = img.cloneNode();
    ghost.className = "ghost"; ghost.alt = "";
    img.before(ghost);
    img.src = url;
    img.style.clipPath = "circle(0 at 20% 100%)";
    img.decode().catch(() => {}).then(() => {
      if (!ghost.isConnected) return; // a newer colour took over
      img.style.clipPath = "";
      img.animate([{ clipPath: "circle(0 at 20% 100%)" }, { clipPath: "circle(150% at 20% 100%)" }], { duration: 600, easing: "ease-out" }).finished.then(() => ghost.remove(), () => {});
    });
  }

  /* ---------- Hero: clothesline and tape ---------- */
  // Each garment hangs from its own origin, so scaling keeps it pegged to the line.
  const hang = (key, x, y, max, anchorY, pegX, cls) => {
    const g = HERO[key], at = `<g transform="translate(${-g.w / 2} ${-anchorY})">`;
    const peg = side => `<g class="peg" data-peg="${side * pegX}"><rect x="-5" y="-15" width="10" height="32" rx="4" fill="#fff" stroke="#4A1D43" stroke-width="2.5"/></g>`;
    return `<g transform="translate(${x} ${y})" data-max="${max}"><g class="sway ${cls}">
      <g class="next">${at}<path d="${g.d}"/></g></g>
      <g class="grow">${at}<image href="img/hero-${key}.webp" width="${g.w}" height="${g.h}"/><clipPath id="cut-${key}"><path d="${g.d}"/></clipPath><g clip-path="url(#cut-${key})" class="shine"></g></g></g>
      ${peg(-1)}${peg(1)}</g></g>`;
  };
  $("#clothesline").innerHTML = `<svg viewBox="0 0 700 520">
    <radialGradient id="gloss" fx=".34" fy=".26"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".2" stop-color="#fff" stop-opacity=".5"/><stop offset=".55" stop-color="#fff" stop-opacity=".14"/><stop offset=".86" stop-color="#fff" stop-opacity=".2"/><stop offset=".97" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <path class="rope" d="M-1200 -60Q350 108 1900 -60"/>
    ${hang("sleepsuit", 190, 24, .6, 26, 108, "")}
    ${hang("bodysuit", 553, 24, .4, 28, 138, "s2")}</svg>`;

  const last = SIZES.length - 1, span = SIZES[last].cm - SIZES[0].cm;
  $("#tape-marks").innerHTML =
    Array.from({ length: span + 1 }, (_, i) => `<i style="left:${i / span * 100}%"></i>`).join("") +
    SIZES.map((s, i) => `<span style="left:${i / last * 100}%">${s.cm}</span>`).join("");

  function setTape(i) {
    const s = SIZES[i], next = SIZES[i + 1] || s;
    $$("#clothesline [data-max]").forEach(g => {
      const k = g.dataset.max / SIZES[last].cm;
      g.style.setProperty("--s", k * s.cm);
      g.style.setProperty("--n", k * next.cm);
      g.querySelectorAll(".peg").forEach(p => { p.style.transform = `translateX(${p.dataset.peg * k * s.cm}px)`; });
    });
    $("#clothesline").classList.toggle("largest", i === last);
    $("#tape-thumb").style.left = `${i / last * 100}%`;
    $("#tape-thumb").textContent = s.cm;
    $("#tape").setAttribute("aria-valuetext", `${s.cm} centimetres, ${s.age}`);
    $("#fit-cm").textContent = `${s.cm} cm`;
    $("#fit-note").textContent = `Usually ${s.age.toLowerCase()}`;
    $("#shop-size").textContent = `Shop ${s.cm} cm`;
  }
  // The square swells when the cursor is over it, pops when pressed, and bursts at every new size.
  const tapeEl = $("#tape"), thumb = $("#tape-thumb");
  const burst = () => {
    if (still.matches) return;
    thumb.animate([{ scale: 1 }, { scale: 1.45, rotate: "-5deg", offset: .35 }, { scale: 1 }], { duration: 420, easing: "ease-out", composite: "accumulate" });
    for (let i = 0; i < 10; i++) {
      const drop = document.createElement("i"), turn = (i + Math.random()) / 10 * Math.PI * 2, far = 55 + Math.random() * 45;
      drop.className = "drop";
      drop.style.left = thumb.style.left;
      drop.style.width = `${8 + Math.random() * 16}px`;
      thumb.before(drop);
      drop.animate([{ transform: "translate(-50%, -50%) scale(.3)", opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(turn) * far}px), calc(-50% + ${Math.sin(turn) * far - 25}px)) scale(1)`, opacity: 0 }], { duration: 650 + Math.random() * 300, easing: "cubic-bezier(.1, .7, .4, 1)", fill: "forwards" }).finished.then(() => drop.remove(), () => drop.remove());
    }
  };
  // The clothes on the line are pushed along by the tape, then swing until they hang still. Each has its own weight.
  const clothes = [...$$("#clothesline .sway")].map((el, i) => ({ el, lean: 0, speed: 0, pull: i ? 46 : 30, drag: i ? 1.7 : 1.3 }));
  const swing = { running: false, then: 0 };
  function moveClothes(now) {
    const dt = Math.max(0, Math.min(.03, (now - swing.then) / 1000));
    swing.then = now;
    let busy = false;
    clothes.forEach(g => {
      g.speed += (-g.lean * g.pull - g.speed * g.drag) * dt;
      g.lean += g.speed * dt;
      if (Math.abs(g.lean) < .05 && Math.abs(g.speed) < .4) g.lean = g.speed = 0; else busy = true;
      g.el.style.rotate = g.lean ? `${g.lean}deg` : "";
    });
    sound.sway("clothes", Math.max(...clothes.map(g => Math.abs(g.speed))) / 110 - .08, -clothes[0].lean / 30);
    swing.running = busy;
    if (busy) requestAnimationFrame(moveClothes);
  }
  function pushClothes(by) { // degrees per second; to the right is positive
    if (still.matches) return;
    clothes.forEach(g => {
      const most = Math.sqrt(Math.max(0, 18 ** 2 - g.lean ** 2) * g.pull); // never swings past 18 degrees
      g.speed = Math.max(-most, Math.min(most, g.speed - by));
    });
    if (!swing.running) { swing.running = true; swing.then = performance.now(); requestAnimationFrame(moveClothes); }
  }
  // Dragging clicks once for every centimetre passed, so the sound keeps the speed of the hand. A jump rolls there by itself.
  let grip = null, size = +tapeEl.value;
  const markAt = e => { const r = tapeEl.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(1, (e.clientX - r.left - 36) / (r.width - 72))) * span); };
  tapeEl.addEventListener("pointerdown", e => { grip = { mark: markAt(e), moved: false }; });
  tapeEl.addEventListener("pointermove", e => {
    if (!grip) return;
    const mark = markAt(e);
    if (mark === grip.mark) return;
    pushClothes((mark - grip.mark) * 13);
    grip.way = Math.sign(mark - grip.mark);
    grip.mark = mark; grip.moved = true;
    sound("click", .8);
  });
  ["pointerup", "pointercancel"].forEach(t => addEventListener(t, () => {
    if (grip?.moved) pushClothes(grip.way * 35); // put down: the clothes carry on
    grip = null;
  }));
  tapeEl.addEventListener("input", e => {
    const now = +e.target.value, steps = Math.abs(now - size);
    if (!grip?.moved) pushClothes(Math.sign(now - size) * (40 + steps * 18));
    size = now;
    setTape(now); burst();
    if (grip?.moved) sound("lock"); else sound.roll(steps * 6, .16 + steps * .07);
  });
  tapeEl.addEventListener("pointermove", e => {
    const r = thumb.getBoundingClientRect();
    thumb.classList.toggle("near", e.pointerType === "mouse" && Math.abs(e.clientX - r.x - r.width / 2) < r.width / 2 + 6);
  });
  tapeEl.addEventListener("pointerleave", () => thumb.classList.remove("near"));
  tapeEl.addEventListener("pointerdown", () => { thumb.classList.add("held"); burst(); });
  ["pointerup", "pointercancel", "blur"].forEach(t => addEventListener(t, () => thumb.classList.remove("held")));
  $("#shop-size").addEventListener("click", () => jump({ fit: `cm:${SIZES[+$("#tape").value].cm}` }));

  /* ---------- Shop ---------- */
  const CLEAR = { cat: "All", fit: "", color: "", q: "" };
  const state = { ...CLEAR, sort: "featured", all: false };
  const FIRST = 13; // one large tile plus twelve fills the grid evenly

  $("#cats").innerHTML = ["All", "Clothing", "Sleep", "Bath", "Feeding", "Play"].map(c => `<button data-cat="${c}">${c}</button>`).join("");
  $("#fit-filter").innerHTML = `<option value="">Any size or age</option>
    <optgroup label="Clothes, by length">${SIZES.map(s => `<option value="cm:${s.cm}">${s.cm} cm</option>`).join("")}</optgroup>
    <optgroup label="Toys, by age">${STAGES.map((s, i) => `<option value="toy:${i}">${s.label}</option>`).join("")}</optgroup>`;
  $("#color-filter").innerHTML = Object.entries(COLORS).map(([k, c]) => `<button type="button" class="swatch" style="--c:${c.hex}" data-filter="${k}" aria-label="Show ${c.name.toLowerCase()} only" title="${c.name}"></button>`).join("");
  $("#size-rows").innerHTML = SIZES.map(s => `<tr><th scope="row">${s.cm} cm</th><td>${s.age}</td><td>${s.weight}</td><td><button class="link" data-size="${s.cm}" aria-label="Shop ${s.cm} cm">Shop<span> ${s.cm} cm</span></button></td></tr>`).join("");
  $("#size-rows").addEventListener("click", e => { const b = e.target.closest("[data-size]"); if (b) jump({ fit: `cm:${b.dataset.size}` }); });

  function show(change) {
    Object.assign(state, change);
    $$("#cats [data-cat]").forEach(b => b.setAttribute("aria-pressed", b.dataset.cat === state.cat));
    $$("#color-filter [data-filter]").forEach(b => b.setAttribute("aria-pressed", b.dataset.filter === state.color));
    $("#fit-filter").value = state.fit;
    $("#sort").value = state.sort;
    if ($("#search").value !== state.q) $("#search").value = state.q;
    rearrange($("#grid"), renderGrid);
  }
  function jump(change) { show({ ...CLEAR, ...change }); $("#shop").scrollIntoView(); }

  function card(p, big) {
    const c = state.color && p.colors?.includes(state.color) ? state.color : colorOf(p);
    return `<article class="card${big ? " big" : ""}" data-id="${p.id}" data-shown="${c || ""}">
      <div class="tile"><img class="main" src="${src(p, c, 1, !big)}" alt="${alt(p, c)}" width="480" height="596" loading="lazy">${offOf(p) ? `<span class="off">${offOf(p)}% off</span>` : ""}</div>
      <button class="icon-btn save" aria-pressed="${onList(p.id)}" aria-label="Add ${p.name} to your favourites">${HEART}</button>
      <div class="card-info"><h3><button data-open>${p.name}</button></h3>${priceTag(p)}
      <span class="card-sizes">${sizeText(p)}</span>${swatches(p, c)}</div></article>`;
  }

  function renderGrid() {
    const q = state.q.trim().toLowerCase(), [kind, value] = state.fit.split(":");
    const list = PRODUCTS.filter(p =>
      (state.cat === "All" || p.cat === state.cat) &&
      (kind !== "cm" || p.sizes?.includes(+value)) &&
      (kind !== "toy" || STAGES[value].toys.includes(p.id)) &&
      (!state.color || p.colors?.includes(state.color)) &&
      (!q || `${p.name} ${p.cat} ${p.about} ${p.made} ${p.cat === "Play" ? "toy toys" : ""}`.toLowerCase().includes(q)));
    if (state.sort === "low") list.sort((a, b) => priceOf(a) - priceOf(b));
    if (state.sort === "high") list.sort((a, b) => priceOf(b) - priceOf(a));
    const whole = list.length === PRODUCTS.length;
    const shown = whole && !state.all ? list.slice(0, FIRST) : list;
    $("#grid").innerHTML = shown.map((p, i) => card(p, whole && i === 0)).join("");
    $("#more").hidden = shown.length === list.length;
    $("#more").textContent = `Show all ${list.length} products`;
    $("#empty").hidden = list.length > 0;
    const within = kind === "cm" ? ` in ${value} cm` : kind === "toy" ? ` for ${STAGES[value].label.toLowerCase()}` : "";
    $("#result-count").textContent = `${list.length} ${list.length === 1 ? "product" : "products"}${within}`;
    $("#clear").hidden = whole;
  }

  $("#cats").addEventListener("click", e => { const b = e.target.closest("[data-cat]"); if (b) show({ cat: b.dataset.cat }); });
  $("#color-filter").addEventListener("click", e => { const b = e.target.closest("[data-filter]"); if (b) show({ color: state.color === b.dataset.filter ? "" : b.dataset.filter }); });
  $("#fit-filter").addEventListener("change", e => show({ fit: e.target.value }));
  $("#sort").addEventListener("change", e => show({ sort: e.target.value }));
  $("#search").addEventListener("input", e => show({ q: e.target.value }));
  $("#more").addEventListener("click", () => { show({ all: true }); $$("#grid [data-open]")[FIRST].focus({ preventScroll: true }); });
  ["#reset", "#clear"].forEach(b => $(b).addEventListener("click", () => show(CLEAR)));
  $$("[data-nav-cat]").forEach(a => a.addEventListener("click", () => show({ ...CLEAR, cat: a.dataset.navCat })));
  $("#open-search").addEventListener("click", () => { $("#shop").scrollIntoView(); $("#search").focus({ preventScroll: true }); });

  // Cards behave the same wherever they appear: grid, toy stages, recently viewed, suggestions.
  document.addEventListener("click", e => {
    const el = e.target.closest(".card");
    if (!el) return;
    const p = byId(el.dataset.id), swatch = e.target.closest("[data-color]");
    if (swatch) {
      const c = swatch.dataset.color, img = el.querySelector(".main");
      if (peek?.el === el) endPeek();
      chosen[p.id] = c;
      el.dataset.shown = c;
      recolour(img, src(p, c, 1, !el.classList.contains("big")));
      img.alt = alt(p, c);
      el.querySelectorAll("[data-color]").forEach(b => b.setAttribute("aria-pressed", b === swatch));
    } else if (e.target.closest(".save")) toggleList(p, el.dataset.shown);
    else if (e.target.closest("[data-open]")) openProduct(p, el.dataset.peek || el.dataset.shown);
  });

  /* ---------- Pictures that change as the cursor moves across them ---------- */
  // The picture is split into strips, one per view: every colour (or photo), then a close-up.
  // With a finger, slide sideways across the picture in the shop instead.
  let peek = null; // { el, box, views, at }
  function peekViews(p, c) {
    const close = (p.zoom || []).map(at => ({ c, n: 1, at }));
    return p.colors ? [c, ...p.colors.filter(k => k !== c)].map(k => ({ c: k, n: 1 })).concat(close.slice(0, 1))
      : Array.from({ length: p.photos }, (_, i) => ({ c, n: i + 1 })).concat(close);
  }
  function startPeek(el) {
    const line = el.dataset.hung && hung[el.dataset.hung], p = line ? line.p : byId(el.dataset.id), c = line ? line.c : el.dataset.shown || null;
    const box = el.querySelector(".tile, .hung-photo"), views = peekViews(p, c), layer = document.createElement("span");
    layer.className = "peeks";
    layer.innerHTML = views.map(v => `<span class="peek"><img src="${src(p, v.c, v.n, !el.classList.contains("big"))}" style="${frame(v)}" alt=""></span>`).join("") + `<span class="peek-bar">${views.map(() => "<i></i>").join("")}</span>`;
    box.querySelector(".peeks")?.remove();
    box.append(layer);
    peek = { el, box, layer, views, at: -1 };
  }
  function movePeek(x) {
    const r = peek.box.getBoundingClientRect(), n = peek.views.length, i = Math.max(0, Math.min(n - 1, Math.floor((x - r.left) / r.width * n)));
    if (i === peek.at) return;
    peek.at = i;
    peek.layer.querySelectorAll(".peek").forEach((v, j) => v.classList.toggle("on", j === i));
    peek.layer.querySelectorAll(".peek-bar i").forEach((b, j) => b.classList.toggle("on", j === i));
    const c = peek.views[i].c;
    if (c) peek.el.dataset.peek = c;
    peek.el.querySelectorAll("[data-color]").forEach(b => b.classList.toggle("peeked", b.dataset.color === c));
  }
  function endPeek() {
    if (!peek) return;
    const { el, layer } = peek;
    peek = null;
    delete el.dataset.peek;
    el.querySelectorAll(".peeked").forEach(b => b.classList.remove("peeked"));
    layer.classList.add("gone");
    setTimeout(() => layer.remove(), 250);
  }
  const peekTarget = e => {
    const el = e.target.closest?.(".card, .hung"), r = el?.querySelector(".tile, .hung-photo")?.getBoundingClientRect();
    return r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom ? el : null;
  };
  document.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    const el = e.buttons ? null : peekTarget(e);
    if (peek && peek.el !== el) endPeek();
    if (!el) return;
    if (!peek) startPeek(el);
    movePeek(e.clientX);
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") endPeek(); });
  let finger = null, slid = false;
  document.addEventListener("pointerdown", e => {
    slid = false;
    if (e.pointerType === "mouse") return;
    const el = peekTarget(e);
    if (peek && peek.el !== el) endPeek();
    finger = el && !el.matches(".hung, .offer-cards .card") ? { el, x: e.clientX } : null; // those two already swipe
  });
  document.addEventListener("pointermove", e => {
    if (!finger || e.pointerType === "mouse" || (!slid && Math.abs(e.clientX - finger.x) < 10)) return;
    slid = true;
    if (!peek) startPeek(finger.el);
    movePeek(e.clientX);
  }, { passive: true });
  ["pointerup", "pointercancel"].forEach(t => document.addEventListener(t, () => { finger = null; }));
  document.addEventListener("click", e => { if (slid && e.detail) { slid = false; e.stopPropagation(); e.preventDefault(); } }, true); // a slide is not a tap

  /* ---------- Toys by age ---------- */
  $("#stage-tabs").innerHTML = STAGES.map((s, i) => `<button data-stage="${i}">${s.label}</button>`).join("");
  let stageAt = 1;
  function setStage(i) {
    stageAt = i;
    const s = STAGES[i];
    $$("#stage-tabs button").forEach((b, j) => b.setAttribute("aria-pressed", j === i));
    $("#stage-copy").innerHTML = `<h3>${s.title}</h3><p>${s.text}</p>${s.note ? `<p class="stage-note">${s.note}</p>` : ""}`;
    rearrange($("#stage-toys"), () => { $("#stage-toys").innerHTML = s.toys.slice(0, 4).map(id => card(byId(id))).join(""); });
  }
  $("#stage-tabs").addEventListener("click", e => { const b = e.target.closest("[data-stage]"); if (b) setStage(+b.dataset.stage); });
  $("#all-toys").addEventListener("click", () => jump({ cat: "Play" }));

  /* ---------- Product window ---------- */
  const pd = $("#product");
  const setHash = h => { try { history.replaceState(null, "", h || location.pathname + location.search); } catch { /* not allowed on some file previews */ } };
  let recent = load("plumkin2-recent", []).filter(byId);

  function openProduct(p, color) {
    let c = validColor(p, color || chosen[p.id]), at = 0;
    const views = viewsOf(p);
    const size = state.fit.startsWith("cm:") ? state.fit.slice(3) : "";
    const sizes = p.sizes ? `<fieldset><legend>Baby’s length in cm</legend><div class="size-opts">${p.sizes.map(s =>
      `<label><input type="radio" name="size" value="${s}" ${String(s) === size ? "checked" : ""}><span>${s}</span></label>`).join("")}</div><p class="size-note" role="status"></p></fieldset>` : "";
    pd.innerHTML = `<form class="pd" novalidate>
      <div class="gallery">
        <div class="stage" tabindex="0" role="group" aria-label="Photos of ${p.name}. Use the arrow keys to change photo.">${views.map((v, i) =>
          `<div class="slide" data-i="${i}"><div class="pan"><img style="${frame(v)}" data-n="${v.n}" alt=""></div></div>`).join("")}</div>
        ${views.length > 1 ? `<button type="button" class="icon-btn turn prev" data-turn="-1" aria-label="Previous photo">${PREV}</button><button type="button" class="icon-btn turn next-btn" data-turn="1" aria-label="Next photo">${NEXT}</button>` : ""}
        <div class="thumbs">${views.length > 1 ? views.map((v, i) => `<button type="button" data-view="${i}" aria-label="${v.at ? "Close-up" : "Photo"} ${i + 1} of ${views.length}"><img style="${frame(v)}" data-n="${v.n}" data-small alt=""></button>`).join("") : ""}</div>
        <p class="zoom-hint">Select the photo to zoom in</p>
      </div>
      <div class="pd-info">
        <div class="pd-top"><h2 id="pd-name">${p.name}</h2><button type="button" class="icon-btn" data-close aria-label="Close">${CLOSE}</button></div>
        <p class="pd-price">${priceTag(p)}${offOf(p) ? ` <span class="until">${offOf(p)}% off until midnight</span>` : ""}${p.age ? ` <span class="age">${p.age}</span>` : ""}</p><p>${p.about}</p>
        ${p.colors ? `<fieldset><legend>Colour: <span class="color-name"></span></legend>${swatches(p, c)}</fieldset>` : ""}${sizes}
        <p class="pd-made">${p.made}</p>
        <div class="pd-buy"><button class="btn">Add to bag</button><button type="button" class="btn btn-line" data-list></button></div>
      </div></form>
      <section class="pairs"><h3>Goes well with</h3><div class="mini-grid">${p.pairs.map(id => card(byId(id))).join("")}</div></section>`;

    const form = pd.querySelector("form"), stage = pd.querySelector(".stage"), note = pd.querySelector(".size-note"), listBtn = pd.querySelector("[data-list]");
    const pickedSize = () => +(form.querySelector("[name=size]:checked")?.value || 0);
    const paint = () => {
      form.querySelectorAll(".gallery img").forEach(img => { img.src = src(p, c, +img.dataset.n, "small" in img.dataset); });
      form.querySelectorAll(".stage img").forEach((img, i) => { img.alt = `${alt(p, c)}${views[i].at ? ", close-up" : views[i].n > 1 ? `, photo ${views[i].n}` : ""}`; });
      form.querySelectorAll("[data-color]").forEach(b => b.setAttribute("aria-pressed", b.dataset.color === c));
      if (p.colors) form.querySelector(".color-name").textContent = COLORS[c].name;
      setHash(`#product=${p.id}${c ? `.${c}` : ""}`);
    };
    const mark = () => form.querySelectorAll("[data-view]").forEach((b, i) => b.setAttribute("aria-current", i === at));
    const go = i => { at = (i + views.length) % views.length; unzoom(); stage.scrollTo({ left: at * stage.clientWidth, behavior: "smooth" }); mark(); };
    const unzoom = () => form.querySelectorAll(".slide.in").forEach(s => s.classList.remove("in"));
    const aim = (slide, e) => {
      const r = slide.getBoundingClientRect();
      slide.style.setProperty("--x", `${(e.clientX - r.left) / r.width * 100}%`);
      slide.style.setProperty("--y", `${(e.clientY - r.top) / r.height * 100}%`);
    };
    const showNote = () => {
      if (!pickedSize()) return;
      note.className = "size-note";
      note.textContent = `Usually ${SIZES.find(s => s.cm === pickedSize()).age.toLowerCase()}`;
    };
    const showList = () => { listBtn.textContent = onList(p.id) ? "Remove from favourites" : "Add to favourites"; };

    stage.addEventListener("scroll", () => { const i = Math.round(stage.scrollLeft / stage.clientWidth); if (i !== at && views[i]) { at = i; mark(); } });
    stage.addEventListener("click", e => { const s = e.target.closest(".slide"); if (s) { aim(s, e); s.classList.toggle("in"); } });
    stage.addEventListener("pointermove", e => { const s = e.target.closest(".slide.in"); if (s && e.pointerType === "mouse") aim(s, e); });
    stage.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); go(at + (e.key === "ArrowRight" ? 1 : -1)); }
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); stage.children[at].classList.toggle("in"); }
    });
    form.addEventListener("change", showNote);
    form.addEventListener("click", e => {
      const color = e.target.closest("[data-color]"), view = e.target.closest("[data-view]"), turn = e.target.closest("[data-turn]");
      if (color) {
        c = chosen[p.id] = color.dataset.color;
        paint();
        $$(`main .card[data-id="${p.id}"] [data-color="${c}"]`).forEach(b => b.click());
      }
      if (view) go(+view.dataset.view);
      if (turn) go(at + +turn.dataset.turn);
      if (e.target === listBtn) toggleList(p, c);
    });
    form.addEventListener("submit", e => {
      e.preventDefault();
      if (p.sizes && !pickedSize()) {
        sound("error");
        note.className = "size-note err";
        note.textContent = "Choose a length to add this to your bag";
        form.querySelector("[name=size]").focus();
        return;
      }
      addLine({ id: p.id, color: c, size: pickedSize() || null });
      pd.close();
      openBag();
    });
    pd.refreshList = showList;
    pd.reprice = () => openProduct(p, c);
    paint(); mark(); showNote(); showList();
    if (!pd.open) pd.showModal();
    pd.scrollTop = 0;
    stage.focus({ preventScroll: true });
    p.colors?.forEach(k => { new Image().src = src(p, k); }); // so colour changes are instant
    recent = [p.id, ...recent.filter(id => id !== p.id)].slice(0, 5);
    store("plumkin2-recent", recent);
  }
  pd.addEventListener("close", () => { setHash(""); renderRecent(); });

  function renderRecent() {
    $("#recent").hidden = !recent.length;
    $("#recent-grid").innerHTML = recent.slice(0, 4).map(id => card(byId(id))).join("");
  }

  /* ---------- Bottom bar on phones ---------- */
  const badge = (name, n) => { const b = $(`[data-count="${name}"]`); b.textContent = n; b.hidden = !n; };
  $$("[data-tab]").forEach(b => b.addEventListener("click", () => $(`#${b.dataset.tab}`).click()));

  /* ---------- Baby list ---------- */
  const listEl = $("#list");
  const cleanItems = items => (Array.isArray(items) ? items : []).filter(i => i && byId(i.id)).map(i => ({ id: i.id, color: validColor(byId(i.id), i.color) }));
  const saved = load("plumkin2-list", {}) || {};
  const list = { name: String(saved.name || ""), due: String(saved.due || ""), items: cleanItems(saved.items) };
  let guest = null; // someone else's list, opened from a link

  function onList(id) { return list.items.some(i => i.id === id); }
  function saveList() {
    store("plumkin2-list", list);
    $("#list-count").textContent = list.items.length;
    badge("list", list.items.length);
    $("#open-list").setAttribute("aria-label", `Favourites, ${list.items.length} ${list.items.length === 1 ? "item" : "items"}`);
    $$(".card").forEach(el => el.querySelector(".save").setAttribute("aria-pressed", onList(el.dataset.id)));
    if (pd.open) pd.refreshList();
  }
  function toggleList(p, color) {
    if (onList(p.id)) list.items = list.items.filter(i => i.id !== p.id);
    else list.items.push({ id: p.id, color: validColor(p, color) });
    saveList();
    sound(onList(p.id) ? "love" : "remove");
    toast(onList(p.id) ? `Added ${p.name} to your favourites` : `Removed ${p.name} from your favourites`);
  }
  const niceDate = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(new Date(d)) ? new Date(`${d}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
  const listLink = () => {
    const q = new URLSearchParams({ list: list.items.map(i => i.id + (i.color ? `.${i.color}` : "")).join("~") });
    if (list.name.trim()) q.set("for", list.name.trim());
    if (list.due) q.set("due", list.due);
    return `${location.href.split("#")[0]}#${q}`;
  };
  function renderList() {
    const l = guest || list;
    const rows = l.items.map(i => {
      const p = byId(i.id);
      return `<li><button class="bag-thumb" data-see="${p.id}" data-c="${i.color || ""}" aria-label="See ${p.name}"><img src="${src(p, i.color, 1, true)}" alt=""></button>
        <div><h3>${p.name}</h3><p>${i.color ? `${COLORS[i.color].name}, ` : ""}${i.color ? sizeText(p).replace("From", "from").replace("One", "one") : sizeText(p)}</p>
        <div class="row-actions"><button class="link" data-see="${p.id}" data-c="${i.color || ""}">${guest ? "Buy this gift" : "See details"}</button>${guest ? "" : `<button class="link" data-drop="${p.id}" aria-label="Remove ${p.name}">Remove</button>`}</div></div>${priceTag(p)}</li>`;
    }).join("");
    const title = guest ? (guest.name ? `${esc(guest.name)}’s baby list` : "A baby list for you") : "Your favourites";
    const intro = guest ? `<p>${niceDate(guest.due) ? `Baby is due on ${niceDate(guest.due)}. ` : ""}Pick a gift and we’ll wrap it if you like.</p>`
      : "";
    const sharing = guest || !rows ? "" : `<details class="list-share" ${shareOpen ? "open" : ""}><summary>Share as a baby list</summary><p>Send one link to family and friends so they can pick a gift.</p>
         <div class="list-form"><div class="field"><label for="list-name">Your name</label><input id="list-name" maxlength="40" autocomplete="given-name" value="${esc(list.name)}"></div>
         <div class="field"><label for="list-due">Due date</label><input id="list-due" type="date" value="${esc(list.due)}"></div></div>
         <button class="btn btn-line" data-share>Copy link to share</button><div class="share-out" hidden><label for="share-url">Copy this link</label><input id="share-url" readonly></div></details>`;
    const total = l.items.reduce((n, i) => n + priceOf(byId(i.id)), 0), n = l.items.length;
    listEl.innerHTML = `<div class="bag-head"><h2 id="list-title">${title}</h2><button class="icon-btn" data-close aria-label="Close list">${CLOSE}</button></div>
      <div class="list-body">${intro}${rows ? `<ul class="bag-items">${rows}</ul>` : `<div class="bag-msg"><img src="img/bear-rosy-s.webp" alt=""><h3>No favourites yet</h3><p>Tap the heart on anything in the shop and it will be kept here.</p><button class="btn" data-browse>See the shop</button></div>`}${sharing}</div>
      ${guest || !rows ? "" : `<div class="bag-foot"><div class="total"><span>Total for ${n} ${n === 1 ? "item" : "items"}</span><span>${money(total)}</span></div><button class="btn" data-buy-list>Check out</button></div>`}`;
  }
  let shareOpen = false;
  function openList(share = false) { shareOpen = share; renderList(); listEl.showModal(); }
  $("#open-list").addEventListener("click", () => { guest = null; openList(); });
  $("#start-list").addEventListener("click", () => { guest = null; openList(true); });
  listEl.addEventListener("toggle", e => { if (e.target.matches(".list-share")) shareOpen = e.target.open; }, true);
  listEl.addEventListener("input", e => {
    if (e.target.id === "list-name") list.name = e.target.value;
    if (e.target.id === "list-due") list.due = e.target.value;
    saveList();
  });
  listEl.addEventListener("click", async e => {
    const see = e.target.closest("[data-see]"), drop = e.target.closest("[data-drop]"), share = e.target.closest("[data-share]");
    if (see) { listEl.close(); openProduct(byId(see.dataset.see), see.dataset.c); }
    if (drop) { sound("remove"); list.items = list.items.filter(i => i.id !== drop.dataset.drop); saveList(); renderList(); listEl.querySelector("[data-close]").focus(); }
    if (e.target.closest("[data-browse]")) browse(listEl);
    if (e.target.closest("[data-buy-list]")) {
      // Anything already in the bag stays as it is, so checking out twice doesn't double the order.
      list.items.filter(i => !bag.some(l => l.id === i.id)).forEach(i => bag.push({ id: i.id, color: i.color || null, size: null, qty: 1 }));
      saveBag(); listEl.close(); openBag(); sound("add");
    }
    if (share) {
      const url = listLink();
      try { await navigator.clipboard.writeText(url); share.textContent = "Link copied"; }
      catch { const box = listEl.querySelector(".share-out"); box.hidden = false; $("#share-url").value = url; $("#share-url").select(); }
    }
  });
  listEl.addEventListener("close", () => { if (guest && !pd.open) setHash(""); });

  /* ---------- Bag ---------- */
  function browse(dialog) {
    dialog.close();
    $("#shop").scrollIntoView({ behavior: still.matches ? "auto" : "smooth" });
  }
  const noSize = l => l.id !== BOX.id && byId(l.id).sizes && !byId(l.id).sizes.includes(+l.size);
  const bagEl = $("#bag");
  const okLine = l => l && l.qty > 0 && (l.id === BOX.id || (byId(l.id) && (!byId(l.id).colors || byId(l.id).colors.includes(l.color))));
  let bag = load("plumkin2-bag", []).filter(okLine);
  const gift = { on: false, note: "", ...load("plumkin2-gift", {}) };
  const who = { name: "", address: "", ...load("plumkin2-who", {}) }; // kept on this device for next time
  const missing = () => bag.some(noSize) ? "size" : ["name", "address"].find(k => !who[k].trim());
  const MISSING = { size: "Choose a size for the items marked above", name: "Enter your name", address: "Enter your delivery address" };
  let finished = false, asked = false; // asked: check out was pressed with something missing

  function addLine(line) {
    const hit = bag.find(l => l.id === line.id && l.color === line.color && l.size === line.size);
    if (hit) hit.qty++; else bag.push({ ...line, qty: 1 });
    sound("add");
    saveBag();
    inflate($(`#bag-body .bag-items li:nth-child(${bag.indexOf(hit) + 1 || bag.length}) .bag-thumb`));
    inflate($("#bag-count"));
  }
  function saveBag() { store("plumkin2-bag", bag); renderBag(); }
  function lineInfo(l) {
    if (l.id === BOX.id) return { name: BOX.name, price: BOX.price, saved: 0, tag: `<span class="price">${money(BOX.price * l.qty)}</span>`, meta: "Newborn, 50 cm", img: src(byId("bear"), "rosy", 1, true) };
    const p = byId(l.id);
    return { name: p.name, price: priceOf(p), saved: (p.price - priceOf(p)) * l.qty, tag: priceTag(p, l.qty), meta: [l.color && COLORS[l.color].name, l.size && `${l.size} cm`].filter(Boolean).join(", "), img: src(p, l.color, 1, true) };
  }
  function bagSums() {
    const sub = bag.reduce((n, l) => n + l.qty * lineInfo(l).price, 0), left = FREE_DELIVERY - sub, ship = left > 0 ? DELIVERY : 0, wrap = gift.on ? GIFT_WRAP : 0;
    return { sub, left, ship, wrap, total: sub + ship + wrap };
  }
  // The order as a WhatsApp message, priced at the moment it is asked for.
  function orderLink() {
    const { sub, ship, wrap, total } = bagSums(), note = gift.note.trim();
    const items = bag.map((l, i) => {
      const x = lineInfo(l);
      return `${i + 1}. *${x.name}*${x.meta ? ` (${x.meta})` : ""}\n${l.qty} x ${money(x.price)} = ${money(l.qty * x.price)}`;
    });
    const text = [`Hello Plumkin, I’d like to order:`, ...items,
      [`Subtotal: ${money(sub)}`, wrap && `Gift wrap: ${money(wrap)}`, `Delivery: ${ship ? money(ship) : "Free"}`, `*Total: ${money(total)}*`].filter(Boolean).join("\n"),
      wrap && note && `Message for the card: ${note}`, `Name: ${who.name.trim()}\nDelivery address:\n${who.address.trim()}`].filter(Boolean).join("\n\n");
    return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
  }
  function renderBag() {
    const count = bag.reduce((n, l) => n + l.qty, 0), body = $("#bag-body");
    $("#bag-count").textContent = count;
    badge("bag", count);
    $("#open-bag").setAttribute("aria-label", `Bag, ${count} ${count === 1 ? "item" : "items"}`);
    if (finished) {
      body.innerHTML = `<div class="bag-msg"><img src="img/bear-rosy-s.webp" alt=""><h3>Press send in WhatsApp</h3><p>Your order and address are typed out in the chat. Check them, then send. You haven’t paid anything yet.</p><a class="btn" href="${esc(orderLink())}" target="_blank" rel="noopener">Open WhatsApp again</a><button class="btn btn-line" data-sent>I’ve sent it, empty my bag</button><button class="link" data-back>Back to my bag</button></div>`;
      return;
    }
    if (!bag.length) {
      body.innerHTML = `<div class="bag-msg"><img src="img/socks-rosy-s.webp" alt=""><h3>Your bag is empty</h3><p>Not sure where to start? Most new parents begin with a sleepsuit.</p><button class="btn" data-start>See the sleepsuit</button></div>`;
      return;
    }
    const { sub, left, ship, wrap, total } = bagSums();
    const saving = bag.reduce((n, l) => n + lineInfo(l).saved, 0);
    const pick = (i, key, label, options) => `<select data-line="${i}" data-key="${key}" aria-label="${label}" ${key === "size" && noSize(bag[i]) ? `class="need" ${asked ? 'aria-invalid="true"' : ""}` : ""}>${options}</select>`;
    const row = (l, i) => {
      const x = lineInfo(l), p = l.id !== BOX.id && byId(l.id);
      const colors = p && p.colors?.length > 1 && pick(i, "color", `Colour of ${x.name}`, p.colors.map(c => `<option value="${c}" ${c === l.color ? "selected" : ""}>${COLORS[c].name}</option>`).join(""));
      const sizes = p && p.sizes && pick(i, "size", `Size of ${x.name}`, `${noSize(l) ? '<option value="">Choose size</option>' : ""}${p.sizes.map(s => `<option value="${s}" ${s === +l.size ? "selected" : ""}>${s} cm</option>`).join("")}`);
      return `<li><div class="bag-thumb"><img src="${x.img}" alt=""></div><div><h3>${x.name}</h3>${colors || sizes ? `<div class="line-edit">${colors || ""}${sizes || ""}</div>` : `<p>${x.meta}</p>`}
        <div class="qty"><button data-i="${i}" data-d="-1" aria-label="${l.qty > 1 ? "One fewer" : "Remove"}: ${x.name}">−</button><span>${l.qty}</span><button data-i="${i}" data-d="1" aria-label="One more: ${x.name}">+</button><button class="link" data-out="${i}" aria-label="Remove ${x.name}">Remove</button></div></div>
        ${x.tag}</li>`;
    };
    const scrolled = body.querySelector(".bag-scroll")?.scrollTop || 0;
    body.innerHTML = `<div class="bag-ship"><p>${left > 0 ? `Add ${money(left)} more for free delivery` : "Your delivery is free"}</p><div class="meter"><i style="width:${Math.min(100, sub / FREE_DELIVERY * 100)}%"></i></div></div>
      <div class="bag-scroll"><ul class="bag-items">${bag.map(row).join("")}</ul>
      <button class="btn btn-line add-more" data-more>Add more products</button>
      <div class="gift"><label class="check"><input type="checkbox" id="gift-on" ${gift.on ? "checked" : ""}><span>Gift wrap this order, ${money(GIFT_WRAP)}</span></label>
      ${gift.on ? `<label for="gift-note">Message for the card</label><textarea id="gift-note" rows="2" maxlength="200">${esc(gift.note)}</textarea>` : ""}</div>
      <div class="who"><h3>Delivery details</h3>
      <label for="who-name">Name</label><input id="who-name" data-who="name" maxlength="60" autocomplete="name" required value="${esc(who.name)}" ${asked && !who.name.trim() ? 'aria-invalid="true"' : ""}>
      <label for="who-address">Address, with PIN code</label><textarea id="who-address" data-who="address" rows="3" maxlength="300" autocomplete="street-address" required ${asked && !who.address.trim() ? 'aria-invalid="true"' : ""}>${esc(who.address)}</textarea></div></div>
      <div class="bag-foot"><div><span>Subtotal</span><span>${money(sub)}</span></div>${wrap ? `<div><span>Gift wrap</span><span>${money(wrap)}</span></div>` : ""}<div><span>Delivery</span><span>${ship ? money(ship) : "Free"}</span></div>
      <div class="total"><span>Total</span><span>${money(total)}</span></div>${saving ? `<p class="saving">You’re saving ${money(saving)} with today’s offers</p>` : ""}<p class="size-note err" id="bag-err" role="alert">${asked && missing() ? MISSING[missing()] : ""}</p><a class="btn" data-checkout href="${esc(orderLink())}" target="_blank" rel="noopener">Check out on WhatsApp</a></div>`;
    body.querySelector(".bag-scroll").scrollTop = scrolled;
  }
  function openBag() { finished = asked = false; renderBag(); bagEl.showModal(); }
  $("#open-bag").addEventListener("click", openBag);
  $("#bag-body").addEventListener("change", e => { if (e.target.id === "gift-on") { gift.on = e.target.checked; store("plumkin2-gift", gift); renderBag(); $(gift.on ? "#gift-note" : "#gift-on").focus(); } });
  $("#bag-body").addEventListener("change", e => {
    const { line, key } = e.target.dataset;
    if (!key) return;
    const l = bag[line];
    l[key] = key === "size" ? +e.target.value || null : e.target.value;
    const twin = bag.find(o => o !== l && o.id === l.id && o.color === l.color && o.size === l.size);
    if (twin) { twin.qty += l.qty; bag.splice(line, 1); }
    saveBag();
    $(`#bag-body [data-line="${twin ? bag.indexOf(twin) : line}"][data-key="${key}"]`).focus();
  });
  $("#bag-body").addEventListener("input", e => {
    const key = e.target.dataset.who;
    if (!key) return;
    who[key] = e.target.value;
    store("plumkin2-who", who);
    if (!asked) return;
    e.target.toggleAttribute("aria-invalid", !who[key].trim());
    $("#bag-err").textContent = missing() ? MISSING[missing()] : "";
  });
  $("#bag-body").addEventListener("input", e => { if (e.target.id === "gift-note") { gift.note = e.target.value; store("plumkin2-gift", gift); } });
  $("#bag-body").addEventListener("click", e => {
    const step = e.target.closest("[data-d]");
    if (step) {
      const { i, d } = step.dataset;
      bag[i].qty += +d;
      sound(d > 0 ? "more" : bag[i].qty ? "less" : "remove");
      if (bag[i].qty < 1) bag.splice(i, 1);
      saveBag();
      ($(`#bag-body [data-i="${i}"][data-d="${d}"]`) || bagEl.querySelector("[data-close]")).focus();
    } else if (e.target.closest("[data-out]")) {
      sound("remove");
      bag.splice(e.target.dataset.out, 1); saveBag(); bagEl.querySelector("[data-close]").focus();
    } else if (e.target.closest("[data-more]")) {
      browse(bagEl);
    } else if (e.target.closest("[data-checkout]") && missing()) {
      e.preventDefault();
      sound("error");
      asked = true; renderBag(); $({ size: "#bag-body .need", name: "#who-name", address: "#who-address" }[missing()]).focus();
    } else if (e.target.closest("[data-checkout]")) {
      sound("done");
      e.target.closest("a").href = orderLink(); // includes a card message typed just now
      setTimeout(() => { finished = true; renderBag(); $("#bag-body .btn").focus(); }); // once the link has opened
    } else if (e.target.closest("[data-sent]")) {
      finished = false; bag = []; Object.assign(gift, { on: false, note: "" }); store("plumkin2-gift", gift); saveBag();
      $("#bag-body .btn").focus();
    } else if (e.target.closest("[data-back]")) {
      finished = false; renderBag(); $("#bag-body [data-checkout]").focus();
    } else if (e.target.closest("[data-start]")) {
      bagEl.close(); openProduct(byId("sleepsuit"));
    }
  });
  const dealEl = $("#deal");
  [pd, bagEl, listEl, dealEl].forEach(d => d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-close]")) d.close(); }));

  /* ---------- Gift box ---------- */
  const boxItems = BOX.items.map(([id, c]) => [byId(id), c]);
  $("#box-art").innerHTML = boxItems.map(([p, c]) => `<img src="${src(p, c)}" alt="${alt(p, c)}" loading="lazy">`).join("");
  $("#box-list").innerHTML = boxItems.map(([p]) => `<li><span>${p.name}${p.sizes ? ", 50 cm" : ""}</span><span>${money(p.price)}</span></li>`).join("");
  $("#box-price").textContent = money(BOX.price);
  $("#box-was").innerHTML = `<span class="vh">Bought separately </span>${money(boxItems.reduce((n, [p]) => n + p.price, 0))}`;
  $("#add-box").addEventListener("click", () => { addLine({ id: BOX.id, color: null, size: 50 }); openBag(); });

  /* ---------- Daily offers: pop-up, countdown and bubble button ---------- */
  let pick = 0;
  function showDeal(i) {
    pick = i;
    const { p, off } = deals[i], c = colorOf(p);
    $("#deal-show").innerHTML = `<div class="orb"><img src="${src(p, c)}" alt="${alt(p, c)}"></div><span class="off">${off}% off</span>`;
    $("#deal-info").innerHTML = `<h3>${p.name}</h3><p class="deal-price">${priceTag(p)}</p><p>${p.about}</p>
      <div class="deal-buy"><button class="btn" data-take>${p.sizes ? "Choose a size" : "Add to bag"}</button>${p.sizes ? "" : `<button class="btn btn-line" data-look>See details</button>`}</div>`;
    $$("#deal-pick button").forEach((b, j) => b.setAttribute("aria-pressed", j === i));
  }
  const orb = p => `<img src="${src(p, colorOf(p), 1, true)}" alt="">`;
  let promo = 0, promoAge = 0;
  function showPromo(i) { // the floating button takes turns through the offers
    promo = i; promoAge = 0;
    $$("#launcher-orb img").forEach((img, j) => img.classList.toggle("on", j === i));
    $("#launcher-off").textContent = `${deals[i].off}% off`;
    if (still.matches) return;
    $(".ring").animate([{ transform: "scale(.9)", opacity: .9 }, { transform: "scale(1.7)", opacity: 0 }], { duration: 1100, easing: "ease-out" });
  }
  function renderDeals() {
    $$("[data-sale]").forEach(el => { el.hidden = !deals.length; });
    if (!deals.length) return;
    $("#offer-cards").innerHTML = deals.map(d => `<div class="slot">${card(d.p)}</div>`).join("");
    drawOffers();
    $("#offers-up").textContent = `Up to ${Math.max(...deals.map(d => d.off))}% off until midnight`;
    $("#launcher-orb").innerHTML = deals.map(d => orb(d.p)).join("");
    showPromo(0);
    $("#deal-pick").innerHTML = deals.map((d, i) => `<button class="orb" data-pick="${i}" aria-label="${d.p.name}, ${d.off}% off">${orb(d.p)}</button>`).join("");
    showDeal(0);
  }
  function openDeal() { store("plumkin2-offers-seen", day); dealEl.showModal(); }
  $("#open-deal").addEventListener("click", () => { showDeal(promo); openDeal(); });
  dealEl.addEventListener("click", e => {
    const b = e.target.closest("[data-pick]"), { p } = deals[pick];
    if (b) showDeal(+b.dataset.pick);
    else if (e.target.closest("[data-take]") && !p.sizes) { dealEl.close(); addLine({ id: p.id, color: colorOf(p), size: null }); openBag(); }
    else if (e.target.closest("[data-take], [data-look]")) { dealEl.close(); openProduct(p); }
  });

  let calm = 0, popped = false; // calm: seconds with nothing open and nobody typing
  function tick() {
    const now = new Date();
    if (today(now) !== day) { // midnight: yesterday's prices end, today's begin
      day = today(now); deals = pickDeals();
      renderDeals(); renderLine(); renderGrid(); setStage(stageAt); renderRecent(); renderBag();
      if (listEl.open) renderList();
      if (pd.open) pd.reprice();
    }
    const s = Math.max(0, Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 1000));
    const text = `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, "0")}m ${String(s % 60).padStart(2, "0")}s`;
    $$("[data-clock]").forEach(el => { el.textContent = text.split(" ")[el.dataset.clock].slice(0, -1).padStart(2, "0"); });
    if (deals.length && !still.matches && !$("dialog[open]") && !$(".launcher:is(.away, :hover, :focus-visible)") && ++promoAge > 2) showPromo((promo + 1) % deals.length);
    $$("[data-countdown]").forEach(el => { el.textContent = text; });
    const busy = document.hidden || $("dialog[open]") || document.activeElement?.matches("input, select, textarea");
    calm = busy ? 0 : calm + 1;
    if (!popped && calm > SALE.popupAfterSeconds) {
      popped = true;
      if (load("plumkin2-offers-seen", 0) !== day) openDeal();
    }
  }

  /* ---------- Today's offers: swipe along, zoom in on one, then the next ---------- */
  const HOLD = 2.8; // seconds each offer stays in the middle
  const offersEl = $("#offer-cards");
  // at is the position now and goal the offer to settle on; both keep counting up, so it repeats for ever.
  const reel = { at: 0, goal: 0, speed: 0, held: 0, seen: false, drag: null, dragged: false, then: 0, was: 0, byHand: false };
  const turnOffer = by => { reel.goal += by; reel.held = 0; reel.byHand = true; };
  const away = (i, at) => { const n = deals.length, d = (((i - at) % n) + n) % n; return d >= n / 2 ? d - n : d; };
  function drawOffers() {
    const w = offersEl.firstElementChild.offsetWidth, middle = Math.round(reel.at);
    [...offersEl.children].forEach((el, i) => {
      const d = away(i, reel.at), far = Math.abs(d);
      el.style.transform = `translateX(${d * w * 1.06}px) perspective(1100px) rotateY(${Math.max(-1, Math.min(1, d)) * -14}deg) scale(${1.1 - .28 * Math.min(1, far)})`;
      el.style.opacity = Math.max(0, Math.min(1, (deals.length / 2 - far) * 2.2)); // fades while it slips round the back
      el.style.zIndex = 10 - Math.round(far * 2);
      el.classList.toggle("on", away(i, middle) === 0 && far < .25);
    });
  }
  function hearOffers(dt) { // only when someone moved them, never for the turns they take alone
    const fast = reel.drag?.moved ? Math.abs(reel.at - reel.was) / Math.max(.001, dt) : Math.abs(reel.speed);
    if (reel.byHand) sound.sway("offers", fast / 5 - .03, reel.at > reel.was ? -.3 : .3);
    if (reel.byHand && Math.round(reel.at) !== Math.round(reel.was)) sound.peg(fast / 6);
    reel.was = reel.at;
  }
  function moveOffers(now) {
    if (!reel.seen) return;
    const dt = Math.min(.04, (now - reel.then) / 1000);
    reel.then = now;
    if (!reel.drag?.moved) {
      const wait = still.matches || reel.drag || $("dialog[open]") || offersEl.querySelector(".slot.on:hover, :focus-visible");
      if (!wait && (reel.held += dt) > HOLD) { turnOffer(1); reel.byHand = false; }
      if (still.matches) { reel.at = reel.goal; reel.speed = 0; }
      else {
        reel.speed += ((reel.goal - reel.at) * 70 - reel.speed * 13) * dt;
        reel.at += reel.speed * dt;
      }
    }
    hearOffers(dt);
    drawOffers();
    requestAnimationFrame(moveOffers);
  }
  new IntersectionObserver(([s]) => {
    const wake = s.isIntersecting && !reel.seen;
    reel.seen = s.isIntersecting;
    if (wake) requestAnimationFrame(now => { reel.then = now; moveOffers(now); });
  }, { threshold: .15 }).observe(offersEl);
  new ResizeObserver(() => { if (deals.length) drawOffers(); }).observe(offersEl);
  offersEl.addEventListener("dragstart", e => e.preventDefault());
  offersEl.addEventListener("pointerdown", e => { if (e.button === 0) { reel.dragged = false; reel.drag = { id: e.pointerId, x: e.clientX, at: reel.at, last: e.clientX, t: e.timeStamp, v: 0, moved: false }; } });
  offersEl.addEventListener("pointermove", e => {
    const d = reel.drag;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientX - d.x) > 6) { d.moved = reel.dragged = reel.byHand = true; offersEl.setPointerCapture(d.id); offersEl.classList.add("dragging"); }
    if (!d.moved) return;
    reel.at = d.at - (e.clientX - d.x) / (offersEl.firstElementChild.offsetWidth * 1.06);
    d.v = d.v * .5 + (d.last - e.clientX) / Math.max(1, e.timeStamp - d.t) * .5; // px per ms
    d.last = e.clientX; d.t = e.timeStamp;
  });
  ["pointerup", "pointercancel"].forEach(t => addEventListener(t, e => {
    const d = reel.drag;
    if (!d || d.id !== e.pointerId) return;
    if (d.moved) { // a flick goes on to the next one, a slow drag settles on the nearest
      const flick = Math.abs(d.v) > .35 && e.timeStamp - d.t < 90;
      reel.goal = flick ? (d.v > 0 ? Math.ceil(reel.at) : Math.floor(reel.at)) : Math.round(reel.at);
      reel.held = 0; reel.speed = 0;
    }
    reel.drag = null;
    offersEl.classList.remove("dragging");
  }));
  const bring = slot => turnOffer(Math.round(away([...offersEl.children].indexOf(slot), reel.goal)));
  offersEl.addEventListener("click", e => { // tapping an offer at the side brings it to the middle; tapping the middle one opens it
    const slot = e.target.closest(".slot");
    if (!e.detail) return; // keyboard
    if (reel.dragged || (slot && away([...offersEl.children].indexOf(slot), reel.goal))) e.stopPropagation();
    if (!reel.dragged && slot) bring(slot);
  });
  offersEl.addEventListener("focusin", e => { if (e.target.matches(":focus-visible")) bring(e.target.closest(".slot")); });
  $$("[data-turn-offer]").forEach(b => b.addEventListener("click", () => turnOffer(+b.dataset.turnOffer)));
  arrowKeys("#offers", turnOffer);

  /* ---------- The moving clothesline ---------- */
  const lineEl = $("#washing-line");
  const hung = PRODUCTS.filter((p, i) => i % 2 === 0).map((p, i) => ({ p, c: p.colors ? p.colors[i % p.colors.length] : null }));
  // pos and speed are in px and px per second; lean is how far everything swings, in degrees.
  const line = { pos: 0, speed: 0, lean: 0, leanSpeed: 0, paused: false, seen: false, drag: null, then: 0, w: 0, gap: 0 };
  function renderLine() {
    lineEl.innerHTML = `<svg aria-hidden="true"><path class="rope"/></svg>` + hung.map(({ p, c }, i) =>
      `<button class="hung" data-hung="${i}"><span class="clip"></span><span class="hung-photo"><img src="${src(p, c, 1, true)}" alt="" draggable="false">${offOf(p) ? `<span class="off">${offOf(p)}% off</span>` : ""}</span><span class="hung-name">${p.name}</span>${priceTag(p)}</button>`).join("");
    line.items = [...lineEl.querySelectorAll(".hung")];
    measureLine();
  }
  const ropeY = x => 14 + 50 * (1 - (2 * x / line.w - 1) ** 2);
  function measureLine() {
    line.w = lineEl.clientWidth;
    line.gap = Math.max(line.items[0].offsetWidth * 1.22, (line.w + 300) / hung.length);
    lineEl.querySelector("path").setAttribute("d", `M0 14Q${line.w / 2} 114 ${line.w} 14`);
    drawLine(0);
  }
  function drawLine(now) {
    const all = line.gap * hung.length, half = line.gap / 2;
    line.items.forEach((el, i) => {
      const x = (((i * line.gap - line.pos) % all) + all) % all - half; // wraps round, so the line never ends
      const breeze = line.paused || still.matches ? 0 : Math.sin(now / 900 + i * 1.7) * 1.6;
      el.style.transform = `translate(${x}px, ${ropeY(x)}px) translateX(-50%) rotate(${line.lean + breeze}deg)`;
    });
  }
  function moveLine(now) {
    if (!line.seen) return;
    const dt = Math.min(.04, (now - line.then) / 1000);
    line.then = now;
    if (!$("dialog[open]")) {
      const rest = line.paused || still.matches || lineEl.querySelector(".hung:hover, .hung:focus-visible");
      if (!line.drag) {
        line.speed += ((rest ? 0 : 45) - line.speed) * Math.min(1, dt * 2.4);
        line.pos += line.speed * dt;
      } else line.speed *= .9; // a held, unmoving line loses its speed
      const want = still.matches ? 0 : Math.max(-20, Math.min(20, -line.speed * .016));
      line.leanSpeed += ((want - line.lean) * 55 - line.leanSpeed * 4) * dt;
      line.lean += line.leanSpeed * dt;
      drawLine(now);
      // The rush follows the line while it runs, then each swing back and forth until everything hangs still.
      const run = Math.abs(line.speed) / 1300, swing = Math.abs(line.leanSpeed) / 110, past = Math.floor(line.pos / line.gap);
      sound.sway("line", Math.max(run - .08, swing - .08), line.lean / 25);
      if (past !== line.past && run > .12) sound.peg(run);
      line.past = past;
    }
    requestAnimationFrame(moveLine);
  }
  new IntersectionObserver(([s]) => {
    const wake = s.isIntersecting && !line.seen;
    line.seen = s.isIntersecting;
    if (wake) requestAnimationFrame(now => { line.then = now; moveLine(now); });
  }).observe(lineEl);
  new ResizeObserver(() => { if (lineEl.clientWidth !== line.w) measureLine(); }).observe(lineEl);
  lineEl.addEventListener("pointerdown", e => { if (e.button === 0) line.drag = { x: e.clientX, from: e.clientX, t: e.timeStamp, id: e.pointerId, moved: false }; });
  lineEl.addEventListener("pointermove", e => {
    const d = line.drag;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientX - d.from) > 6) { d.moved = true; lineEl.setPointerCapture(d.id); lineEl.classList.add("dragging"); }
    if (!d.moved) return;
    const step = d.x - e.clientX, dt = Math.max(1, e.timeStamp - d.t) / 1000;
    line.pos += step;
    line.speed = line.speed * .6 + Math.max(-2600, Math.min(2600, step / dt)) * .4;
    d.x = e.clientX; d.t = e.timeStamp;
  });
  let dragged = false;
  const letGo = () => { dragged = !!line.drag?.moved; line.drag = null; lineEl.classList.remove("dragging"); };
  ["pointerup", "pointercancel"].forEach(t => addEventListener(t, letGo));
  lineEl.addEventListener("click", e => {
    const b = e.target.closest("[data-hung]");
    if (b && !(dragged && e.detail)) { const { p, c } = hung[b.dataset.hung]; openProduct(p, b.dataset.peek || c); }
  });
  lineEl.addEventListener("focusin", e => { // bring a product reached with the keyboard to the middle
    if (!e.target.matches(".hung:focus-visible")) return;
    line.pos = +e.target.dataset.hung * line.gap - line.w / 2 - line.gap / 2;
    line.speed = 0;
    drawLine(0);
  });
  const spin = by => { line.speed = by * 1300; };
  $$("[data-spin]").forEach(b => b.addEventListener("click", () => spin(+b.dataset.spin)));
  arrowKeys("#on-the-line", spin);
  $("#line-pause").addEventListener("click", e => { line.paused = setPaused(e.currentTarget, !line.paused); });
  $("#line-pause").hidden = still.matches;

  /* ---------- Glass: bubbles and moving light ---------- */
  // They rise past the clothesline. Where one crosses a garment, a shine is drawn on the cloth itself.
  const airEl = $("#bubbles"), heroEl = $(".hero");
  const air = { seen: false, then: 0, w: 0, list: [74, 120, 54, 92, 132, 38, 64, 104, 30, 84, 46, 110, 58, 34].slice(0, innerWidth <= 800 ? 8 : 14).map((size, i) => ({ size, i })) };
  airEl.innerHTML = air.list.map(() => `<i class="bubble"></i>`).join("");
  const cloth = [...$$("#clothesline .shine")];
  cloth.forEach(g => { g.innerHTML = air.list.map(() => `<circle fill="url(#gloss)"/>`).join(""); });
  function launch(b, first) {
    const [from, width] = b.i % 3 === 2 ? [0, air.w] : [air.left, air.span]; // two in three rise past the clothes
    b.x = from + Math.random() * width;
    b.y = first ? air.floor * (b.i + Math.random()) / air.list.length : air.floor + Math.random() * 60;
    b.rise = 30 + Math.random() * 34;
    b.phase = Math.random() * 7;
  }
  function measureAir() {
    const h = heroEl.getBoundingClientRect(), l = $("#clothesline").getBoundingClientRect(), narrow = innerWidth <= 800;
    const fresh = air.w !== h.width;
    Object.assign(air, { w: h.width, left: l.left - h.left, span: l.width, floor: (narrow ? l.bottom + 40 : $(".tape").getBoundingClientRect().top) - h.top });
    if (!fresh) return;
    air.list.forEach((b, i) => {
      b.d = b.size * Math.max(.5, Math.min(1, innerWidth / 1150));
      airEl.children[i].style.width = `${b.d}px`;
      launch(b, true);
    });
    drawAir(0);
  }
  function drawAir(now) {
    const h = heroEl.getBoundingClientRect(), maps = cloth.map(g => g.getScreenCTM().inverse());
    air.list.forEach((b, i) => {
      const x = b.x + Math.sin(now / 1500 + b.phase) * 22, wob = Math.sin(now / 420 + b.phase) * .035;
      const grow = Math.max(0, Math.min(1, (air.floor - b.y) / 80)), popped = airEl.children[i].classList.contains("popped");
      airEl.children[i].style.transform = `translate(${x - b.d / 2}px, ${b.y - b.d / 2}px) scale(${grow * (1 + wob)}, ${grow * (1 - wob)})`;
      cloth.forEach((g, k) => {
        const m = maps[k], at = new DOMPoint(h.left + x, h.top + b.y).matrixTransform(m), c = g.children[i];
        c.setAttribute("cx", at.x); c.setAttribute("cy", at.y);
        c.setAttribute("r", popped ? 0 : b.d / 2 * grow * Math.hypot(m.a, m.b));
      });
    });
  }
  function moveAir(now) {
    if (!air.seen) return;
    const dt = Math.min(.04, (now - air.then) / 1000);
    air.then = now;
    if (!$("dialog[open]")) {
      air.list.forEach(b => { b.y -= b.rise * dt; if (b.y < -b.d) launch(b); });
      drawAir(now);
    }
    requestAnimationFrame(moveAir);
  }
  new ResizeObserver(measureAir).observe(heroEl);
  new IntersectionObserver(([s]) => {
    const wake = s.isIntersecting && !air.seen && !still.matches;
    air.seen = s.isIntersecting;
    if (wake) requestAnimationFrame(now => { air.then = now; moveAir(now); });
  }).observe(heroEl);
  // Clicking any bubble pops it: the skin bursts, droplets fly, and a new one floats up a little later.
  function pop(el, again) {
    const r = el.getBoundingClientRect();
    sound("pop");
    el.classList.add("popped");
    setTimeout(() => { again(); el.classList.remove("popped"); }, 900);
    if (still.matches) return;
    for (let i = 0; i < 12; i++) {
      const drop = document.createElement("i"), turn = (i + Math.random() * .7) / 12 * Math.PI * 2, edge = r.width * .42, far = edge + 25 + Math.random() * 45;
      const at = (d, fall, k) => `translate(calc(-50% + ${Math.cos(turn) * d}px), calc(-50% + ${Math.sin(turn) * d + fall}px)) scale(${k})`;
      drop.className = "drop loose";
      drop.style.cssText = `left:${r.x + r.width / 2}px;top:${r.y + r.height / 2}px;width:${5 + Math.random() * Math.min(13, r.width / 5)}px`;
      document.body.append(drop);
      drop.animate([{ transform: at(edge, 0, 1), opacity: 1 }, { transform: at(far, 8, 1), opacity: 1, offset: .5 }, { transform: at(far * 1.1, 45, .4), opacity: 0 }], { duration: 600 + Math.random() * 250, easing: "cubic-bezier(.15, .7, .5, 1)", fill: "forwards" }).finished.then(() => drop.remove(), () => drop.remove());
    }
  }
  airEl.addEventListener("pointerdown", e => {
    const el = e.target.closest(".bubble:not(.popped)");
    if (el) pop(el, () => { launch(air.list[[...airEl.children].indexOf(el)], still.matches); if (still.matches) drawAir(0); });
  });

  // Bubbles that float up both edges of the window, all the way down the page.
  const sidesEl = $("#sides");
  const sides = [58, 34, 74, 26, 46, 64, 30, 52, 40, 70, 24, 48].slice(0, innerWidth <= 800 ? 6 : 12).map((size, i) => ({ size, i }));
  sidesEl.innerHTML = sides.map(() => `<i class="bubble"></i>`).join("");
  function launchSide(b, first) {
    const gutter = Math.max(14, (innerWidth - $(".foot .wrap").offsetWidth) / 2);
    b.d = b.size * Math.max(.6, Math.min(1.1, gutter / 60));
    const out = gutter < 40 ? -.25 + Math.random() * .5 : .15 + Math.random() * .7; // narrow edges: half out of the window, clear of the text
    b.x = b.i % 2 ? innerWidth - gutter * out : gutter * out;
    b.y = first ? innerHeight * (b.i + Math.random()) / sides.length : innerHeight + b.d;
    b.rise = 34 + Math.random() * 40;
    b.phase = Math.random() * 7;
    sidesEl.children[b.i].style.width = `${b.d}px`;
  }
  const drawSides = now => sides.forEach((b, i) => {
    const wob = Math.sin(now / 420 + b.phase) * .035;
    sidesEl.children[i].style.transform = `translate(${b.x + Math.sin(now / 1300 + b.phase) * 9 - b.d / 2}px, ${b.y - b.d / 2}px) scale(${1 + wob}, ${1 - wob})`;
  });
  const resetSides = () => { sides.forEach(b => launchSide(b, true)); drawSides(0); };
  let sideWidth = innerWidth, sideThen = 0;
  addEventListener("resize", () => { if (innerWidth !== sideWidth) { sideWidth = innerWidth; resetSides(); } });
  resetSides();
  if (!still.matches) requestAnimationFrame(function float(now) {
    const dt = Math.min(.04, (now - sideThen) / 1000);
    sideThen = now;
    if (!$("dialog[open]")) {
      sides.forEach(b => { b.y -= b.rise * dt; if (b.y < -b.d) launchSide(b); });
      drawSides(now);
    }
    requestAnimationFrame(float);
  });
  sidesEl.addEventListener("pointerdown", e => {
    const el = e.target.closest(".bubble:not(.popped)");
    if (el) pop(el, () => { launchSide(sides[[...sidesEl.children].indexOf(el)], still.matches); drawSides(0); });
  });
  // The colour behind the glass follows the section in the middle of the screen.
  const light = new IntersectionObserver(seen => seen.forEach(s => {
    if (!s.isIntersecting) return;
    $$("[data-light]").forEach(l => l.classList.toggle("on", l.dataset.light === s.target.dataset.tint));
    $("#open-deal").classList.toggle("away", s.target.matches(".hero, .offers")); // the offers are already on screen there
  }), { rootMargin: "-50% 0px -50% 0px" });
  $$("[data-tint]").forEach(s => light.observe(s));
  // A soft shine follows the mouse across cards and the pop-up.
  document.addEventListener("pointermove", e => {
    const el = e.pointerType === "mouse" && e.target.closest?.(".card, .deal");
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
    el.style.setProperty("--tx", ((e.clientX - r.left) / r.width - .5).toFixed(3));
    el.style.setProperty("--ty", ((e.clientY - r.top) / r.height - .5).toFixed(3));
  }, { passive: true });

  /* ---------- Hand it back: the leaflet that unfolds ---------- */
  const leaflet = $("#leaflet"), foldBtn = $("#fold"), panels = [...leaflet.children].map(el => ({ el, turn: 0, speed: 0 }));
  const FOLDED = 80; // degrees each panel is turned when the leaflet is shut
  const fold = { open: true, running: false, then: 0, since: 0 };
  // Each panel hangs from the far edge of the one before, turned the opposite way, like a concertina.
  function drawLeaflet() {
    const across = panels[1].el.offsetLeft > panels[0].el.offsetLeft;
    let run = 0, deep = 0;
    const size = panels.map(({ el }) => across ? el.offsetWidth : el.offsetHeight), full = size.reduce((a, b) => a + b);
    const spots = panels.map((q, i) => {
      const a = q.turn * (i % 2 ? -1 : 1) * Math.PI / 180, at = { run, deep, a };
      run += size[i] * Math.cos(a); deep -= size[i] * Math.sin(a);
      return at;
    });
    let flat = 0;
    panels.forEach(({ el, turn }, i) => {
      const { run: r, deep: z, a } = spots[i], move = r - flat + (across ? (full - run) / 2 : 0); // sideways it stays centred, downwards it drops from the top
      flat += size[i];
      el.style.transform = Math.abs(turn) < .05 && Math.abs(move) < .5 ? "" : across ? `translate3d(${move}px, 0, ${z}px) rotateY(${a}rad)` : `translate3d(0, ${move}px, ${z}px) rotateX(${-a}rad)`;
      el.style.setProperty("--shade", (Math.abs(Math.sin(a)) * (i % 2 ? .12 : .32)).toFixed(3));
    });
  }
  function moveLeaflet(now) {
    const dt = Math.min(.03, (now - fold.then) / 1000);
    fold.then = now;
    let busy = false;
    panels.forEach((q, i) => {
      const order = fold.open ? i : panels.length - 1 - i; // opens 1, 2, 3 and shuts 3, 2, 1
      if (now - fold.since < order * 380) { busy = true; return; }
      const goal = fold.open ? 0 : FOLDED;
      q.speed += ((goal - q.turn) * 44 - q.speed * 8) * dt;
      q.turn += q.speed * dt;
      if (Math.abs(goal - q.turn) < .05 && Math.abs(q.speed) < .5) { q.turn = goal; q.speed = 0; } else busy = true;
    });
    drawLeaflet();
    fold.running = busy;
    if (busy) requestAnimationFrame(moveLeaflet);
  }
  function setFold(open) {
    fold.open = open;
    foldBtn.textContent = open ? "Fold it up" : "Unfold it";
    foldBtn.setAttribute("aria-expanded", open);
    fold.since = performance.now();
    if (!fold.running) { fold.running = true; fold.then = fold.since; requestAnimationFrame(moveLeaflet); }
  }
  foldBtn.hidden = still.matches;
  if (!still.matches) {
    panels.forEach(q => { q.turn = FOLDED; });
    fold.open = false;
    drawLeaflet();
    new ResizeObserver(drawLeaflet).observe(leaflet);
    const opener = new IntersectionObserver(([s]) => { if (s.isIntersecting) { opener.disconnect(); setFold(true); } }, { rootMargin: "0px 0px -22% 0px", threshold: .05 });
    opener.observe(leaflet);
    foldBtn.addEventListener("click", () => { sound("paper"); setFold(!fold.open); });
    leaflet.addEventListener("click", () => { if (!fold.open) { sound("paper"); setFold(true); } });
  }

  /* ---------- Sound on or off ---------- */
  const soundBtn = $("#sound");
  const showSound = () => { soundBtn.setAttribute("aria-pressed", sound.isOn()); soundBtn.title = sound.isOn() ? "Turn sounds off" : "Turn sounds on"; };
  soundBtn.addEventListener("click", () => { sound.turn(!sound.isOn()); showSound(); sound("love"); });
  showSound();

  /* ---------- Newsletter ---------- */
  $("#news").addEventListener("submit", e => {
    e.preventDefault();
    const { email, dob } = e.target.elements, msg = $("#news-msg");
    [email, dob].forEach(f => f.setAttribute("aria-invalid", !f.checkValidity()));
    const bad = [email, dob].find(f => !f.checkValidity());
    if (bad) {
      msg.textContent = bad === email ? "Enter an email address like name@example.com" : "Choose a birth or due date";
      bad.focus();
      return;
    }
    e.target.reset();
    msg.textContent = "The form works. This is a demo, so nothing was sent or stored.";
  });

  let timer;
  function toast(text) {
    const el = $("#toast");
    (pd.open ? pd : document.body).append(el); // dialogs sit above the page, so the message has to join them
    el.textContent = text;
    el.classList.add("on");
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove("on"), 2200);
  }

  /* ---------- Links straight to a product or a shared list ---------- */
  function readLink() {
    const q = new URLSearchParams(location.hash.slice(1));
    if (q.has("product")) {
      const [id, c] = q.get("product").split(".");
      if (byId(id)) openProduct(byId(id), c);
    } else if (q.has("list")) {
      guest = { name: (q.get("for") || "").slice(0, 40), due: q.get("due") || "", items: cleanItems(q.get("list").split("~").map(s => { const [id, color] = s.split("."); return { id, color }; })) };
      if (!listEl.open) openList();
    }
  }

  setTape(+$("#tape").value);
  show({});
  setStage(1);
  saveList();
  renderBag();
  renderRecent();
  renderDeals();
  renderLine();
  readLink();
  if (SALE.on) { tick(); setInterval(tick, 1000); }
  addEventListener("hashchange", readLink);
})();
