(function () {
  "use strict";

  var data = window.HANZI_DATA;
  window.HANZI_LIBRARY = {
    mediaBase: "/media/",
    entries: new Map(data.entries),
    groups: data.groups,
    tree: data.tree
  };
})();
