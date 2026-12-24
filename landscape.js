// iPhone home screen shell: lays the game out in landscape. Why: docs/decisions/iphone-home-screen-landscape.md
// Comments here stay in English: this file ships as is, and the build rejects Chinese comments in shipped scripts.
(function () {
  "use strict";
  var TEXT = {
    zh: {
      title: "手機橫著玩",
      step1: "把手機橫著拿。",
      step2: "畫面沒有滿版的話，從螢幕右上角往下滑，打開「直向鎖定」再橫拿。",
      start: "開始遊戲",
      test: "測試畫面",
    },
    en: {
      title: "Play sideways",
      step1: "Hold the phone sideways.",
      step2: "If the picture does not fill the screen, turn on Portrait Orientation Lock in Control Center.",
      start: "Start",
      test: "Test screen",
    },
    ja: {
      title: "横向きで遊ぶ",
      step1: "スマホを横向きに持ちます。",
      step2: "画面いっぱいに表示されない時は、「画面縦向きのロック」をオンにしてください。",
      start: "ゲームを始める",
      test: "画面テスト",
    },
  };

  /** Window size and device direction -> how to place the game. Pure; covered by landscape-shell.test.ts. */
  function layout(s) {
    if (s.width > s.height) return { mode: "plain", width: s.width, height: s.height, transform: "none" };
    if (s.landscape)
      return {
        mode: "forced",
        width: Math.max(s.screenWidth, s.screenHeight),
        height: Math.min(s.screenWidth, s.screenHeight),
        transform: "none",
      };
    return {
      mode: "rotated",
      width: s.height,
      height: s.width,
      transform: "translateX(" + s.width + "px) rotate(90deg)",
    };
  }
  if (typeof module === "object" && module.exports) {
    module.exports = { layout: layout };
    return;
  }

  var locale = "zh";
  try {
    var saved = JSON.parse(localStorage.getItem("meadowtide.settings") || "null");
    if (saved && TEXT[saved.locale]) locale = saved.locale;
  } catch (e) {
    // No readable settings: keep Chinese.
  }
  var text = TEXT[locale];
  var $ = function (id) {
    return document.getElementById(id);
  };
  var root = document.documentElement;
  var meta = document.querySelector('meta[name="viewport"]');
  var portraitMeta = meta.content;
  var stage = $("stage");
  var frame = $("game");
  var card = $("card");

  // iOS closes a page that uses too much memory without any error, then reloads it. Keep the last known
  // stage so the card can show it. "pagehide" runs on a normal exit but not when the page is killed.
  var RUN_KEY = "meadowtide.iphoneLastRun";
  var run = null;
  function saveRun() {
    try {
      if (run) localStorage.setItem(RUN_KEY, JSON.stringify(run));
    } catch (e) {
      // Storage full or blocked: the record is only a diagnostic.
    }
  }
  function describe(r) {
    if (!r) return "";
    var os = (/OS (\d+(?:_\d+)*)/.exec(navigator.userAgent) || [])[1] || "?";
    return (
      "last " + r.stage + " " + r.percent + " " + Math.round((r.at - r.from) / 1000) + "s " +
      (r.left ? "left" : r.hidden ? "background" : "killed") + " x" + r.count + (r.error ? " [" + r.error + "]" : "") + " / iOS " + os + "\n" +
      Object.keys(r.notes || {}).map(function (key) { return key + " " + r.notes[key] + "\n"; }).join("")
    );
  }
  var previous = null;
  try {
    previous = JSON.parse(localStorage.getItem(RUN_KEY) || "null");
  } catch (e) {
    // Unreadable record: ignore it.
  }
  var lastRun = describe(previous);
  function startRun() {
    var now = Date.now();
    run = { stage: "start", percent: "-", from: now, at: now, left: false, error: "", notes: {}, count: ((previous && previous.count) || 0) + 1 };
    saveRun();
    setInterval(watchRun, 500);
  }
  function noteError(message) {
    if (!run || run.error) return;
    run.error = String(message).slice(0, 120);
    saveRun();
  }
  function watchRun() {
    var child = frame.contentWindow;
    try {
      if (child && !child.__mtWatched && child.document.body) {
        child.__mtWatched = true;
        child.addEventListener("error", function (event) {
          if (event.message) noteError(event.message);
        });
        child.addEventListener("unhandledrejection", function (event) {
          noteError((event.reason && event.reason.message) || event.reason);
        });
        child.document.addEventListener("webglcontextlost", function () {
          noteError("webglcontextlost");
        }, true);
      }
      var percent = child.document.getElementById("bootPercent");
      if (percent) run.percent = percent.textContent;
    } catch (e) {
      noteError(e.message);
    }
    run.at = Date.now();
    saveRun();
  }
  window.__mtRunStage = function (name) {
    if (!run) return;
    run.stage = name;
    run.at = Date.now();
    saveRun();
  };
  // One line per key that later stages do not overwrite: how the opening movie went, which character failed.
  window.__mtRunNote = function (key, text) {
    if (!run) return;
    if (text) run.notes[key] = String(text).slice(0, 80);
    else delete run.notes[key];
    saveRun();
  };
  window.addEventListener("pagehide", function () {
    if (run) run.left = true;
    saveRun();
  });
  window.addEventListener("pageshow", function () {
    if (run) run.left = false;
  });
  document.addEventListener("visibilitychange", function () {
    if (run) run.hidden = document.hidden;
    saveRun();
  });

  // ?upright=1 previews the turned layout in a tall desktop window.
  var forceUpright = /[?&]upright=1/.test(location.search);
  function isLandscape() {
    if (forceUpright) return false;
    if (Math.abs(window.orientation || 0) === 90) return true;
    var o = window.screen.orientation;
    return !!(o && o.type && o.type.indexOf("landscape") === 0);
  }

  function apply() {
    var landscape = isLandscape();
    var box = layout({
      width: root.clientWidth,
      height: root.clientHeight,
      screenWidth: screen.width,
      screenHeight: screen.height,
      landscape: landscape,
    });
    // Upright: let iOS keep clear of the notch, or the game would pad the wrong side.
    var content = box.mode === "rotated" ? portraitMeta : portraitMeta + ", viewport-fit=cover";
    if (box.mode === "forced") content = content.replace("width=device-width", "width=" + box.width);
    if (meta.content !== content) meta.content = content;
    stage.style.width = box.width + "px";
    stage.style.height = box.height + "px";
    stage.style.transform = box.transform;
    $("info").textContent = lastRun + [
      box.mode,
      root.clientWidth + "x" + root.clientHeight,
      "i" + window.innerWidth + "x" + window.innerHeight,
      "s" + screen.width + "x" + screen.height,
      "o" + (window.orientation === undefined ? "-" : window.orientation),
    ].join(" / ");
    window.scrollTo(0, 0);
  }

  // iOS delivers sizes late after a turn, so look again a few times.
  function refit() {
    apply();
    [150, 400, 900, 1600].forEach(function (ms) {
      setTimeout(apply, ms);
    });
  }
  ["resize", "orientationchange", "pageshow"].forEach(function (name) {
    window.addEventListener(name, refit);
  });

  function open(page) {
    card.hidden = true;
    frame.src = page;
    frame.addEventListener("load", function () {
      if (frame.contentWindow) frame.contentWindow.focus();
    });
  }
  ["title", "step1", "step2", "start", "test"].forEach(function (id) {
    $(id).textContent = text[id];
  });
  $("start").addEventListener("click", function () {
    startRun();
    open("index.html" + location.search);
  });
  $("test").addEventListener("click", function () {
    open("landscape-test.html");
  });
  card.hidden = false;
  refit();
})();
