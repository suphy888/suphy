/* The portal supplies the same visible project tree used for its navigation. */
"use strict";

const clawMachine = (() => {
  const view = document.getElementById("view-claw-machine");
  const cabinet = view.querySelector("[data-claw-cabinet]");
  const glass = view.querySelector("[data-claw-glass]");
  const held = view.querySelector("[data-claw-held]");
  const tray = view.querySelector("[data-claw-toys]");
  const prizes = view.querySelector("[data-claw-prizes]");
  const status = view.querySelector("[data-claw-status]");
  const count = view.querySelector("[data-claw-count]");
  const grabButton = view.querySelector("[data-claw-grab]");
  const nextButton = view.querySelector("[data-claw-next]");
  const resetButton = view.querySelector("[data-claw-reset]");
  const moveButtons = [...view.querySelectorAll("[data-claw-move]")];

  const plushByProject = new Map([
    ["math", "bear"], ["music", "rabbit"], ["mandarin", "panda"],
    ["buddies", "fox"], ["cube", "frog"], ["origami", "bird"]
  ]);
  const animals = [...plushByProject.values()];
  const lanes = [20, 50, 80];
  const traySize = lanes.length * 2;
  const caught = new Set();
  let projects = [];
  let signature = "";
  let trayIndex = 0;
  let x = 50;
  let row = 0;
  let timer;
  let picked;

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

  function slots() {
    return projects.slice(trayIndex * traySize, (trayIndex + 1) * traySize).map((project, index) => ({
      project, x: lanes[index % lanes.length], row: Math.floor(index / lanes.length)
    }));
  }

  function target() {
    return slots().find(slot => slot.row === row && Math.abs(slot.x - x) <= 7 && !caught.has(slot.project.id));
  }

  function aim(nextX, nextRow) {
    x = Math.max(10, Math.min(90, nextX));
    row = nextRow;
    glass.style.setProperty("--claw-x", x + "%");
    glass.dataset.row = row;
    const slot = target();
    status.textContent = slot ? "已瞄准「" + slot.project.name_zh + "」，可以抓取。"
      : row === 0 ? "抓爪在上排。移动抓爪，对准一只玩偶。" : "抓爪在下排。移动抓爪，对准一只玩偶。";
  }

  function syncControls() {
    const busy = timer !== undefined;
    const ready = !busy && projects.length > caught.size;
    grabButton.setAttribute("aria-disabled", String(!ready));
    moveButtons.forEach(button => { button.disabled = !ready; });
    nextButton.disabled = !ready;
    resetButton.disabled = busy;
    tray.inert = busy;
    nextButton.hidden = projects.length <= traySize;
    resetButton.hidden = caught.size === 0;
  }

  function render() {
    tray.replaceChildren();
    for (const slot of slots()) {
      const { project } = slot;
      if (caught.has(project.id)) continue;
      const button = projectElement("button", "claw-toy");
      button.type = "button";
      button.dataset.toy = project.id;
      button.dataset.row = slot.row;
      button.style.setProperty("--toy-x", slot.x + "%");
      button.append(plush(project), projectElement("span", "", project.name_zh));
      button.addEventListener("click", () => aim(slot.x, slot.row));
      tray.append(button);
    }

    prizes.replaceChildren();
    for (const project of projects) {
      if (!caught.has(project.id)) continue;
      const item = projectElement("li");
      const link = projectControl(project, "claw-prize", false);
      link.type = "button";
      const label = projectElement("span", "claw-prize-label");
      label.append(projectElement("strong", "", project.name_zh), projectElement("small", "en", project.name_en));
      const arrow = projectElement("span", "claw-prize-arrow", "›");
      arrow.setAttribute("aria-hidden", "true");
      link.append(plush(project), label, arrow);
      item.append(link);
      prizes.append(item);
    }
    count.textContent = caught.size + " / " + projects.length;
    syncControls();
  }

  function stop() {
    const wasGrabbing = timer !== undefined;
    clearTimeout(timer);
    timer = undefined;
    glass.classList.remove("is-grabbing", "has-catch");
    held.hidden = true;
    picked?.classList.remove("is-picked");
    picked = undefined;
    syncControls();
    if (wasGrabbing) aim(x, row);
  }

  function grab() {
    if (grabButton.getAttribute("aria-disabled") === "true") return;
    const slot = target();
    const project = slot?.project;
    if (project) {
      held.src = sprite(project.animal);
      held.hidden = false;
      picked = [...tray.children].find(toy => toy.dataset.toy === project.id);
      picked.classList.add("is-picked");
    }

    status.textContent = "抓爪正在下降……";
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer = window.setTimeout(() => {
      stop();
      if (project) {
        caught.add(project.id);
        render();
        status.textContent = "抓到了「" + project.name_zh + "」！"
          + (caught.size === projects.length ? " 全部收集完成。"
            : slots().every(({ project }) => caught.has(project.id)) ? " 这一批已抓完，可以换一批玩偶。"
              : " 点「我的玩偶」里的栏目即可前往。");
      } else {
        status.textContent = "这次抓空了。把抓爪对准玩偶，再试一次！";
      }
    }, reducedMotion ? 150 : 1750);
    glass.classList.toggle("has-catch", Boolean(project));
    glass.classList.add("is-grabbing");
    syncControls();
  }

  function move(key) {
    if (grabButton.getAttribute("aria-disabled") === "true") return;
    if (key === "ArrowUp" || key === "ArrowDown") aim(x, key === "ArrowUp" ? 0 : 1);
    else aim(x + (key === "ArrowLeft" ? -10 : 10), row);
  }

  moveButtons.forEach(button => button.addEventListener("click", () => move(button.dataset.clawMove)));
  grabButton.addEventListener("click", grab);
  nextButton.addEventListener("click", () => {
    trayIndex = (trayIndex + 1) % Math.ceil(projects.length / traySize);
    render();
    aim(50, 0);
  });
  resetButton.addEventListener("click", () => {
    caught.clear();
    trayIndex = 0;
    render();
    aim(50, 0);
    grabButton.focus();
  });

  document.addEventListener("keydown", event => {
    if (currentView !== "claw-machine" || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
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
    const learning = [...projectsById.values()].filter(project => !project.parent_id
      && project.id !== "games" && project.id !== "claw-machine");
    const current = JSON.stringify(learning.map(({ id, name_zh, name_en }) => [id, name_zh, name_en]));
    if (current !== signature) {
      stop();
      signature = current;
      projects = learning.map((project, index) => ({
        ...project, animal: plushByProject.get(project.id) || animals[index % animals.length]
      }));
      for (const id of caught) if (!projects.some(project => project.id === id)) caught.delete(id);
      trayIndex = 0;
      render();
      aim(50, 0);
    }
    cabinet.dataset.empty = String(projects.length === 0);
    if (!projects.length) status.textContent = "当前没有可抓取的学习栏目。";
  }

  return { init, stop };
})();

function initClawMachine() { clawMachine.init(); }
function stopClawMachine() { clawMachine.stop(); }
