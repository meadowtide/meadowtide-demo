// iPhone home screen shell: lays the game out in landscape. Why: docs/decisions/iphone-home-screen-landscape.md
// Comments here stay in English: this file ships as is, and the build rejects Chinese comments in shipped scripts.
(function () {
  "use strict";
  var TEXT = {
    zh: {
      title: "手機橫著玩",
      step1: "從螢幕右上角往下滑，打開「直向鎖定」。",
      step2: "手機橫著拿，頂端朝左。",
      start: "開始遊戲",
      test: "測試畫面",
    },
    en: {
      title: "Play sideways",
      step1: "Swipe down from the top right corner and turn on Portrait Orientation Lock.",
      step2: "Hold the phone sideways, top edge to the left.",
      start: "Start",
      test: "Test screen",
    },
    ja: {
      title: "横向きで遊ぶ",
      step1: "画面右上から下にスワイプし、「画面縦向きのロック」をオンにします。",
      step2: "スマホの上側を左にして、横向きに持ちます。",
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
    $("info").textContent = [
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
    open("index.html" + location.search);
  });
  $("test").addEventListener("click", function () {
    open("landscape-test.html");
  });
  card.hidden = false;
  refit();
})();
