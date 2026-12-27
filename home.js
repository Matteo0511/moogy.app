// Motion of the start page. Without this file the page still shows everything.
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const one = (selector, root = document) => root.querySelector(selector);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const deck = JSON.parse(one("#deck").textContent);
const glow = { common: "#c9cede", rare: "#4fb8ff", epic: "#9b6bff", legendary: "#ffd54a" };
const picture = (card) => `/pictures/card-${card.id}.avif`;
const EASE = "cubic-bezier(.17, .17, .3, 1)";

/** Moves an element and leaves it where it ends up. */
async function move(element, frames, ms, easing = EASE) {
  const animation = element.animate(frames, { duration: calm ? 0 : ms, easing, fill: "forwards" });
  await animation.finished;
  animation.commitStyles();
  animation.cancel();
}

/** A random card that is not in `taken`. */
function draw(taken) {
  const free = deck.filter((card) => !taken.includes(card.id));
  return free[Math.floor(Math.random() * free.length)];
}

async function show(image, card) {
  image.src = picture(card);
  await image.decode().catch(() => {});
}

// Scroll: every [data-scroll="from to"] gets --p from 0 to 1 while its top edge travels between these
// two heights of the window. The value glides after the finger instead of jumping.
const tracks = all("[data-scroll]").map((element) => {
  const [from, to] = element.dataset.scroll.split(" ").map(Number);
  return { element, from, to, now: null };
});
const header = one("body > header");
let gliding = false;
function glide() {
  let moving = false;
  for (const track of tracks) {
    const top = track.element.getBoundingClientRect().top / innerHeight;
    const goal = Math.min(1, Math.max(0, (track.from - top) / (track.from - track.to)));
    track.now = track.now === null ? goal : track.now + (goal - track.now) * 0.14;
    if (Math.abs(goal - track.now) < 0.001) track.now = goal;
    else moving = true;
    track.element.style.setProperty("--p", track.now.toFixed(4));
  }
  gliding = moving;
  if (moving) requestAnimationFrame(glide);
}
function scrolled() {
  header.classList.toggle("night", scrollY > 40);
  if (!calm && !gliding) {
    gliding = true;
    requestAnimationFrame(glide);
  }
}
addEventListener("scroll", scrolled, { passive: true });
addEventListener("resize", scrolled);
scrolled();

// Things below the window wait and rise when they come into view.
if (!calm) {
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.remove("waiting");
      seen.unobserve(target);
    }
  }, { rootMargin: "0px 0px -12% 0px" });
  for (const element of all(".rise")) {
    if (element.getBoundingClientRect().top < innerHeight) continue;
    element.classList.add("waiting");
    seen.observe(element);
  }
}

// Sections out of view stand still, so the visible one gets the whole frame.
const inView = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) target.classList.toggle("away", !isIntersecting);
}, { rootMargin: "80px" });
for (const section of all("main > section")) inView.observe(section);

/** Repeats `play` while `root` is in view. `rest` ends early when `button` is tapped. */
function scene(root, play, button) {
  let visible = false;
  let running = false;
  let tapped = () => {};
  button?.addEventListener("click", () => tapped());
  const rest = (ms) => {
    const tap = new Promise((done) => { tapped = done; });
    return calm ? tap : Promise.race([wait(ms), tap]);
  };
  new IntersectionObserver(async ([entry]) => {
    visible = entry.isIntersecting;
    if (!visible || running || (calm && !button)) return;
    running = true;
    while (visible) await play(rest);
    running = false;
  }, { threshold: 0.3 }).observe(root);
}

const press = (dot) => dot.animate([
  { opacity: 0, transform: "scale(1.7)" },
  { opacity: 1, transform: "scale(1)", offset: 0.45 },
  { opacity: 1, transform: "scale(.78)", offset: 0.6 },
  { opacity: 0, transform: "scale(1.9)" },
], { duration: 900, easing: "ease-out" }).finished;

