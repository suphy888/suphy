(function () {
  "use strict";

  var data = window.HANZI_DATA;
  window.HANZI_LIBRARY = {
    mediaBase: "https://pub-a886d783a3d846509b925a6f46147540.r2.dev/",
    entries: new Map(data.entries),
    groups: data.groups,
    tree: data.tree
  };
})();
