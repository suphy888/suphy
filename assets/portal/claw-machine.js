/* The portal supplies the same visible project tree used for its navigation. */
"use strict";

const clawMachine = (() => {
  const view = document.getElementById("view-claw-machine");
  const glass = view.querySelector("[data-claw-glass]");
  const held = view.querySelector("[data-claw-held]");
  const tray = view.querySelector("[data-claw-toys]");
  const prizes = view.querySelector("[data-claw-prizes]");
  const status = view.querySelector("[data-claw-status]");
  const count = view.querySelector("[data-claw-count]");
  const grabButton = view.querySelector("[data-claw-grab]");
  const nextButton = view.querySelector("[data-claw-next]");
  const resetButton = view.querySelector("[data-claw-reset]");
  const motionButton = view.querySelector("[data-claw-motion]");
  const moveButtons = [...view.querySelectorAll("[data-claw-move]")];
  const customizeButton = view.querySelector("[data-claw-customize]");
  const dialog = view.querySelector("[data-claw-dialog]");
  const form = view.querySelector("[data-claw-form]");
  const animalSelect = form.elements.animal;
  const preview = form.querySelector("[data-claw-preview]");
  const removeButton = form.querySelector("[data-claw-remove]");
  const editorStatus = form.querySelector("[data-claw-custom-status]");

  // Subject → plush binding comes from the project row (settings 项目 form);
  // unbound subjects fall back to the defaults, then cycle the catalogue.
  const animals = ["bear", "rabbit", "panda", "fox", "frog", "bird", "cat", "koala", "duck"];
  const boundAnimal = (project, index) => {
    const bound = project.plush || window.suphyDefaultPlush?.[project.id];
    return animals.includes(bound) ? bound : animals[index % animals.length];
  };
  const customAnimals = ["cat", "koala", "duck"];
  const customFields = ["name_zh", "name_en", "meaning_zh", "meaning_en"];
  const storageKey = "suphy.claw.plushies.v1";
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const lanes = [50 / 3, 50, 250 / 3];
  const traySize = lanes.length * 2;
  const caught = new Set();
  let custom = readCustom();
  let learning = [];
  let projects = [];
  let signature = "";
  let visibleSlots = [];
  let trayIndex = 0;
  let x = 50;
  let row = 0;
  let timer;
  let active = false;
  let paused = motionPreference.matches;
  let frame;
  let lastFrame;
  let rotation = 0;
  let picked;

  function readCustom() {
    try {
      const entries = JSON.parse(localStorage.getItem(storageKey));
      return Object.fromEntries(customAnimals.flatMap(animal => {
        const entry = entries?.[animal];
        if (!entry || !customFields.every(field => typeof entry[field] === "string" && entry[field].trim())) return [];
        return [[animal, Object.fromEntries(customFields.map(field => [
          field, entry[field].trim().slice(0, field.startsWith("name") ? 30 : 120)
        ]))]];
      }));
    } catch {
      return {};
    }
  }

  function translated(tag, className, text) {
    const node = projectElement(tag, className, text);
    node.lang = "en";
    return node;
  }

  function say(container, zh, en) {
    container.replaceChildren(projectElement("span", "", zh), translated("span", "en", en));
    container.hidden = false;
  }

  function sprite(animal) {
    return "/assets/portal/plush/" + animal + ".webp";
  }

  function plush(project) {
    const image = projectElement("img");
    image.alt = "";
    image.draggable = false;
    image.src = sprite(project.animal);
    return image;
  }

  function position(slot) {
    const distance = slot.lane + rotation * (slot.row === 0 ? 1 : -1);
    return ((distance % 100) + 100) % 100;
  }

  function drawCarousel() {
    for (const slot of visibleSlots) {
      const center = position(slot);
      slot.element.style.setProperty("--toy-x", center + "%");
      slot.element.style.opacity = Math.min(1, center / 9, (100 - center) / 9);
    }
  }

  function moveCarousel(now) {
    if (lastFrame !== undefined) rotation = (rotation + Math.min(now - lastFrame, 50) * .013) % 100;
    lastFrame = now;
    drawCarousel();
    frame = requestAnimationFrame(moveCarousel);
  }

  function syncCarousel() {
    cancelAnimationFrame(frame);
    frame = undefined;
    lastFrame = undefined;
    if (active && !paused && visibleSlots.length) frame = requestAnimationFrame(moveCarousel);
    motionButton.setAttribute("aria-pressed", String(paused));
    motionButton.disabled = !visibleSlots.length;
  }

  function aim(nextX, nextRow) {
    x = Math.max(8, Math.min(92, nextX));
    row = nextRow;
    glass.style.setProperty("--claw-x", x + "%");
    glass.dataset.row = row;
    if (!visibleSlots.length) {
      say(status, "这一批没有玩偶了。", "This tray is empty.");
    } else if (paused) {
      say(status, row === 0 ? "转盘已暂停。抓爪在上排。" : "转盘已暂停。抓爪在下排。",
        row === 0 ? "Carousel paused. The claw is on the upper row." : "Carousel paused. The claw is on the lower row.");
    } else if (row === 0) {
      say(status, "抓爪在上排。等玩偶转到下方再抓取！", "The claw is on the upper row. Grab when a plushie passes underneath!");
    } else {
      say(status, "抓爪在下排。等玩偶转到下方再抓取！", "The claw is on the lower row. Grab when a plushie passes underneath!");
    }
  }

  function syncControls() {
    const busy = timer !== undefined;
    const ready = !busy && visibleSlots.length > 0;
    grabButton.setAttribute("aria-disabled", String(!ready));
    moveButtons.forEach(button => { button.disabled = !ready; });
    nextButton.disabled = busy;
    customizeButton.disabled = busy;
    resetButton.disabled = busy;
    nextButton.hidden = projects.length <= traySize;
    resetButton.hidden = caught.size === 0;
  }

  function render() {
    visibleSlots = [];
    tray.replaceChildren();
    for (const [index, project] of projects.slice(trayIndex * traySize, (trayIndex + 1) * traySize).entries()) {
      if (caught.has(project.id)) continue;
      const toy = projectElement("div", "claw-toy");
      const slotRow = Math.floor(index / lanes.length);
      toy.dataset.toy = project.id;
      toy.dataset.row = slotRow;
      const label = projectElement("span", "claw-toy-label");
      label.append(projectElement("span", "", project.name_zh), translated("span", "", project.name_en));
      toy.append(plush(project), label);
      visibleSlots.push({ project, lane: lanes[index % lanes.length], row: slotRow, element: toy });
      tray.append(toy);
    }
    drawCarousel();
    syncCarousel();

    prizes.replaceChildren();
    for (const project of projects) {
      if (!caught.has(project.id)) continue;
      const item = projectElement("li");
      const card = project.custom ? projectElement("div", "claw-prize claw-custom-prize")
        : projectControl(project, "claw-prize", false);
      const label = projectElement("span", "claw-prize-label");
      label.append(projectElement("strong", "", project.name_zh), translated("small", "en", project.name_en));
      card.append(plush(project), label);
      if (project.custom) {
        const meaning = projectElement("p", "claw-copy claw-meaning");
        meaning.append(projectElement("span", "", project.meaning_zh), translated("span", "en", project.meaning_en));
        card.append(meaning);
      } else {
        card.type = "button";
        const arrow = projectElement("span", "claw-prize-arrow", "›");
        arrow.setAttribute("aria-hidden", "true");
        card.append(arrow);
      }
      item.append(card);
      prizes.append(item);
    }
    count.textContent = caught.size + " / " + projects.length;
    syncControls();
  }

  function cancelGrab() {
    clearTimeout(timer);
    timer = undefined;
    glass.classList.remove("is-dropping", "is-retracting", "is-slipping", "has-catch");
    held.hidden = true;
    picked?.classList.remove("is-picked");
    picked = undefined;
    syncControls();
  }

  function finishGrab(slot, slipped) {
    const project = slot?.project;
    cancelGrab();
    if (slipped) {
      say(status, "差一点！玩偶从抓爪里滑掉了。", "So close! The plushie slipped out of the claw.");
    } else if (!project) {
      say(status, "抓空了。试着提早一点下爪！", "Missed! Try dropping the claw a little earlier.");
    } else {
      caught.add(project.id);
      render();
      if (caught.size === projects.length) {
        say(status, "抓到了「" + project.name_zh + "」！全部收集完成。", "You caught " + project.name_en + "! Collection complete.");
      } else if (!visibleSlots.length) {
        say(status, "抓到了「" + project.name_zh + "」！这一批已抓完。", "You caught " + project.name_en + "! This tray is complete.");
      } else {
        say(status, "抓到了「" + project.name_zh + "」！", "You caught " + project.name_en + "!");
      }
    }
  }

  function grab() {
    if (grabButton.getAttribute("aria-disabled") === "true" || dialog.open) return;
    say(status, "抓爪正在下降……", "The claw is lowering…");
    glass.classList.add("is-dropping");
    const reducedMotion = motionPreference.matches;
    // Resolve against the positions on the screen at contact, not when the button was pressed.
    timer = window.setTimeout(() => {
      const slot = visibleSlots.find(toy => toy.row === row && Math.abs(position(toy) - x) <= 8);
      const slipped = Boolean(slot && Math.random() < .22);
      if (slot) {
        held.src = sprite(slot.project.animal);
        held.hidden = false;
        picked = slot.element;
        picked.classList.add("is-picked");
        glass.classList.add(slipped ? "is-slipping" : "has-catch");
      }
      glass.classList.replace("is-dropping", "is-retracting");
      timer = window.setTimeout(() => finishGrab(slot, slipped), reducedMotion ? 100 : 1200);
    }, reducedMotion ? 150 : 550);
    syncControls();
  }

  function move(key) {
    if (grabButton.getAttribute("aria-disabled") === "true") return;
    if (key === "ArrowUp" || key === "ArrowDown") aim(x, key === "ArrowUp" ? 0 : 1);
    else aim(x + (key === "ArrowLeft" ? -7 : 7), row);
  }

  function openTray(index) {
    trayIndex = index;
    rotation = paused ? 0 : Math.random() * 100;
    render();
    aim(50, 0);
  }

  function updateProjects() {
    projects = [
      ...learning,
      ...customAnimals.filter(animal => custom[animal]).map(animal => ({
        ...custom[animal], id: "custom:" + animal, animal, custom: true
      }))
    ];
    for (const id of caught) if (!projects.some(project => project.id === id)) caught.delete(id);
  }

  function fillEditor() {
    const animal = animalSelect.value;
    const entry = custom[animal];
    preview.src = sprite(animal);
    for (const field of customFields) form.elements[field].value = entry?.[field] ?? "";
    removeButton.hidden = !entry;
    editorStatus.hidden = true;
  }

  function saveCustom(next, animal) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      say(editorStatus, "浏览器无法保存玩偶。请检查浏览器的存储设置。", "This browser could not save the plushie. Check your browser storage settings.");
      return;
    }
    custom = next;
    updateProjects();
    const index = projects.findIndex(project => project.id === "custom:" + animal);
    openTray(index >= 0 ? Math.floor(index / traySize) : Math.min(trayIndex, Math.max(0, Math.ceil(projects.length / traySize) - 1)));
    dialog.close();
    say(status, index >= 0 ? "自定义玩偶已保存。" : "自定义玩偶已移除。",
      index >= 0 ? "Custom plushie saved." : "Custom plushie removed.");
  }

  moveButtons.forEach(button => button.addEventListener("click", () => move(button.dataset.clawMove)));
  glass.addEventListener("click", event => {
    if (grabButton.getAttribute("aria-disabled") === "true") return;
    const bounds = glass.getBoundingClientRect();
    aim((event.clientX - bounds.left) / bounds.width * 100, event.clientY - bounds.top > bounds.height * .5 ? 1 : 0);
  });
  grabButton.addEventListener("click", grab);
  nextButton.addEventListener("click", () => openTray((trayIndex + 1) % Math.ceil(projects.length / traySize)));
  motionButton.addEventListener("click", () => {
    paused = !paused;
    syncCarousel();
    if (timer === undefined) aim(x, row);
  });
  motionPreference.addEventListener("change", event => {
    paused = event.matches;
    syncCarousel();
  });
  resetButton.addEventListener("click", () => {
    caught.clear();
    openTray(0);
    grabButton.focus();
  });

  customizeButton.addEventListener("click", () => {
    fillEditor();
    dialog.showModal();
  });
  animalSelect.addEventListener("change", fillEditor);
  form.addEventListener("submit", event => {
    event.preventDefault();
    const entry = Object.fromEntries(customFields.map(field => [field, form.elements[field].value.trim()]));
    const missing = customFields.find(field => !entry[field]);
    if (missing) {
      say(editorStatus, "请填写中英文名称和含义。", "Enter a name and meaning in both languages.");
      form.elements[missing].focus();
      return;
    }
    saveCustom({ ...custom, [animalSelect.value]: entry }, animalSelect.value);
  });
  removeButton.addEventListener("click", () => {
    const animal = animalSelect.value;
    const next = { ...custom };
    delete next[animal];
    saveCustom(next, animal);
  });
  form.querySelector("[data-claw-close]").addEventListener("click", () => dialog.close());

  view.addEventListener("keydown", event => {
    if (dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (moveButtons.some(button => button.dataset.clawMove === event.key)) {
      event.preventDefault();
      move(event.key);
    } else if (event.code === "Space" &&
      (!event.target.closest("button, a, input, textarea, select, [contenteditable]") || event.target === grabButton)) {
      event.preventDefault();
      if (!event.repeat) grab();
    }
  });
  function init() {
    const entering = !active;
    active = true;
    const visible = [...projectsById.values()].filter(project => !project.parent_id
      && project.id !== "games" && project.id !== "claw-machine");
    const current = JSON.stringify(visible.map(({ id, name_zh, name_en, plush }) => [id, name_zh, name_en, plush]));
    if (current !== signature) {
      cancelGrab();
      signature = current;
      learning = visible.map((project, index) => ({ ...project, animal: boundAnimal(project, index) }));
      updateProjects();
      openTray(0);
    } else {
      syncCarousel();
    }
    if (!projects.length) say(status, "当前没有可抓取的玩偶。可以添加自定义玩偶。", "There are no plushies to catch yet. Add a custom plushie to play.");
    if (entering) glass.focus({ preventScroll: true });
  }

  function stop() {
    active = false;
    const wasGrabbing = timer !== undefined;
    cancelGrab();
    if (wasGrabbing) aim(x, row);
    syncCarousel();
    if (dialog.open) dialog.close();
  }

  return { init, stop };
})();

function initClawMachine() { clawMachine.init(); }
function stopClawMachine() { clawMachine.stop(); }