// iPhone: walks through the app, with a tap where the button is.
const phone = one(".phone");
const screens = all("img", phone);
const buttons = ["40%", "91%", null, "92.5%"];
let screen = 0;
scene(phone, async (rest) => {
  await rest(2100);
  if (buttons[screen]) {
    const dot = one(".tap", phone);
    dot.style.top = buttons[screen];
    await Promise.race([press(dot), wait(1000)]);
  }
  screens[screen].classList.remove("on");
  screen = (screen + 1) % screens.length;
  screens[screen].classList.add("on");
});

// Gym: one tap, you walk through the door, and three hours start to run.
const gym = one("#gym");
const checkIn = one("button", gym);
const [outside, inside, timer, clock] = [".outside", ".inside", ".timer", ".timer b"].map((it) => one(it, gym));
outside.style.transformOrigin = "43% 78%";
scene(gym, async (rest) => {
  await rest(1500);
  if (!calm) await Promise.race([press(one(".tap", checkIn)), wait(700)]);
  checkIn.disabled = true;
  let left = 3 * 60 * 60;
  const tick = () => {
    left -= 1;
    clock.textContent = [left / 3600, (left / 60) % 60, left % 60].map((part, i) => String(Math.floor(part)).padStart(i ? 2 : 1, "0")).join(":");
  };
  clock.textContent = "3:00:00";
  const ticking = setInterval(tick, 1000);
  move(checkIn, { opacity: 0, transform: "scale(.94)" }, 300);
  move(timer, { opacity: 1 }, 600);
  inside.animate([{ transform: "scale(1.25)" }, { transform: "none" }], { duration: calm ? 0 : 1300, easing: EASE });
  await move(outside, { opacity: 0, transform: "scale(3.2)" }, 1100, "cubic-bezier(.6, 0, .4, 1)");
  await wait(6000);
  clearInterval(ticking);
  move(timer, { opacity: 0 }, 300);
  await move(outside, { opacity: 1, transform: "scale(1)" }, 900);
  await move(checkIn, { opacity: 1, transform: "none" }, 300);
  checkIn.disabled = false;
}, checkIn);

// Chest: shakes, opens in five pictures, and the glow climbs up to the rarity of the card.
const chest = one("#chest");
const frames = all(":scope > img", chest);
const [light, card, front] = [".glow", ".card", ".front"].map((it) => one(it, chest));
const found = one("#found");
const frame = (index) => frames.forEach((it, i) => it.classList.toggle("on", i === index));
let next = deck[0];
scene(chest, async (rest) => {
  await rest(1500);
  await show(front, next);
  const climb = Object.keys(glow).slice(0, Object.keys(glow).indexOf(next.rarity) + 1);
  light.style.setProperty("--rarity", glow.common);
  if (!calm) {
    await frames[0].animate(
      [0, -5, 5, -6, 6, -3, 0].map((turn) => ({ transform: `rotate(${turn}deg)` })), { duration: 520 }).finished;
  }
  move(light, { opacity: 0.5 }, 500);
  for (const index of [1, 2, 3, 4]) {
    frame(index);
    light.style.setProperty("--rarity", glow[climb[Math.min(index - 1, climb.length - 1)]]);
    if (!calm) await wait(85);
  }
  await move(card, [
    { opacity: 0, transform: "translateY(190px) scale(.2) rotateY(0deg)" },
    { opacity: 1, offset: 0.25 },
    { opacity: 1, transform: "translateY(0) scale(1) rotateY(0deg)" },
  ], 700);
  await move(card, { transform: "translateY(0) scale(1) rotateY(180deg)" }, 600, "cubic-bezier(.5, 0, .3, 1)");
  one("b", found).textContent = next.name;
  one("span", found).textContent = next.label;
  found.style.setProperty("--rarity", glow[next.rarity]);
  move(found, { opacity: 1 }, 350);
  move(frames[4], { opacity: 0.25 }, 350);
  await rest(3000);
  move(found, { opacity: 0 }, 250);
  move(light, { opacity: 0 }, 400);
  await move(card, { opacity: 0, transform: "translateY(-50px) scale(.9) rotateY(180deg)" }, 380);
  frames[4].style.opacity = "";
  for (const index of [3, 2, 1, 0]) {
    frame(index);
    if (!calm) await wait(60);
  }
  next = draw([next.id]);
}, chest);

