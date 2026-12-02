(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const number = value => value.toLocaleString("en-US");
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const palette = ["#177568", "#d9af3c", "#bac6ea", "#8392d3", "#3649a8", "#cf462b"];
  const cases = {
    standard: [52, 23, "every"], record: [240, 101, "every"],
    fast: [6, 3, "every"], once: [52, 23, "once"],
  };
  const modelState = { model: null, mode: "every", pass: 0, timer: null };
  const atlasState = { model: null };

  function populateSizes(select) {
    const options = document.createDocumentFragment();
    for (let size = 4; size <= 256; size += 2) options.append(new Option(size + " cards", size));
    select.replaceChildren(options);
  }
  populateSizes(byId("deck-size"));
  populateSizes(byId("atlas-size"));

  function pause() {
    clearInterval(modelState.timer);
    modelState.timer = null;
    byId("play-label").textContent = "Run";
    byId("play").firstElementChild.className = "play-icon";
    byId("play").setAttribute("aria-label", "Run the shuffle machine");
  }

  function cardFace(card, size) {
    const tile = document.createElement("span");
    tile.className = "mini-card";
    tile.dataset.card = card + 1;
    if (size === 52) {
      const suit = Math.floor(card / 13);
      tile.classList.add("playing-card");
      if (suit % 2) tile.classList.add("warm");
      const ranks = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
      const rank = document.createElement("span");
      rank.className = "rank";
      rank.textContent = ranks[card % 13];
      const pip = document.createElement("span");
      pip.className = "pip";
      pip.textContent = ["♠", "♥", "♣", "♦"][suit];
      tile.append(rank, pip);
    } else {
      tile.textContent = card + 1;
    }
    return tile;
  }

  function renderDeck(announce = false) {
    const { model, pass, mode } = modelState;
    const order = CrookedShuffle.deckAt(model, mode, pass);
    const container = byId("deck");
    const tiles = document.createDocumentFragment();
    let home = 0;
    order.forEach((card, index) => {
      const tile = cardFace(card, model.size);
      if (mode !== "perfect" && (index === model.firstSlot - 1 || index === model.firstSlot)) {
        tile.classList.add("fault");
      }
      if (card === index) home++;
      tiles.append(tile);
    });
    container.replaceChildren(tiles);
    const count = home + " of " + model.size + " cards home";
    byId("pass-count").textContent = number(pass);
    byId("home-count").textContent = count;
    byId("deck-order").textContent = "Original card numbers from the top down — " +
                                     order.map(card => card + 1).join(", ") + ".";
    byId("reset").disabled = pass === 0;
    if (announce) byId("machine-status").textContent = "Pass " + number(pass) + ". " + count + ".";
    return home;
  }

  function configure(size, firstSlot, mode) {
    pause();
    const model = CrookedShuffle.machine(size, clamp(firstSlot, 1, size - 1));
    modelState.model = model;
    modelState.pass = 0;
    modelState.mode = mode;
    byId("deck-size").value = size;
    byId("fault-slot").max = size - 1;
    byId("fault-slot").value = model.firstSlot;
    byId("fault-slot").disabled = mode === "perfect";
    byId("slot-label").value = model.firstSlot + " & " + (model.firstSlot + 1);
    byId("slot-down").disabled = mode === "perfect" || model.firstSlot === 1;
    byId("slot-up").disabled = mode === "perfect" || model.firstSlot === size - 1;
    byId("pair-key").hidden = mode === "perfect";
    document.querySelectorAll('input[name="mode"]').forEach(radio => { radio.checked = radio.value === mode; });
    const target = CrookedShuffle.firstReturn(model, mode);
    byId("return-value").textContent = target === null ? "Never" : number(target);
    byId("return-caption").textContent = target === null ? "after this one-off fault" :
      mode === "perfect" ? "passes with a perfect weave" :
      (target === 1 ? "pass" : "passes") + " · perfect weave takes " + number(model.clean.period);
    byId("jump").textContent = target === null ? "Check pass " + number(model.clean.period) : "Jump to return";
    const deck = byId("deck");
    const columns = size <= 10 ? size : size === 52 ? 13 : Math.ceil(Math.sqrt(size * 1.8));
    deck.style.setProperty("--columns", columns);
    deck.style.setProperty("--phone-columns", Math.min(columns, size > 64 ? 12 : 8));
    deck.classList.toggle("dense", size > 64);
    deck.classList.toggle("small", size <= 12);
    document.querySelectorAll("[data-case]").forEach(button => {
      const [n, s, m] = cases[button.dataset.case];
      button.setAttribute("aria-pressed", String(n === size && s === model.firstSlot && m === mode));
    });
    renderDeck();
    byId("machine-status").textContent = "Ready. " + size + " cards. First full return " +
                                        (target === null ? "never." : "on pass " + number(target) + ".");
  }

  function advance(announce) {
    modelState.pass++;
    const home = renderDeck(announce);
    const { model, pass, mode } = modelState;
    const repeatedAfterSlip = mode === "once" && pass > 1 && (pass - 1) % model.clean.period === 0;
    if (home === model.size || repeatedAfterSlip) {
      pause();
      byId("machine-status").textContent = home === model.size ?
        "Full return on pass " + number(pass) + "." :
        "The post-fault order has repeated on pass " + number(pass) + ".";
    }
  }
  byId("play").addEventListener("click", () => {
    if (modelState.timer !== null) { pause(); return; }
    byId("play-label").textContent = "Pause";
    byId("play").firstElementChild.className = "pause-icon";
    byId("play").setAttribute("aria-label", "Pause the shuffle machine");
    modelState.timer = setInterval(() => advance(false), 550);
    advance(false);
  });
  byId("step").addEventListener("click", () => { pause(); advance(true); });
  byId("reset").addEventListener("click", () => { pause(); modelState.pass = 0; renderDeck(true); });
  byId("jump").addEventListener("click", () => {
    pause();
    const { model, mode } = modelState;
    modelState.pass = CrookedShuffle.firstReturn(model, mode) ?? model.clean.period;
    renderDeck(true);
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  byId("deck-size").addEventListener("change", event => {
    configure(Number(event.target.value), modelState.model.firstSlot, modelState.mode);
  });
  document.querySelectorAll('input[name="mode"]').forEach(radio => {
    radio.addEventListener("change", () => configure(modelState.model.size, modelState.model.firstSlot, radio.value));
  });
  function changeSlot(value) { configure(modelState.model.size, value, modelState.mode); }
  byId("fault-slot").addEventListener("input", event => changeSlot(Number(event.target.value)));
  byId("slot-down").addEventListener("click", () => changeSlot(modelState.model.firstSlot - 1));
  byId("slot-up").addEventListener("click", () => changeSlot(modelState.model.firstSlot + 1));
  function goToMachine() {
    byId("machine-title").tabIndex = -1;
    byId("machine-title").focus({ preventScroll: true });
    byId("machine").scrollIntoView({ block: "start" });
  }
  document.querySelectorAll("[data-case], [data-note-case]").forEach(button => {
    button.addEventListener("click", () => {
      configure(...cases[button.dataset.case || button.dataset.noteCase]);
      if (button.dataset.noteCase) goToMachine();
    });
  });
  configure(...cases.standard);

  const raster = document.createElement("canvas");
  raster.width = 255;
  raster.height = 127;
  const rasterContext = raster.getContext("2d");
  rasterContext.fillStyle = "#f0f0e5";
  rasterContext.fillRect(0, 0, raster.width, raster.height);
  faultBands.forEach((codes, row) => {
    const offset = (255 - codes.length) / 2;
    for (let i = 0; i < codes.length; i++) {
      rasterContext.fillStyle = palette[Number(codes[i])];
      rasterContext.fillRect(offset + i, row, 1, 1);
    }
  });
  const canvas = byId("atlas-map");
  function drawAtlas() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !atlasState.model) return;
    const width = rect.width;
    const height = width * 127 / 255;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(raster, 0, 0, width, height);
    const { size, firstSlot } = atlasState.model;
    const x = ((256 - size) / 2 + firstSlot - .5) * width / 255;
    const y = ((size - 4) / 2 + .5) * height / 127;
    ctx.beginPath();
    ctx.arc(x, y, 5.2, 0, 2 * Math.PI);
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = "#fffdf1";
    ctx.stroke();
    ctx.lineWidth = 1.65;
    ctx.strokeStyle = "#252820";
    ctx.stroke();
  }
  function readAtlas(size, slot, announce = true) {
    const model = CrookedShuffle.machine(size, clamp(slot, 1, size - 1));
    atlasState.model = model;
    byId("atlas-size").value = size;
    byId("atlas-slot").max = size - 1;
    byId("atlas-slot").value = model.firstSlot;
    byId("atlas-period").textContent = number(model.faulty.period);
    const mechanism = model.before.length === 1 ?
      "split a " + model.before[0] + "-step route into " + model.after.join(" and ") :
      "join routes of " + model.before.join(" and ") + " into one of " + model.after[0];
    const sentence = "Slots " + model.firstSlot + " & " + (model.firstSlot + 1) + " " + mechanism +
                     ". The clean deck takes " + number(model.clean.period) + " passes.";
    byId("atlas-description").textContent = sentence;
    if (announce) byId("atlas-status").textContent = size + " cards. " + sentence + " Faulty return " + number(model.faulty.period) + ".";
    drawAtlas();
  }
  byId("atlas-size").addEventListener("change", event => {
    const size = Number(event.target.value);
    const previous = atlasState.model;
    readAtlas(size, previous.firstSlot + (size - previous.size) / 2);
  });
  function commitAtlasSlot() {
    const field = byId("atlas-slot");
    const slot = Number.isFinite(field.valueAsNumber) ? Math.round(field.valueAsNumber) : atlasState.model.firstSlot;
    readAtlas(atlasState.model.size, slot);
  }
  byId("atlas-slot").addEventListener("change", commitAtlasSlot);
  byId("atlas-slot").addEventListener("keydown", event => {
    if (event.key === "Enter") { event.preventDefault(); commitAtlasSlot(); }
  });
  byId("load-atlas").addEventListener("click", () => {
    const { size, firstSlot } = atlasState.model;
    configure(size, firstSlot, "every"); goToMachine();
  });
  function caseAt(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (x < 0 || x >= 1 || y < 0 || y >= 1) return null;
    const size = 4 + 2 * Math.floor(y * 127);
    const slot = Math.floor(x * 255) - (256 - size) / 2 + 1;
    return slot >= 1 && slot < size ? { size, slot, x, y } : null;
  }
  canvas.addEventListener("click", event => {
    const point = caseAt(event);
    if (point) readAtlas(point.size, point.slot);
  });
  const tip = byId("map-tip");
  canvas.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    const point = caseAt(event);
    tip.hidden = !point;
    if (!point) return;
    tip.textContent = point.size + " cards · slots " + point.slot + " & " + (point.slot + 1);
    tip.style.left = clamp(point.x * canvas.clientWidth + 8, 0, Math.max(0, canvas.clientWidth - tip.offsetWidth)) + "px";
    tip.style.top = clamp(point.y * canvas.clientHeight - 27, 0, canvas.clientHeight - tip.offsetHeight) + "px";
  });
  canvas.addEventListener("pointerleave", () => { tip.hidden = true; });
  canvas.addEventListener("keydown", event => {
    let { size, firstSlot } = atlasState.model;
    if (event.key === "ArrowLeft") firstSlot--;
    else if (event.key === "ArrowRight") firstSlot++;
    else if (event.key === "ArrowUp" && size > 4) { size -= 2; firstSlot--; }
    else if (event.key === "ArrowDown" && size < 256) { size += 2; firstSlot++; }
    else if (event.key === "Home") firstSlot = 1;
    else if (event.key === "End") firstSlot = size - 1;
    else return;
    event.preventDefault();
    readAtlas(size, firstSlot);
  });
  readAtlas(240, 101, false);
  if ("ResizeObserver" in window) new ResizeObserver(drawAtlas).observe(canvas.parentElement);
  else window.addEventListener("resize", drawAtlas);

  function drawDial(element, pass) {
    const length = Number(element.dataset.clock);
    const tick = pass % length;
    const ctx = element.getContext("2d");
    const center = 128;
    function point(step, radius) {
      const angle = 2 * Math.PI * step / length - Math.PI / 2;
      return [center + radius * Math.cos(angle), center + radius * Math.sin(angle)];
    }
    ctx.clearRect(0, 0, 256, 256);
    ctx.beginPath();
    ctx.arc(center, center, 115, 0, 2 * Math.PI);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#8992ac";
    ctx.stroke();
    for (let i = 0; i < length; i++) {
      ctx.beginPath();
      ctx.moveTo(...point(i, i === 0 ? 88 : 102));
      ctx.lineTo(...point(i, 110));
      ctx.lineWidth = i === 0 ? 4 : 1.7;
      ctx.strokeStyle = i === 0 ? "#fff3ce" : "#b7bfd1";
      ctx.stroke();
    }
    ctx.fillStyle = tick === 0 ? "#fee4a4" : "#ff9d80";
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(...point(tick, -8));
    ctx.lineTo(...point(tick, 84));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(center, center, 6, 0, 2 * Math.PI);
    ctx.fill();
    ctx.lineCap = "butt";
    ctx.font = "600 21px monospace";
    ctx.textAlign = "center";
    const display = String(tick).padStart(2, "0");
    ctx.fillStyle = "#242d48";
    ctx.fillRect(102, 156, 52, 29);
    ctx.fillStyle = "#f5eedb";
    ctx.fillText(display, center, 177);
  }
  function setClocks(pass) {
    document.querySelectorAll("[data-clock]").forEach(element => drawDial(element, pass));
    document.querySelectorAll("[data-clock-pass]").forEach(button => {
      button.setAttribute("aria-pressed", String(Number(button.dataset.clockPass) === pass));
    });
    byId("clock-status").textContent = {
      119: "The 119-step clock is home. The other two read 1 and 59.",
      3540: "The 59- and 60-step clocks are home. The 119-step clock reads 89.",
      421260: "All three clocks are home together for the first time since the start.",
    }[pass];
  }
  document.querySelectorAll("[data-clock-pass]").forEach(button => {
    button.addEventListener("click", () => setClocks(Number(button.dataset.clockPass)));
  });
  setClocks(3540);

  const repairModel = CrookedShuffle.machine(6, 2);
  let repairPass, cleanLine, slipLine;
  function differingSlots() {
    return cleanLine.map((card, i) => card === slipLine[i] ? -1 : i).filter(i => i >= 0);
  }
  function renderRepair() {
    const differences = differingSlots();
    const adjacent = differences.length === 2 && differences[1] === differences[0] + 1;
    byId("repair-pass").textContent = number(repairPass);
    for (const [id, label, order] of [["clean-line", "Clean", cleanLine], ["slip-line", "Slipped", slipLine]]) {
      const letters = order.map(card => "ABCDEF"[card]);
      byId(id).setAttribute("aria-label", label + " deck order " + letters.join(" "));
      byId(id).replaceChildren(...letters.map((letter, i) => {
        const card = document.createElement("span");
        card.textContent = letter;
        if (id === "slip-line" && differences.includes(i)) card.className = "different";
        return card;
      }));
    }
    byId("repair-swap").disabled = repairPass === 1 || !adjacent;
    byId("repair-reset").disabled = repairPass === 1;
    let status;
    if (repairPass === 1) status = "The fault just happened. Give the decks their first clean weave.";
    else if (!differences.length) status = cleanLine.every((card, i) => card === i) ?
      "All six cards are home in both decks." : "The decks match. They will stay in step on every clean weave.";
    else {
      const slots = differences.map(i => i + 1).join(" and ");
      status = adjacent ? "Slots " + slots + " are neighbors again. One swap here will repair the slip." :
                          "The misplaced cards are in slots " + slots + ". Keep weaving until they meet.";
    }
    byId("repair-status").textContent = status;
  }
  function resetRepair() {
    repairPass = 1;
    cleanLine = CrookedShuffle.deckAt(repairModel, "perfect", 1);
    slipLine = CrookedShuffle.deckAt(repairModel, "once", 1);
    renderRepair();
  }
  function weaveSix(deck) {
    const result = Array(6);
    deck.forEach((card, i) => { result[repairModel.clean.destination[i]] = card; });
    return result;
  }
  byId("repair-step").addEventListener("click", () => {
    repairPass++;
    cleanLine = weaveSix(cleanLine);
    slipLine = weaveSix(slipLine);
    renderRepair();
  });
  byId("repair-swap").addEventListener("click", () => {
    const [a, b] = differingSlots();
    if (repairPass > 1 && b === a + 1) [slipLine[a], slipLine[b]] = [slipLine[b], slipLine[a]];
    renderRepair();
  });
  byId("repair-reset").addEventListener("click", resetRepair);
  resetRepair();
})();
