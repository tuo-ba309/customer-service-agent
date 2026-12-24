// 精简版 dfn.js：点击术语（<dfn> 或带 data-dfn-type 的标题）弹出释义/交叉引用面板
// 删掉了原版的多页版支持、跨规范链接、sessionStorage 状态恢复和复杂标题格式化
'use strict';

(function () {
  var dfnMap = null;
  var dfnPanel = null;

  function closePanel() {
    if (dfnPanel) {
      dfnPanel.remove();
      dfnPanel = null;
    }
  }

  function loadRefs() {
    if (dfnMap) return Promise.resolve(dfnMap);
    if (window.DFN_XREFS) {
      dfnMap = window.DFN_XREFS;
      return Promise.resolve(dfnMap);
    }
    return fetch('./xrefs.json')
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (data) { dfnMap = data || {}; return dfnMap; })
      .catch(function () { dfnMap = {}; return dfnMap; });
  }

  function createPanel(node) {
    var id = node.id || (node.parentNode && node.parentNode.id) || '';
    var panel = document.createElement('div');
    panel.className = 'dfn-panel on';
    panel.dataset.id = id;

    var tip = document.createElement('p');
    tip.textContent = node.dataset.definition || node.textContent.trim();
    panel.appendChild(tip);

    var refs = document.createElement('p');
    refs.textContent = '加载引用中…';
    panel.appendChild(refs);

    loadRefs().then(function (map) {
      var links = id && map[id];
      if (links && links.length) {
        refs.textContent = '引用位置：';
        var ul = document.createElement('ul');
        links.forEach(function (href) {
          var li = document.createElement('li');
          var a = document.createElement('a');
          a.href = href;
          a.textContent = href;
          li.appendChild(a);
          ul.appendChild(li);
        });
        panel.appendChild(ul);
      } else {
        refs.textContent = '暂无交叉引用。';
      }
    });

    return panel;
  }

  function handleClick(event) {
    if (event.button !== 0) return;
    var node = event.target.closest(
      'dfn, h2[data-dfn-type], h3[data-dfn-type], h4[data-dfn-type], h5[data-dfn-type], h6[data-dfn-type]'
    );
    var inPanel = dfnPanel && event.target.closest('.dfn-panel');
    if (inPanel) return;
    closePanel();
    if (!node) return;
    dfnPanel = createPanel(node);
    node.appendChild(dfnPanel);
  }

  document.addEventListener('click', handleClick);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closePanel();
  });
})();