// Duel: the cards take turns. Two hits, then a new card steps in.
const duel = one("#duel");
const sides = [
  { image: one(".me", duel), id: "cloud_dragon", to: 1, hits: 0 },
  { image: one(".foe", duel), id: "goblin_captain", to: -1, hits: 0 },
];
let turn = 0;
scene(duel, async () => {
  const attacker = sides[turn % 2];
  const target = sides[(turn + 1) % 2];
  turn += 1;
  await wait(650);
  const x = (percent) => `translateX(${percent * attacker.to}%)`;
  attacker.image.style.zIndex = 2;
  target.image.style.zIndex = 1;
  await move(attacker.image, { transform: `${x(-16)} rotate(${-6 * attacker.to}deg)` }, 260);
  await move(attacker.image, { transform: `${x(62)} rotate(${8 * attacker.to}deg)` }, 150, "ease-in");
  const effect = one(turn % 2 ? ".slash" : ".hit", duel);
  effect.style.left = attacker.to > 0 ? "calc(74% - 85px)" : "calc(26% - 85px)";
  effect.animate([
    { opacity: 0, transform: "scale(.4)" },
    { opacity: 1, transform: "scale(1.1)", offset: 0.3 },
    { opacity: 0, transform: "scale(1.3)" },
  ], { duration: 460, easing: "ease-out" });
  target.hits += 1;
  target.image.animate([0, 9, -7, 5, -3, 0].map((shift) => ({ transform: `translateX(${shift * attacker.to}px)` })), { duration: 380 });
  await move(attacker.image, { transform: "none" }, 420);
  if (target.hits < 2) return;
  target.hits = 0;
  await move(target.image, { opacity: 0, transform: `translateY(70%) rotate(${22 * attacker.to}deg)`, filter: "grayscale(1)" }, 520, "ease-in");
  const card = draw(sides.map((side) => side.id));
  target.id = card.id;
  await show(target.image, card);
  target.image.style.filter = "none";
  await move(target.image, [
    { opacity: 0, transform: `translateX(${70 * attacker.to}%)` },
    { opacity: 1, transform: "none" },
  ], 520);
});

// Card wall: every few seconds the cards swap one after the other. They lean towards the pointer.
const wall = one("#wall");
const slots = all(".slot", wall).map((slot) => ({ slot, id: /card-(\w+)\.avif/.exec(one("img", slot).src)[1] }));
scene(wall, async () => {
  await wait(2600);
  await Promise.all(slots.filter(({ slot }) => slot.offsetWidth).map(async (place, i) => {
    await wait(i * 130);
    const old = one("img", place.slot);
    const card = draw(slots.map((it) => it.id));
    place.id = card.id;
    const fresh = new Image();
    fresh.alt = card.name;
    await show(fresh, card);
    place.slot.append(fresh);
    old.animate({ opacity: [1, 0], filter: ["blur(0)", "blur(8px)"], translate: ["0 0", "0 -14px"] }, { duration: 420, easing: EASE, fill: "forwards" });
    await fresh.animate({ opacity: [0, 1], filter: ["blur(8px)", "blur(0)"], translate: ["0 14px", "0 0"] }, { duration: 620, easing: EASE }).finished;
    fresh.className = "on";
    old.remove();
  }));
});
if (!calm && matchMedia("(hover: hover)").matches) {
  for (const { slot } of slots) {
    slot.addEventListener("pointermove", (event) => {
      const box = slot.getBoundingClientRect();
      slot.style.setProperty("--ry", `${((event.clientX - box.left) / box.width - 0.5) * 26}deg`);
      slot.style.setProperty("--rx", `${(0.5 - (event.clientY - box.top) / box.height) * 22}deg`);
    });
    slot.addEventListener("pointerleave", () => {
      slot.style.removeProperty("--rx");
      slot.style.removeProperty("--ry");
    });
  }
}
