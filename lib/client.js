
    window.__ModuleLoader__.load({
  id: 'dsh-skill-scope',
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;

    var MENU_ID = 'skill-scope.open';
    var ENDPOINT = '/skill-scope';
    var Z_INDEX = '2147483000';
    var SEP = String.fromCharCode(92);
    var NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
    var MAX_NAME_CHARS = 64;
    var MAX_BODY_CHARS = 40000;

    var TEMPLATE = [
      '---',
      'name: my-skill',
      'description: 一句话说明这个技能做什么、什么情况下使用',
      '---',
      '',
      '# 说明',
      '',
      '- 这个工作区专属的做法/约定',
      ''
    ].join('\n');

    var STYLE = [
      ':host { all: initial; }',
      '* { box-sizing: border-box; }',
      '.backdrop {',
      '  position: fixed; inset: 0;',
      '  background: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, 0.38));',
      '  animation: ws-skills-fade 0.12s ease-out;',
      '}',
      '.panel {',
      '  position: fixed; inset: 0; margin: auto;',
      '  width: min(920px, 92vw); height: min(78vh, 780px);',
      '  display: flex; flex-direction: column;',
      '  background: var(--dsw-alias-bg-layer-1, #ffffff);',
      '  color: var(--dsw-alias-label-primary, #1b1b1b);',
      '  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.1));',
      '  border-radius: var(--dsw-radius-panel, 16px);',
      '  box-shadow: var(--dsw-shadow-lv3, 0 18px 60px rgba(0, 0, 0, 0.28));',
      '  font-family: var(--dsw-font-family, ui-sans-serif, system-ui, sans-serif);',
      '  font-size: 13px; line-height: 1.5;',
      '  overflow: hidden;',
      '  animation: ws-skills-pop 0.16s ease-out;',
      '}',
      'header {',
      '  display: flex; align-items: flex-start; gap: 16px;',
      '  padding: 18px 20px 12px;',
      '  border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.06));',
      '}',
      '.titles { min-width: 0; flex: 1; }',
      'h2 {',
      '  margin: 0; font-size: 15px; font-weight: 600; letter-spacing: 0.01em;',
      '  display: flex; align-items: center; gap: 8px;',
      '}',
      'h2 .dot {',
      '  width: 7px; height: 7px; border-radius: 50%;',
      '  background: var(--dsw-alias-brand-primary, #3b82f6);',
      '  flex: none;',
      '}',
      '.path {',
      '  margin: 6px 0 0; font-size: 12px;',
      '  color: var(--dsw-alias-label-tertiary, rgba(0, 0, 0, 0.45));',
      '  font-family: var(--dsw-font-markdown-code-font-family, ui-monospace, SFMono-Regular, monospace);',
      '  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;',
      '}',
      '.close {',
      '  flex: none; width: 28px; height: 28px; border-radius: 8px;',
      '  border: 1px solid transparent; background: transparent;',
      '  color: var(--dsw-alias-label-secondary, rgba(0, 0, 0, 0.6));',
      '  font-size: 18px; line-height: 1; cursor: pointer;',
      '}',
      '.close:hover {',
      '  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.06));',
      '  color: var(--dsw-alias-label-primary, #1b1b1b);',
      '}',
      '.chips {',
      '  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;',
      '  padding: 10px 20px 0;',
      '}',
      '.chip {',
      '  font-size: 11.5px; padding: 2px 8px; border-radius: 999px;',
      '  background: var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, 0.04));',
      '  color: var(--dsw-alias-label-secondary, rgba(0, 0, 0, 0.6));',
      '  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.05));',
      '}',
      '.chip.muted { color: var(--dsw-alias-label-tertiary, rgba(0, 0, 0, 0.4)); background: transparent; }',
      '.searchbar { padding: 12px 20px 8px; }',
      'input[type="search"] {',
      '  width: 100%; height: 32px; padding: 0 12px;',
      '  border-radius: 10px;',
      '  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.12));',
      '  background: var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, 0.02));',
      '  color: inherit; font: inherit; outline: none;',
      '}',
      'input[type="search"]:focus {',
      '  border-color: var(--dsw-alias-brand-primary, #3b82f6);',
      '  background: var(--dsw-alias-bg-layer-1, #ffffff);',
      '}',
      '.list {',
      '  flex: 1; overflow: auto; padding: 6px 20px 18px;',
      '  display: flex; flex-direction: column; gap: 10px;',
      '  scrollbar-width: thin;',
      '}',
      '.card {',
      '  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.07));',
      '  border-radius: var(--dsw-radius-lg, 12px);',
      '  background: var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, 0.015));',
      '  padding: 12px 14px;',
      '}',
      '.card:hover { border-color: var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.12)); }',
      '.card:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #3b82f6); outline-offset: 1px; }',
      '.card.off { opacity: 0.72; }',
      '.cardfoot { display: flex; align-items: center; gap: 10px; margin-top: 10px; }',
      '.name {',
      '  font-size: 13px; font-weight: 600;',
      '  font-family: var(--dsw-font-markdown-code-font-family, ui-monospace, SFMono-Regular, monospace);',
      '}',
      '.badge {',
      '  font-size: 11px; padding: 1px 7px; border-radius: 999px; flex: none;',
      '  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.1));',
      '  color: var(--dsw-alias-label-secondary, rgba(0, 0, 0, 0.6));',
      '}',
      '.badge.project {',
      '  color: var(--dsw-alias-brand-primary, #3b82f6);',
      '  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #3b82f6) 35%, transparent);',
      '  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #3b82f6) 8%, transparent);',
      '}',
      '.badge.off {',
      '  color: var(--dsw-alias-state-warn-primary, #b45309);',
      '  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #b45309) 40%, transparent);',
      '}',
      '.row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }',
      '.desc { margin: 6px 0 0; color: var(--dsw-alias-label-secondary, rgba(0, 0, 0, 0.62)); }',
      '.when { margin: 6px 0 0; font-size: 12px; color: var(--dsw-alias-label-tertiary, rgba(0, 0, 0, 0.45)); }',
      '.file {',
      '  flex: 1; min-width: 0; font-size: 11px;',
      '  color: var(--dsw-alias-label-tertiary, rgba(0, 0, 0, 0.4));',
      '  font-family: var(--dsw-font-markdown-code-font-family, ui-monospace, SFMono-Regular, monospace);',
      '  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; direction: rtl; text-align: left;',
      '}',
      '.more {',
      '  flex: none; width: 26px; height: 26px; border-radius: 8px; cursor: pointer;',
      '  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.12));',
      '  background: transparent; color: var(--dsw-alias-label-secondary, rgba(0, 0, 0, 0.6));',
      '  font: inherit; font-size: 14px; line-height: 1;',
      '}',
      '.more:hover, .more[aria-expanded="true"] {',
      '  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.06));',
      '  color: var(--dsw-alias-label-primary, #1b1b1b);',
      '}',
      '.menu {',
      '  position: fixed; z-index: 5; min-width: 240px; padding: 6px;',
      '  border-radius: 12px;',
      '  background: var(--dsw-alias-bg-layer-1, #ffffff);',
      '  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.1));',
      '  box-shadow: var(--dsw-shadow-lv3, 0 18px 60px rgba(0, 0, 0, 0.28));',
      '  animation: ws-skills-fade 0.1s ease-out;',
      '}',
      '.menu .mi {',
      '  display: flex; align-items: center; gap: 8px; width: 100%; height: 30px;',
      '  padding: 0 8px; border: none; border-radius: 7px; background: transparent;',
      '  color: inherit; font: inherit; font-size: 12.5px; text-align: left; cursor: pointer;',
      '}',
      '.menu .mi:hover, .menu .mi:focus-visible {',
      '  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.06)); outline: none;',
      '}',
      '.menu .mi .tick { flex: none; width: 14px; color: var(--dsw-alias-brand-primary, #3b82f6); }',
      '.menu .mi .sub {',
      '  margin-left: auto; padding-left: 10px; font-size: 11px;',
      '  color: var(--dsw-alias-label-tertiary, rgba(0, 0, 0, 0.42));',
      '}',
      '.menu .mi.danger { color: var(--dsw-alias-state-error-primary, #dc2626); }',
      '.menu .sep { height: 1px; margin: 4px 6px; background: var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.07)); }',
      '.dialog {',
      '  position: fixed; inset: 0; z-index: 6;',
      '  display: flex; align-items: center; justify-content: center;',
      '  background: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, 0.38));',
      '  animation: ws-skills-fade 0.12s ease-out;',
      '}',
      '.dialog .box {',
      '  width: min(560px, 88vw); max-height: 82vh; overflow: auto;',
      '  padding: 18px 20px 16px; border-radius: 14px;',
      '  background: var(--dsw-alias-bg-layer-1, #ffffff);',
      '  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.1));',
      '  box-shadow: var(--dsw-shadow-lv3, 0 18px 60px rgba(0, 0, 0, 0.28));',
      '}',
      '.dialog h3 { margin: 0 0 8px; font-size: 13.5px; font-weight: 600; }',
      '.dialog p { margin: 0 0 10px; font-size: 12.5px; color: var(--dsw-alias-label-secondary, rgba(0, 0, 0, 0.62)); }',
      '.dialog .err { color: var(--dsw-alias-state-error-primary, #dc2626); }',
      '.pathbox {',
      '  margin: 0 0 12px; padding: 10px 12px; border-radius: 8px;',
      '  font-size: 11.5px; line-height: 1.6;',
      '  font-family: var(--dsw-font-markdown-code-font-family, ui-monospace, SFMono-Regular, monospace);',
      '  background: var(--dsw-alias-markdown-code-block, rgba(0, 0, 0, 0.045));',
      '  white-space: pre-wrap; word-break: break-all;',
      '}',
      '.targetlist { display: flex; flex-direction: column; gap: 6px; max-height: 210px; overflow: auto; margin-bottom: 10px; }',
      '.targetlist .target {',
      '  display: flex; flex-direction: column; gap: 3px; padding: 7px 9px; border-radius: 9px;',
      '  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.07));',
      '  background: transparent; color: inherit; font: inherit; font-size: 12.5px; text-align: left; cursor: pointer;',
      '}',
      '.targetlist .target[aria-checked="true"] {',
      '  border-color: var(--dsw-alias-brand-primary, #3b82f6);',
      '  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #3b82f6) 8%, transparent);',
      '}',
      '.targetlist .tp {',
      '  font-size: 11px; color: var(--dsw-alias-label-tertiary, rgba(0, 0, 0, 0.42));',
      '  font-family: var(--dsw-font-markdown-code-font-family, ui-monospace, SFMono-Regular, monospace);',
      '  word-break: break-all;',
      '}',
      '.hint { font-size: 11.5px; color: var(--dsw-alias-label-tertiary, rgba(0, 0, 0, 0.45)); }',
      '.manual { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; }',
      '.manual input {',
      '  width: 100%; height: 32px; padding: 0 10px; border-radius: 8px;',
      '  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.12));',
      '  background: var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, 0.02));',
      '  color: inherit; font: inherit; font-size: 12.5px; outline: none;',
      '}',
      '.manual input:focus { border-color: var(--dsw-alias-brand-primary, #3b82f6); }',
      'pre.body {',
      '  margin: 10px 0 0; padding: 12px; max-height: 320px; overflow: auto;',
      '  border-radius: 8px; font-size: 12px; line-height: 1.55;',
      '  font-family: var(--dsw-font-markdown-code-font-family, ui-monospace, SFMono-Regular, monospace);',
      '  background: var(--dsw-alias-markdown-code-block, rgba(0, 0, 0, 0.045));',
      '  white-space: pre-wrap; word-break: break-word;',
      '}',
      '.empty { padding: 28px 8px; text-align: center; color: var(--dsw-alias-label-secondary, rgba(0, 0, 0, 0.6)); }',
      '.empty h3 { margin: 0 0 8px; font-size: 13px; font-weight: 600; color: var(--dsw-alias-label-primary, #1b1b1b); }',
      '.empty p { margin: 0 0 14px; }',
      '.empty pre {',
      '  text-align: left; margin: 0 auto; max-width: 520px; padding: 12px;',
      '  border-radius: 8px; font-size: 12px;',
      '  font-family: var(--dsw-font-markdown-code-font-family, ui-monospace, SFMono-Regular, monospace);',
      '  background: var(--dsw-alias-markdown-code-block, rgba(0, 0, 0, 0.045));',
      '  color: var(--dsw-alias-label-secondary, rgba(0, 0, 0, 0.7));',
      '  white-space: pre-wrap;',
      '}',
      '.actions { display: flex; gap: 10px; justify-content: center; margin-top: 14px; }',
      'footer {',
      '  border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.06));',
      '  padding: 9px 20px; display: flex; gap: 12px; align-items: center;',
      '  font-size: 11.5px; color: var(--dsw-alias-label-tertiary, rgba(0, 0, 0, 0.42));',
      '}',
      'footer .grow { flex: 1; }',
      'kbd {',
      '  font-family: inherit; font-size: 11px; padding: 1px 5px; border-radius: 5px;',
      '  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.12));',
      '}',
      '.warn { color: var(--dsw-alias-state-warn-primary, #b45309); }',
      'button.primary {',
      '  flex: none; height: 30px; padding: 0 14px; border-radius: 8px; cursor: pointer;',
      '  border: 1px solid transparent; font: inherit; font-size: 12.5px; font-weight: 500;',
      '  color: #fff; background: var(--dsw-alias-brand-primary, #3b82f6);',
      '}',
      'button.primary:hover { filter: brightness(1.06); }',
      'button.primary[disabled] { opacity: 0.55; cursor: default; }',
      'button.primary.danger { background: var(--dsw-alias-state-error-primary, #dc2626); }',
      'button.ghost {',
      '  flex: none; height: 30px; padding: 0 12px; border-radius: 8px; cursor: pointer;',
      '  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.14));',
      '  background: transparent; color: inherit; font: inherit; font-size: 12.5px;',
      '}',
      'button.ghost:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.06)); }',
      'button.link {',
      '  flex: none; border: none; background: transparent; cursor: pointer;',
      '  color: var(--dsw-alias-link, #2563eb); font: inherit; font-size: 12px; padding: 2px 0;',
      '}',
      'button.link:hover { text-decoration: underline; }',
      'button.link.danger { color: var(--dsw-alias-state-error-primary, #dc2626); }',
      'button.link[disabled] { opacity: 0.5; cursor: default; text-decoration: none; }',
      '.addbtn, .importbtn, .refreshbtn {',
      '  flex: none; height: 28px; padding: 0 10px; border-radius: 8px; cursor: pointer;',
      '  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.12));',
      '  background: transparent; color: var(--dsw-alias-label-secondary, rgba(0, 0, 0, 0.6));',
      '  font: inherit; font-size: 12px;',
      '}',
      '.acts { display: flex; align-items: center; gap: 4px; }',
      '.addbtn[disabled], .importbtn[disabled], .refreshbtn[disabled] { opacity: 0.5; cursor: default; }',
      '.addbtn:hover, .importbtn:hover, .refreshbtn:hover {',
      '  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.06));',
      '  color: var(--dsw-alias-label-primary, #1b1b1b);',
      '}',
      '.form {',
      '  display: flex; flex-direction: column; gap: 10px; padding: 14px 16px 16px;',
      '  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.07));',
      '  border-radius: 12px; background: var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, 0.015));',
      '}',
      '.form h3 { margin: 0 0 2px; font-size: 13px; font-weight: 600; }',
      '.form .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }',
      '.form label { display: flex; flex-direction: column; gap: 4px; font-size: 11.5px; color: var(--dsw-alias-label-tertiary, rgba(0, 0, 0, 0.5)); }',
      '.form input, .form textarea, .form select {',
      '  width: 100%; padding: 7px 10px; border-radius: 8px; font: inherit; font-size: 12.5px;',
      '  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.12));',
      '  background: var(--dsw-alias-bg-layer-1, #fff); color: inherit; outline: none;',
      '}',
      '.form input:focus, .form textarea:focus, .form select:focus { border-color: var(--dsw-alias-brand-primary, #3b82f6); }',
      '.form textarea {',
      '  min-height: 150px; resize: vertical; line-height: 1.55;',
      '  font-family: var(--dsw-font-markdown-code-font-family, ui-monospace, SFMono-Regular, monospace);',
      '}',
      '.form .hint { font-size: 11px; color: var(--dsw-alias-label-tertiary, rgba(0, 0, 0, 0.4)); }',
      '.form .err { font-size: 12px; color: var(--dsw-alias-state-error-primary, #dc2626); min-height: 16px; }',
      '.form .buttons { display: flex; gap: 8px; justify-content: flex-end; }',
      '.form .note {',
      '  margin: 0 0 10px;',
      '  padding: 8px 10px;',
      '  border-radius: 8px;',
      '  font-size: 11.5px;',
      '  line-height: 1.6;',
      '  color: var(--dsw-alias-label-secondary, rgba(0, 0, 0, 0.62));',
      '  background: var(--dsw-alias-surface-l2, rgba(0, 0, 0, 0.035));',
      '}',
      '.form .note b { font-weight: 600; color: var(--dsw-alias-label-primary, rgba(0, 0, 0, 0.86)); }',
      '.form .note.warn { color: var(--dsw-alias-state-warning-primary, #b45309); }',
      '.form .dest {',
      '  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;',
      '  font-size: 10.5px;',
      '  line-height: 1.5;',
      '  word-break: break-all;',
      '  color: var(--dsw-alias-label-tertiary, rgba(0, 0, 0, 0.45));',
      '}',
      '.form .hint.bad { color: var(--dsw-alias-state-error-primary, #dc2626); }',
      '.form label.check {',
      '  flex-direction: row; align-items: center; gap: 7px; font-size: 12px;',
      '  color: var(--dsw-alias-label-secondary, rgba(0, 0, 0, 0.66));',
      '}',
      '.form label.check input { width: auto; height: auto; padding: 0; margin: 0; }',
      '.form .src {',
      '  font-family: var(--dsw-font-markdown-code-font-family, ui-monospace, SFMono-Regular, monospace);',
      '  font-size: 11.5px;',
      '}',
      '@keyframes skill-card-flash { from { box-shadow: 0 0 0 2px var(--dsw-alias-brand-primary, #3b82f6); } to { box-shadow: 0 0 0 2px rgba(59, 130, 246, 0); } }',
      '.card.flash { animation: skill-card-flash 1.5s ease-out 1; }',
      '.notice { font-size: 11.5px; color: var(--dsw-alias-state-success-primary, #15803d); }',
      '.notice.err { color: var(--dsw-alias-state-error-primary, #dc2626); }',
      '@keyframes ws-skills-fade { from { opacity: 0; } to { opacity: 1; } }',
      '@keyframes ws-skills-pop {',
      '  from { opacity: 0; transform: translateY(6px) scale(0.995); }',
      '  to { opacity: 1; transform: none; }',
      '}',
      '@media (prefers-reduced-motion: reduce) {',
      '  .panel, .backdrop, .menu, .dialog { animation: none; }',
      '}'
    ].join('\n');


    var view = null;

    function el(tag, className, text) {
      var node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined && text !== null) node.textContent = text;
      return node;
    }

    function styleText() {
      return STYLE;
    }

    function ensureView() {
      if (view !== null) return view;
      var host = el('div');
      host.style.cssText = 'position:fixed;inset:0;z-index:' + Z_INDEX + ';';
      host.style.display = 'none';
      var shadow = host.attachShadow({ mode: 'open' });
      var style = el('style');
      style.textContent = styleText();
      var backdrop = el('div', 'backdrop');
      var panel = el('section', 'panel');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-label', '工作区技能作用域');

      var header = el('header');
      var titles = el('div', 'titles');
      var h2 = el('h2');
      h2.appendChild(el('span', 'dot'));
      var h2text = el('span', null, '技能作用域');
      h2.appendChild(h2text);
      var path = el('p', 'path');
      titles.appendChild(h2);
      titles.appendChild(path);
      var close = el('button', 'close', '×');
      close.setAttribute('aria-label', '关闭');
      close.type = 'button';
      var importBtn = el('button', 'importbtn', '导入技能');
      importBtn.type = 'button';
      importBtn.title = '把一个已有的技能目录或 .md 文件复制进这个工作区的技能根';
      var addBtn = el('button', 'addbtn', '新建技能');
      addBtn.type = 'button';
      addBtn.title = '在这个工作区的技能根里新建一个技能';
      var refreshBtn = el('button', 'refreshbtn', '刷新');
      refreshBtn.type = 'button';
      refreshBtn.title = '重新读取磁盘上的技能文件（面板不会自动跟随外部改动）';
      var acts = el('div', 'acts');
      acts.appendChild(refreshBtn);
      acts.appendChild(importBtn);
      acts.appendChild(addBtn);
      header.appendChild(titles);
      header.appendChild(acts);
      header.appendChild(close);

      var chips = el('div', 'chips');
      var searchbar = el('div', 'searchbar');
      var search = el('input');
      search.type = 'search';
      search.placeholder = '筛选技能名、说明、何时使用或正文…';
      search.setAttribute('aria-label', '筛选技能');
      searchbar.appendChild(search);
      var list = el('div', 'list');
      var footer = el('footer');
      var footLeft = el('span', null, '项目技能优先于全局技能；同名时低优先级被覆盖');
      var grow = el('span', 'grow');
      var footRight = el('span');
      footRight.appendChild(el('kbd', null, 'Esc'));
      footRight.appendChild(document.createTextNode(' 关闭'));
      var notice = el('span', 'notice');
      footer.appendChild(footLeft);
      footer.appendChild(notice);
      footer.appendChild(grow);
      footer.appendChild(footRight);

      panel.appendChild(header);
      panel.appendChild(chips);
      panel.appendChild(searchbar);
      panel.appendChild(list);
      panel.appendChild(footer);
      shadow.appendChild(style);
      shadow.appendChild(backdrop);
      shadow.appendChild(panel);
      document.body.appendChild(host);

      view = {
        host: host,
        shadow: shadow,
        panel: panel,
        backdrop: backdrop,
        title: h2text,
        path: path,
        chips: chips,
        search: search,
        list: list,
        footLeft: footLeft,
        close: close,
        data: null,
        workspacePath: '',
        cards: [],
        notice: notice,
        addBtn: addBtn,
        importBtn: importBtn,
        refreshBtn: refreshBtn,
        form: null,
        noticeTimer: 0,
        restore: null,
        menu: null,
        menuTrigger: null,
        dialog: null,
        dialogRestore: null
      };

      close.addEventListener('click', hide);
      addBtn.addEventListener('click', function () { openForm(''); });
      importBtn.addEventListener('click', function () { openImport(); });
      refreshBtn.addEventListener('click', function () { refresh(); });
      backdrop.addEventListener('click', function () {
        if (view.menu) { closeMenu(); return; }
        if (view.dialog) { closeDialog(); return; }
        hide();
      });
      search.addEventListener('input', applyFilter);
      view.onKey = function (event) {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        if (view.menu) { closeMenu(true); return; }
        if (view.dialog) { closeDialog(); return; }
        if (view.form) { render(view.data); return; }
        hide();
      };
      return view;
    }

    function applyFilter() {
      if (view === null) return;
      var query = view.search.value.trim().toLowerCase();
      for (var i = 0; i < view.cards.length; i += 1) {
        var card = view.cards[i];
        var hit = query === '' || card.haystack.indexOf(query) !== -1;
        card.root.style.display = hit ? '' : 'none';
      }
    }

    function hide() {
      if (view === null || view.host.style.display === 'none') return;
      closeMenu();
      closeDialog();
      view.host.style.display = 'none';
      view.search.value = '';
      applyFilter();
      document.removeEventListener('keydown', view.onKey, true);
      var restore = view.restore;
      view.restore = null;
      if (restore && typeof restore.focus === 'function') {
        try { restore.focus(); } catch (error) { /* the row may be gone */ }
      }
    }

    function renderChips(data) {
      var chips = view.chips;
      while (chips.firstChild) chips.removeChild(chips.firstChild);
      var projectCount = data.skills.filter(function (s) { return s.scope === 'project' && !s.disabled; }).length;
      var userCount = data.skills.filter(function (s) { return s.scope === 'user' && !s.disabled; }).length;
      var offCount = data.skills.filter(function (s) { return s.disabled; }).length;
      chips.appendChild(el('span', 'chip', '项目 ' + projectCount));
      chips.appendChild(el('span', 'chip', '全局 ' + userCount));
      if (offCount > 0) chips.appendChild(el('span', 'chip muted', '停用 ' + offCount));
      if (!data.projectIsWorkspace) {
        chips.appendChild(el('span', 'chip muted', '项目根 ' + data.projectRoot));
      }
      for (var i = 0; i < data.errors.length; i += 1) {
        chips.appendChild(el('span', 'chip warn', '跳过 ' + data.errors[i].file.split(/[\\/]/).slice(-2).join('/')));
      }
      var audit = data.registry;
      if (audit && audit.available) {
        var extra = (audit.onlyInRegistry || []).length;
        if (extra > 0) {
          // Informational only: the registry answer depends on which layers the
          // answering process has loaded, so a difference is not an error.
          var chip = el('span', 'chip muted', '注册表另含 ' + extra);
          chip.title = '宿主注册表里有、本面板没扫到（来自其他 provider 或别的层）：' + audit.onlyInRegistry.join('、');
          chips.appendChild(chip);
        }
      }
    }

    function card(skill) {
      var root = el('article', skill.disabled ? 'card off' : 'card');
      var row = el('div', 'row');
      row.appendChild(el('span', 'name', skill.name));
      row.appendChild(el('span', 'badge ' + skill.scope, skill.scope === 'project' ? '项目' : '全局'));
      if (skill.disabled) row.appendChild(el('span', 'badge off', '已停用'));
      root.appendChild(row);
      if (skill.description) root.appendChild(el('p', 'desc', skill.description));
      if (skill.whenToUse) root.appendChild(el('p', 'when', '何时使用：' + skill.whenToUse));
      if (skill.disabled) root.appendChild(el('p', 'when', '文件已改名，宿主不会加载它；启用后立即恢复。'));

      var foot = el('div', 'cardfoot');
      var file = el('code', 'file', skill.file);
      file.title = skill.file;
      var more = el('button', 'more', '⋯');
      more.type = 'button';
      more.title = '技能操作';
      more.setAttribute('aria-haspopup', 'menu');
      more.setAttribute('aria-expanded', 'false');
      more.setAttribute('aria-label', '操作 ' + skill.name);
      foot.appendChild(file);
      foot.appendChild(more);
      root.appendChild(foot);

      if (skill.truncated) {
        root.appendChild(el('p', 'when', '正文共 ' + skill.bodyChars + ' 字符，超过 40000 字符上限，下面只显示前 40000 字符。'));
      }

      var body = el('pre', 'body');
      body.textContent = skill.body || '（正文为空）';
      body.hidden = true;
      root.appendChild(body);

      var menuOpts = {
        isBodyOpen: function () { return !body.hidden; },
        toggleBody: function () {
          body.hidden = !body.hidden;
          if (!body.hidden) body.scrollTop = 0;
        }
      };
      var open = function () { openMenu(skill, more, menuOpts); };
      more.addEventListener('click', function (event) {
        event.stopPropagation();
        open();
      });

      // The card is focusable on its own, so the list is usable from the
      // keyboard: Enter/Space toggles the body, the Menu key opens actions.
      root.tabIndex = 0;
      root.addEventListener('keydown', function (event) {
        if (event.target !== root) return;
        if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
          event.preventDefault();
          menuOpts.toggleBody();
          return;
        }
        if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
          event.preventDefault();
          open();
        }
      });

      return {
        root: root,
        skill: skill,
        haystack: (skill.name + ' ' + skill.description + ' ' + (skill.whenToUse || '') + ' ' + skill.root + ' '
          + (skill.body || '').slice(0, 20000)).toLowerCase()
      };
    }

    function renderEmpty(data) {
      var wrap = el('div', 'empty');
      wrap.appendChild(el('h3', null, '这个工作区还没有技能'));
      wrap.appendChild(el('p', null, '在工作区根目录创建 .dsh/skills/<技能名>/SKILL.md，刷新后即可在这里看到。'));
      var pre = el('pre', null, TEMPLATE);
      wrap.appendChild(pre);
      var actions = el('div', 'actions');
      var copy = el('button', 'link', '复制模板');
      copy.type = 'button';
      copy.addEventListener('click', function () {
        var text = TEMPLATE;
        var done = function () { copy.textContent = '已复制'; setTimeout(function () { copy.textContent = '复制模板'; }, 1400); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, done);
        } else {
          done();
        }
      });
      actions.appendChild(copy);
      var create = el('button', 'ghost', '新建技能');
      create.type = 'button';
      create.addEventListener('click', function () { openForm(''); });
      actions.appendChild(create);
      wrap.appendChild(actions);
      if (data.roots && data.roots.length) {
        var searched = data.roots.map(function (r) { return (r.exists ? '✓ ' : '· ') + r.dir; }).join('\n');
        var rootList = el('pre', null, searched);
        rootList.style.marginTop = '14px';
        wrap.appendChild(rootList);
      }
      return wrap;
    }

    function renderMessage(title, detail, onRetry) {
      view.list.textContent = '';
      view.chips.textContent = '';
      var wrap = el('div', 'empty');
      wrap.appendChild(el('h3', null, title));
      wrap.appendChild(el('p', null, detail));
      if (onRetry) {
        var actions = el('div', 'actions');
        var retry = el('button', 'link', '重试');
        retry.type = 'button';
        retry.addEventListener('click', onRetry);
        actions.appendChild(retry);
        wrap.appendChild(actions);
      }
      view.list.appendChild(wrap);
    }

    function render(data) {
      closeMenu();
      closeDialog();
      view.form = null;
      view.data = data;
      view.addBtn.disabled = false;
      view.importBtn.disabled = false;
      view.refreshBtn.disabled = false;
      view.title.textContent = (data.workspace.title || '工作区') + ' · 技能作用域';
      view.path.textContent = data.workspace.path;
      renderChips(data);
      var audit = data.registry;
      if (audit && audit.available === false) {
        view.footLeft.textContent = '解析来源：磁盘规则（未读取宿主注册表）';
      } else if (audit) {
        view.footLeft.textContent = '解析来源：磁盘规则 · 宿主注册表 ' + (audit.count || 0) + ' 个技能（仅全局层，差异仅供参考）';
      } else {
        view.footLeft.textContent = '项目优先于全局，同名时低优先级被覆盖；按磁盘规则解析，未读取宿主注册表';
      }
      view.list.textContent = '';
      view.cards = [];
      if (data.skills.length === 0) {
        view.list.appendChild(renderEmpty(data));
        return;
      }
      for (var i = 0; i < data.skills.length; i += 1) {
        var built = card(data.skills[i]);
        view.cards.push(built);
        view.list.appendChild(built.root);
      }
      if (data.shadowed.length > 0) {
        var note = el('p', 'when');
        note.textContent = '被覆盖的同名技能：' + data.shadowed.map(function (row) { return row.name + '（' + row.root + '）'; }).join('、');
        view.list.appendChild(note);
      }
    }

    function postJson(url, payload) {
      return fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (response) {
        return response.json().then(function (body) {
          if (!response.ok) throw new Error((body && body.error) || ('HTTP ' + response.status));
          return body;
        }, function () {
          throw new Error('HTTP ' + response.status);
        });
      });
    }

    function noticeText(text, isError) {
      if (view === null) return;
      view.notice.textContent = text;
      view.notice.className = isError ? 'notice err' : 'notice';
      window.clearTimeout(view.noticeTimer);
      if (text === '') return;
      view.noticeTimer = window.setTimeout(function () {
        if (view !== null) view.notice.textContent = '';
      }, 6000);
    }

    function applyReport(report, highlightName) {
      if (view === null || !report) return;
      var current = view;
      render(report);
      current.search.value = '';
      applyFilter();
      if (highlightName) highlightCard(highlightName);
    }

    function highlightCard(name) {
      if (view === null) return;
      for (var i = 0; i < view.cards.length; i += 1) {
        var built = view.cards[i];
        if (!built.skill || built.skill.name !== name) continue;
        built.root.classList.add('flash');
        window.setTimeout(function () { built.root.classList.remove('flash'); }, 1600);
        try { built.root.scrollIntoView({ block: 'nearest' }); } catch (error) { /* older engines */ }
        return;
      }
    }

    /* ---- dropdown menu -------------------------------------------------- */

    function menuItem(options) {
      var button = el('button', options.danger ? 'mi danger' : 'mi');
      button.type = 'button';
      button.setAttribute('role', options.check ? 'menuitemcheckbox' : 'menuitem');
      if (options.check) button.setAttribute('aria-checked', options.checked ? 'true' : 'false');
      button.appendChild(el('span', 'tick', options.checked ? '✓' : ''));
      button.appendChild(el('span', null, options.label));
      if (options.sub) button.appendChild(el('span', 'sub', options.sub));
      button.addEventListener('click', function () { options.run(); });
      return button;
    }

    function onDocumentPointerDown(event) {
      if (view === null || !view.menu) return;
      var path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      if (path.indexOf(view.menu) !== -1) return;
      if (view.menuTrigger && path.indexOf(view.menuTrigger) !== -1) return;
      closeMenu();
    }

    function closeMenu(refocus) {
      document.removeEventListener('pointerdown', onDocumentPointerDown, true);
      document.removeEventListener('scroll', onScrollClose, true);
      if (view === null || !view.menu) return;
      var trigger = view.menuTrigger;
      view.menu.remove();
      view.menu = null;
      view.menuTrigger = null;
      if (trigger && trigger.isConnected) {
        trigger.setAttribute('aria-expanded', 'false');
        if (refocus === true) {
          try { trigger.focus({ preventScroll: true }); } catch (error) { /* older engines */ }
        }
      }
    }

    function onScrollClose() {
      closeMenu();
    }

    function menuKeyboard(event) {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return;
      if (view === null || !view.menu) return;
      event.preventDefault();
      var items = view.menu.querySelectorAll('.mi');
      if (items.length === 0) return;
      var index = Array.prototype.indexOf.call(items, document.activeElement);
      var next = 0;
      if (event.key === 'End') next = items.length - 1;
      else if (event.key === 'ArrowDown') next = index < 0 ? 0 : (index + 1) % items.length;
      else if (event.key === 'ArrowUp') next = index < 0 ? items.length - 1 : (index - 1 + items.length) % items.length;
      try { items[next].focus({ preventScroll: true }); } catch (error) { /* older engines */ }
    }

    function openMenu(skill, trigger, opts) {
      if (view === null) return;
      if (view.menu && view.menuTrigger === trigger) { closeMenu(true); return; }
      closeMenu();
      var menu = el('div', 'menu');
      menu.setAttribute('role', 'menu');
      menu.setAttribute('aria-label', '技能操作');
      menu.addEventListener('keydown', menuKeyboard);

      menu.appendChild(menuItem({
        label: opts.isBodyOpen() ? '收起 SKILL.md' : '展开 SKILL.md',
        run: function () { closeMenu(); opts.toggleBody(); }
      }));
      menu.appendChild(menuItem({
        label: '编辑 SKILL.md',
        sub: '改描述或正文',
        run: function () { closeMenu(); openForm(skill); }
      }));
      menu.appendChild(el('div', 'sep'));
      menu.appendChild(menuItem({
        label: skill.disabled ? '启用技能' : '停用技能',
        sub: skill.disabled ? '恢复加载' : (skill.scope === 'project' ? '只影响本项目' : '影响所有工作区'),
        check: true,
        checked: skill.disabled,
        run: function () { closeMenu(); askToggle(skill); }
      }));
      menu.appendChild(menuItem({
        label: skill.scope === 'project' ? '切到全局' : '切到本项目',
        sub: '移动文件',
        run: function () { closeMenu(); askScope(skill); }
      }));
      if (skill.scope === 'project') {
        var targets = (view.data && view.data.workspaces) || [];
        menu.appendChild(menuItem({
          label: '转移到其他项目…',
          sub: targets.length > 0 ? targets.length + ' 个可选' : '手动输入',
          run: function () { closeMenu(); askTransfer(skill); }
        }));
      } else {
        menu.appendChild(menuItem({
          label: '复制到当前项目',
          sub: '保留全局',
          run: function () { closeMenu(); askCopy(skill); }
        }));
      }
      menu.appendChild(el('div', 'sep'));
      menu.appendChild(menuItem({
        label: '复制文件路径',
        sub: '排错或粘到终端',
        run: function () { closeMenu(); copyPath(skill.file); }
      }));
      menu.appendChild(menuItem({
        label: '移除',
        danger: true,
        run: function () { closeMenu(); askRemove(skill); }
      }));

      view.shadow.appendChild(menu);
      view.menu = menu;
      view.menuTrigger = trigger;
      trigger.setAttribute('aria-expanded', 'true');

      var rect = trigger.getBoundingClientRect();
      menu.style.visibility = 'hidden';
      menu.style.top = '0px';
      menu.style.left = '0px';
      var box = menu.getBoundingClientRect();
      var top = rect.bottom + 6;
      if (top + box.height > window.innerHeight - 8) top = Math.max(8, rect.top - 6 - box.height);
      var left = Math.min(Math.max(8, rect.right - box.width), Math.max(8, window.innerWidth - box.width - 8));
      menu.style.top = top + 'px';
      menu.style.left = left + 'px';
      menu.style.visibility = '';

      document.addEventListener('pointerdown', onDocumentPointerDown, true);
      document.addEventListener('scroll', onScrollClose, true);
      var first = menu.querySelector('.mi');
      if (first) { try { first.focus({ preventScroll: true }); } catch (error) { /* older engines */ } }
    }

    /* ---- dialogs -------------------------------------------------------- */

    function closeDialog() {
      if (view === null || !view.dialog) return;
      view.dialog.remove();
      view.dialog = null;
      var restore = view.dialogRestore;
      view.dialogRestore = null;
      if (restore && typeof restore.focus === 'function') {
        try { restore.focus({ preventScroll: true }); } catch (error) { /* older engines */ }
      }
    }

    function openDialog(build) {
      if (view === null) return;
      closeDialog();
      view.dialogRestore = document.activeElement;
      var layer = el('div', 'dialog');
      var box = el('div', 'box');
      box.setAttribute('role', 'alertdialog');
      box.setAttribute('aria-modal', 'true');
      layer.appendChild(box);
      layer.addEventListener('click', function (event) {
        if (event.target === layer) closeDialog();
      });
      view.shadow.appendChild(layer);
      view.dialog = layer;
      build(box, layer);
    }

    function confirmAction(options) {
      openDialog(function (box) {
        box.appendChild(el('h3', null, options.title));
        if (options.text) box.appendChild(el('p', null, options.text));
        if (options.paths && options.paths.length > 0) {
          box.appendChild(el('pre', 'pathbox', options.paths.join('\n→ ')));
        }
        var err = el('p', 'err');
        err.hidden = true;
        box.appendChild(err);
        var buttons = el('div', 'buttons');
        var cancel = el('button', 'ghost', '取消');
        cancel.type = 'button';
        cancel.addEventListener('click', closeDialog);
        var go = el('button', options.danger ? 'primary danger' : 'primary', options.confirmLabel || '确认');
        go.type = 'button';
        buttons.appendChild(cancel);
        buttons.appendChild(go);
        box.appendChild(buttons);
        go.addEventListener('click', function () {
          go.disabled = true;
          go.textContent = '处理中…';
          options.run().then(function (data) {
            closeDialog();
            options.done(data);
          }, function (error) {
            go.disabled = false;
            go.textContent = options.confirmLabel || '确认';
            err.hidden = false;
            err.textContent = error.message;
          });
        });
        try { go.focus({ preventScroll: true }); } catch (error) { /* older engines */ }
      });
    }

    /* ---- actions -------------------------------------------------------- */

    /** Put a path on the clipboard, reporting the outcome inline. */
    function copyPath(text) {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          noticeText('已复制路径');
        }, function () {
          noticeText('复制失败，路径：' + text, true);
        });
        return;
      }
      noticeText('路径：' + text);
    }

    function rootByKey(key) {
      var rows = (view && view.data && view.data.roots) || [];
      for (var i = 0; i < rows.length; i += 1) {
        if (rows[i].key === key) return rows[i];
      }
      return null;
    }

    function trimEnd(text) {
      var out = String(text);
      while (out.length > 1 && (out.charAt(out.length - 1) === '/' || out.charAt(out.length - 1) === SEP)) {
        out = out.slice(0, -1);
      }
      return out;
    }

    function joinPath(dir, first, second) {
      var base = trimEnd(dir);
      var sep = base.indexOf(SEP) !== -1 ? SEP : '/';
      if (second === undefined) return base + sep + first;
      return base + sep + first + sep + second;
    }

    function baseName(file) {
      var text = String(file);
      var cut = Math.max(text.lastIndexOf('/'), text.lastIndexOf(SEP));
      return cut === -1 ? text : text.slice(cut + 1);
    }

    function destFileIn(dir, skill) {
      if (skill.kind === 'bundle') return joinPath(dir, skill.name, baseName(skill.file));
      return joinPath(dir, skill.name + '.md' + (skill.disabled ? '.disabled' : ''));
    }

    function askToggle(skill) {
      var disable = !skill.disabled;
      confirmAction({
        title: (disable ? '停用技能 ' : '启用技能 ') + skill.name,
        text: disable
          ? (skill.scope === 'project'
            ? '文件会改名，本工作区不再加载它；随时可以启用回来。改名会出现在 git 工作树里。'
            : '这是全局技能，停用后所有工作区都不再加载它。')
          : '文件会改回原名，宿主会重新加载这个技能。',
        paths: [skill.file, skill.toggleTo],
        confirmLabel: disable ? '停用' : '启用',
        danger: disable && skill.scope === 'user',
        run: function () {
          return postJson('/skill-scope/toggle', {
            workspacePath: view.workspacePath,
            rootKey: skill.rootKey,
            name: skill.name,
            disabled: disable
          });
        },
        done: function (data) {
          applyReport(data.report);
          noticeText((disable ? '已停用 ' : '已启用 ') + skill.name);
        }
      });
    }

    function askScope(skill) {
      var targetKey = skill.scope === 'project' ? 'user-dsh' : 'project-dsh';
      var root = rootByKey(targetKey);
      if (root === null) { noticeText('找不到目标技能根：' + targetKey, true); return; }
      var to = destFileIn(root.dir, skill);
      confirmAction({
        title: skill.scope === 'project' ? '切到全局技能根' : '切到本项目技能根',
        text: skill.scope === 'project'
          ? '技能文件会移动到全局 ~/.dsh/skills，本机所有工作区都会看到它；源文件会被删除。'
          : '技能文件会移动到本项目的 .dsh/skills，只在本工作区生效；全局那份会被移走。',
        paths: [skill.file, to],
        confirmLabel: '移动',
        danger: true,
        run: function () {
          return postJson('/skill-scope/move', {
            workspacePath: view.workspacePath,
            rootKey: skill.rootKey,
            name: skill.name,
            toRootKey: targetKey
          });
        },
        done: function (data) {
          applyReport(data.report);
          noticeText('已移动 ' + skill.name + ' 到 ' + root.label);
        }
      });
    }

    function askCopy(skill) {
      var root = rootByKey('project-dsh');
      if (root === null) { noticeText('找不到项目技能根', true); return; }
      var to = destFileIn(root.dir, skill);
      confirmAction({
        title: '复制到当前项目',
        text: '全局那份保持不变，项目里多一份同名副本；项目层优先级更高，之后在本项目改动的就是这份。',
        paths: [skill.file, to],
        confirmLabel: '复制',
        run: function () {
          return postJson('/skill-scope/move', {
            workspacePath: view.workspacePath,
            rootKey: skill.rootKey,
            name: skill.name,
            toRootKey: 'project-dsh',
            mode: 'copy'
          });
        },
        done: function (data) {
          applyReport(data.report);
          noticeText('已复制 ' + skill.name + ' 到项目技能根');
        }
      });
    }

    function askRemove(skill) {
      confirmAction({
        title: '移除技能 ' + skill.name,
        text: skill.scope === 'project'
          ? '删除这个技能（只影响本工作区）。'
          : '删除这个全局技能（会影响所有工作区）。',
        paths: [skill.file],
        confirmLabel: '移除',
        danger: true,
        run: function () {
          return postJson('/skill-scope/delete', {
            workspacePath: view.workspacePath,
            rootKey: skill.rootKey,
            name: skill.name
          });
        },
        done: function (data) {
          applyReport(data.report);
          noticeText('已移除 ' + skill.name);
        }
      });
    }

    function askTransfer(skill) {
      if (view === null) return;
      var targets = (view.data && view.data.workspaces) || [];
      var source = view;
      var chosen = targets.length > 0 ? targets[0] : null;
      var manual = '';

      openDialog(function (box) {
        box.appendChild(el('h3', null, '转移技能到其他项目'));
        box.appendChild(el('p', null, '把 ' + skill.name + ' 移动过去：源文件会被删除，目标已存在同名技能时不会覆盖。'));

        var options = [];
        var list = el('div', 'targetlist');
        if (targets.length === 0) {
          list.appendChild(el('p', 'hint', '宿主没有返回其他工作区，直接在下面填一个绝对路径。'));
        }
        for (var i = 0; i < targets.length; i += 1) {
          var button = el('button', 'target');
          button.type = 'button';
          button.setAttribute('role', 'radio');
          button.setAttribute('aria-checked', i === 0 ? 'true' : 'false');
          button.appendChild(el('span', null, targets[i].title));
          button.appendChild(el('span', 'tp', targets[i].skillDir));
          button.addEventListener('click', (function (target, node) {
            return function () {
              chosen = target;
              manual = '';
              manualInput.value = '';
              for (var k = 0; k < options.length; k += 1) {
                options[k].setAttribute('aria-checked', options[k] === node ? 'true' : 'false');
              }
              refreshPath();
            };
          })(targets[i], button));
          options.push(button);
          list.appendChild(button);
        }
        box.appendChild(list);

        var manualWrap = el('div', 'manual');
        manualWrap.appendChild(el('span', 'hint', '其他路径（绝对路径，指向项目目录）'));
        var manualInput = el('input');
        manualInput.type = 'text';
        manualInput.placeholder = 'D:' + SEP + 'projects' + SEP + 'other-project';
        manualInput.spellcheck = false;
        manualWrap.appendChild(manualInput);
        box.appendChild(manualWrap);

        var pathBox = el('pre', 'pathbox');
        box.appendChild(pathBox);

        var refreshPath = function () {
          if (manual !== '') {
            pathBox.textContent = skill.file + '\n→ ' + trimEnd(manual) + SEP + '.dsh' + SEP + 'skills（以宿主推导的项目根为准）';
            return;
          }
          var dest = chosen ? destFileIn(chosen.skillDir, skill) : '（先选一个目标项目）';
          pathBox.textContent = skill.file + '\n→ ' + dest;
        };
        manualInput.addEventListener('input', function () {
          manual = manualInput.value.trim();
          if (manual !== '') {
            for (var k = 0; k < options.length; k += 1) options[k].setAttribute('aria-checked', 'false');
          }
          refreshPath();
        });
        refreshPath();

        var err = el('p', 'err');
        err.hidden = true;
        box.appendChild(err);

        var buttons = el('div', 'buttons');
        var cancel = el('button', 'ghost', '取消');
        cancel.type = 'button';
        cancel.addEventListener('click', closeDialog);
        var go = el('button', 'primary', '转移');
        go.type = 'button';
        buttons.appendChild(cancel);
        buttons.appendChild(go);
        box.appendChild(buttons);

        go.addEventListener('click', function () {
          var payload = {
            workspacePath: source.workspacePath,
            rootKey: skill.rootKey,
            name: skill.name,
            mode: 'move'
          };
          if (manual !== '') payload.targetWorkspacePath = manual;
          else if (chosen) payload.targetWorkspacePath = chosen.path;
          else { err.hidden = false; err.textContent = '先选一个目标项目，或填一个绝对路径'; return; }
          go.disabled = true;
          go.textContent = '转移中…';
          postJson('/skill-scope/move', payload).then(function (data) {
            closeDialog();
            applyReport(data.report);
            noticeText('已转移 ' + skill.name + ' 到 ' + data.to);
          }, function (error) {
            go.disabled = false;
            go.textContent = '转移';
            err.hidden = false;
            err.textContent = error.message;
          });
        });
        try { go.focus({ preventScroll: true }); } catch (error) { /* older engines */ }
      });
    }

    /* ---- new-skill form ------------------------------------------------- */

    function field(labelText, input, hint) {
      var label = el('label');
      label.appendChild(el('span', null, labelText));
      label.appendChild(input);
      if (hint) label.appendChild(typeof hint === 'string' ? el('span', 'hint', hint) : hint);
      return label;
    }

    /*
     * One form for both jobs: prefill is '' for a new skill and a skill object when editing
     * an existing one. Everything the form can get wrong is said in place — the save button
     * stays clickable and explains itself, because a disabled button with no reason reads as
     * a broken panel.
     */
    function openForm(prefill) {
      if (view === null || !view.data) return;
      var current = view;
      var data = current.data;
      var rootRows = data.roots || [];
      var editing = prefill && typeof prefill === 'object' ? prefill : null;
      var prefillName = editing ? editing.name : (typeof prefill === 'string' ? prefill : '');

      var wrap = el('div', 'form');
      wrap.appendChild(el('h3', null, editing ? '编辑 ' + editing.name : '新建技能'));
      if (editing) {
        wrap.appendChild(el('p', 'note', '这里只改描述与正文。改名、换作用域、转移项目请用卡片右下角的 ⋯ 菜单。'));
      }

      var nameInput = el('input');
      nameInput.type = 'text';
      nameInput.placeholder = 'my-skill';
      nameInput.value = prefillName;
      nameInput.spellcheck = false;
      if (editing) {
        nameInput.readOnly = true;
        nameInput.title = '编辑时不能改名';
      }

      var nameHint = el('span', 'hint', '小写字母、数字、连字符，最长 ' + MAX_NAME_CHARS + ' 个字符');

      var rootSelect = el('select');
      var defaultKey = editing ? editing.rootKey : null;
      for (var i = 0; i < rootRows.length; i += 1) {
        var root = rootRows[i];
        var option = el('option', null, root.label + (root.scope === 'user' ? '（全局）' : ''));
        option.value = root.key;
        rootSelect.appendChild(option);
      }
      if (defaultKey === null) {
        for (var j = 0; j < rootRows.length; j += 1) {
          if (rootRows[j].scope === 'project') { defaultKey = rootRows[j].key; break; }
        }
      }
      if (defaultKey === null && rootRows.length > 0) defaultKey = rootRows[0].key;
      if (defaultKey !== null) rootSelect.value = defaultKey;
      if (editing) {
        rootSelect.disabled = true;
        rootSelect.title = '编辑时不能换作用域';
      }

      var dest = el('div', 'dest');

      var descInput = el('input');
      descInput.type = 'text';
      descInput.placeholder = '一句话说明这个技能做什么、什么时候用';
      descInput.value = editing ? editing.description || '' : '';

      var whenInput = el('input');
      whenInput.type = 'text';
      whenInput.placeholder = '可选：触发它的具体场景';
      whenInput.value = editing ? editing.whenToUse || '' : '';

      var bodyInput = el('textarea');
      bodyInput.spellcheck = false;
      bodyInput.value = editing ? editing.body || '' : '# ' + (prefillName || 'my-skill') + '\n\n';
      var bodyDirty = editing !== null;
      bodyInput.addEventListener('input', function () { bodyDirty = true; });

      var grid = el('div', 'grid');
      grid.appendChild(field('技能名', nameInput, nameHint));
      grid.appendChild(field('写到哪里', rootSelect, dest));
      wrap.appendChild(grid);
      wrap.appendChild(field('描述（description，必填）', descInput, ''));
      wrap.appendChild(field('何时使用（whenToUse，可选）', whenInput, ''));
      wrap.appendChild(field('正文（Markdown）', bodyInput, 'frontmatter 自动生成，这里只写正文'));

      var clash = el('p', 'note warn');
      clash.hidden = true;
      wrap.appendChild(clash);

      var err = el('div', 'err');
      wrap.appendChild(err);

      var buttons = el('div', 'buttons');
      var cancel = el('button', 'ghost', '取消');
      cancel.type = 'button';
      var save = el('button', 'primary', editing ? '保存修改' : '保存');
      save.type = 'button';
      buttons.appendChild(cancel);
      buttons.appendChild(save);
      wrap.appendChild(buttons);

      var rootOf = function (key) {
        for (var k = 0; k < rootRows.length; k += 1) {
          if (rootRows[k].key === key) return rootRows[k];
        }
        return null;
      };

      var visibleInReport = function (reportData, name, key) {
        var rows = (reportData && reportData.skills) || [];
        for (var r = 0; r < rows.length; r += 1) {
          if (rows[r].name === name && rows[r].rootKey === key && !rows[r].disabled) return true;
        }
        return false;
      };

      var findExisting = function (name, key) {
        if (name === '') return null;
        var pools = [data.skills || [], data.inactive || []];
        for (var p = 0; p < pools.length; p += 1) {
          for (var q = 0; q < pools[p].length; q += 1) {
            var row = pools[p][q];
            if (row.name === name && row.rootKey === key) return row;
          }
        }
        return null;
      };

      var validate = function () {
        var name = nameInput.value.trim();
        if (name === '') return { message: '先填技能名，例如 my-skill', field: nameInput };
        if (!NAME_RE.test(name)) return { message: '技能名只能用小写字母、数字和连字符，例如 my-skill', field: nameInput };
        if (name.length > MAX_NAME_CHARS) {
          return { message: '技能名最长 ' + MAX_NAME_CHARS + ' 个字符，当前 ' + name.length + ' 个', field: nameInput };
        }
        if (descInput.value.trim() === '') return { message: '描述不能为空，它会出现在技能列表里', field: descInput };
        if (bodyInput.value.length > MAX_BODY_CHARS) {
          return {
            message: '正文 ' + bodyInput.value.length + ' 字符，超过上限 ' + MAX_BODY_CHARS + ' 字符',
            field: bodyInput
          };
        }
        return null;
      };

      var refresh = function () {
        var name = nameInput.value.trim();
        var tooLong = name.length > MAX_NAME_CHARS;
        var malformed = name !== '' && !NAME_RE.test(name);
        nameHint.className = 'hint' + ((tooLong || malformed) ? ' bad' : '');
        nameHint.textContent = tooLong
          ? '最长 ' + MAX_NAME_CHARS + ' 个字符，当前 ' + name.length + ' 个'
          : (malformed ? '只能用 a-z、0-9 和连字符，例如 my-skill' : '小写字母、数字、连字符，最长 ' + MAX_NAME_CHARS + ' 个字符');

        var root = rootOf(rootSelect.value);
        // Editing writes back to whichever file owns the name (a flat x.md, or SKILL.md.disabled).
        var target = editing !== null
          ? editing.file
          : (root && name !== '' ? joinPath(root.dir, name, 'SKILL.md') : '');
        dest.textContent = target ? '写入 ' + target : '';

        // Show what is about to be overwritten instead of discovering it in the report.
        var hit = findExisting(name, rootSelect.value);
        var showClash = hit !== null && !(editing !== null && hit.name === editing.name);
        clash.hidden = !showClash;
        clash.textContent = showClash
          ? '已有同名技能 ' + hit.name + '（' + hit.root + '），保存会覆盖它的描述与正文，其它 frontmatter 键保留。'
          : '';
        save.textContent = editing ? '保存修改' : (showClash ? '覆盖保存' : '保存');
      };

      var submit = function (payload) {
        save.disabled = true;
        save.textContent = '保存中…';
        postJson('/skill-scope/save', payload).then(function (response) {
          applyReport(response.report, payload.name);
          // Saving into a lower-priority root does not fail, it just never takes effect:
          // say so here instead of letting the user wonder where the skill went.
          if (!visibleInReport(response.report, payload.name, payload.rootKey)) {
            noticeText('已保存 ' + payload.name + '，但它被同名的更高优先级技能遮挡，当前不会生效', true);
            return;
          }
          noticeText((response.disabled ? '已保存 ' + payload.name + '（仍处于停用状态，启用后才会加载）'
            : (editing ? '已保存 ' : (response.overwritten ? '已覆盖 ' : '已添加 ')) + payload.name));
        }, function (error) {
          save.disabled = false;
          refresh();
          err.textContent = error.message;
        });
      };

      var attemptSave = function () {
        err.textContent = '';
        var problem = validate();
        if (problem) {
          err.textContent = problem.message;
          try { problem.field.focus({ preventScroll: true }); } catch (error) { /* older engines */ }
          return;
        }
        var payload = {
          workspacePath: current.workspacePath,
          rootKey: rootSelect.value,
          name: nameInput.value.trim(),
          description: descInput.value.trim(),
          whenToUse: whenInput.value.trim(),
          body: bodyInput.value,
          overwrite: editing !== null
        };
        var hit = findExisting(payload.name, payload.rootKey);
        if (editing === null && hit !== null) {
          confirmAction({
            title: '覆盖已有技能 ' + payload.name,
            text: '同名技能在 ' + hit.root + ' 里已经存在。覆盖只替换描述与正文，其它 frontmatter 键会保留。',
            paths: [hit.file],
            confirmLabel: '覆盖保存',
            run: function () {
              return postJson('/skill-scope/save', {
                workspacePath: payload.workspacePath,
                rootKey: payload.rootKey,
                name: payload.name,
                description: payload.description,
                whenToUse: payload.whenToUse,
                body: payload.body,
                overwrite: true
              });
            },
            done: function (response) {
              applyReport(response.report, payload.name);
              noticeText('已覆盖 ' + payload.name);
            }
          });
          return;
        }
        submit(payload);
      };

      nameInput.addEventListener('input', function () {
        if (!bodyDirty) bodyInput.value = '# ' + (nameInput.value.trim() || 'my-skill') + '\n\n';
        refresh();
      });
      descInput.addEventListener('input', refresh);
      rootSelect.addEventListener('change', refresh);

      wrap.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' && event.target !== bodyInput) {
          event.preventDefault();
          attemptSave();
          return;
        }
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          attemptSave();
        }
      });

      cancel.addEventListener('click', function () {
        if (current.data) render(current.data);
      });

      save.addEventListener('click', attemptSave);
      refresh();

      current.list.textContent = '';
      current.cards = [];
      current.form = wrap;
      current.list.appendChild(wrap);
      var focusTarget = (editing !== null || prefillName) ? descInput : nameInput;
      try { focusTarget.focus({ preventScroll: true }); } catch (error) { /* older engines */ }
    }

    /*
     * Import never parses a body into a new skill: it copies what is already on disk, and the
     * host decides the name, the collisions and the final path. This dialog only collects the
     * source, the target root and whether a same-name skill may be replaced.
     */
    function openImport() {
      if (view === null || !view.data) return;
      var current = view;
      var rootRows = current.data.roots || [];
      if (rootRows.length === 0) {
        noticeText('还没有可用的技能根，先在这个工作区里新建一个技能', true);
        return;
      }

      var wrap = el('div', 'form');
      wrap.appendChild(el('h3', null, '导入技能'));
      wrap.appendChild(el('p', 'note', '选一个技能目录（内含 SKILL.md）、一批 .md 文件，或一个装着多个技能文件夹的目录。整份复制进下面选中的技能根；名字取自源文件 frontmatter 的 name，不合法或重名的会跳过并说明原因。'));

      var pathInput = el('input', 'src');
      pathInput.type = 'text';
      pathInput.placeholder = 'C:' + SEP + 'path' + SEP + 'to' + SEP + 'my-skill 或 D:' + SEP + 'skills' + SEP + 'notes.md';
      pathInput.spellcheck = false;

      var dropHint = el('span', 'hint', '也可以把文件夹从资源管理器直接拖进来');

      var rootSelect = el('select');
      var defaultKey = null;
      for (var i = 0; i < rootRows.length; i += 1) {
        var row = rootRows[i];
        var option = el('option', null, row.label + (row.scope === 'user' ? '（全局）' : ''));
        option.value = row.key;
        rootSelect.appendChild(option);
        if (defaultKey === null && row.scope === 'project') defaultKey = row.key;
      }
      if (defaultKey === null) defaultKey = rootRows[0].key;
      rootSelect.value = defaultKey;

      var dest = el('div', 'dest');

      var overwrite = el('input');
      overwrite.type = 'checkbox';
      var checkLabel = el('label', 'check');
      checkLabel.appendChild(overwrite);
      checkLabel.appendChild(el('span', null, '覆盖同名的已有技能（默认跳过，不动原文件）'));

      var grid = el('div', 'grid');
      grid.appendChild(field('从哪导入', pathInput, dropHint));
      grid.appendChild(field('写到哪里', rootSelect, dest));
      wrap.appendChild(grid);
      wrap.appendChild(checkLabel);

      var err = el('div', 'err');
      wrap.appendChild(err);

      var buttons = el('div', 'buttons');
      var cancel = el('button', 'ghost', '取消');
      cancel.type = 'button';
      var runBtn = el('button', 'primary', '导入');
      runBtn.type = 'button';
      buttons.appendChild(cancel);
      buttons.appendChild(runBtn);
      wrap.appendChild(buttons);

      var refresh = function () {
        var root = rootByKey(rootSelect.value);
        // The source decides the name, so only the directory can be previewed here.
        dest.textContent = root ? '写入 ' + trimEnd(root.dir) + SEP + '（名字取自源文件的 name 字段）' : '';
      };
      rootSelect.addEventListener('change', refresh);
      refresh();

      var looksAbsolute = function (value) {
        if (value.length > 2 && value.charAt(1) === ':') {
          var third = value.charAt(2);
          if (third === SEP || third === '/') return true;
        }
        return value.slice(0, 2) === SEP + SEP;
      };

      var submit = function () {
        err.textContent = '';
        var sourcePath = pathInput.value.trim();
        if (sourcePath === '') {
          err.textContent = '先填要导入的目录或文件路径';
          try { pathInput.focus({ preventScroll: true }); } catch (error) { /* older engines */ }
          return;
        }
        if (!looksAbsolute(sourcePath)) {
          err.textContent = '请填完整路径，例如 D:' + SEP + 'skills' + SEP + 'my-skill';
          try { pathInput.focus({ preventScroll: true }); } catch (error) { /* older engines */ }
          return;
        }
        runBtn.disabled = true;
        runBtn.textContent = '导入中…';
        postJson('/skill-scope/import', {
          workspacePath: current.workspacePath,
          rootKey: rootSelect.value,
          sourcePath: sourcePath,
          overwrite: overwrite.checked
        }).then(function (response) {
          var items = response.items || [];
          var firstImported = null;
          var problems = [];
          for (var k = 0; k < items.length; k += 1) {
            var item = items[k];
            if (item.status === 'imported' && firstImported === null) firstImported = item.name;
            if (item.status === 'failed') problems.push(item.name + ' — ' + item.reason);
            else if (item.status === 'skipped' && item.reason) problems.push(item.name + ' — ' + item.reason);
          }
          applyReport(response.report, firstImported);
          closeDialog();
          var parts = ['导入 ' + response.imported + ' 个'];
          if (response.skipped) parts.push('跳过 ' + response.skipped + ' 个');
          if (response.failed) parts.push('失败 ' + response.failed + ' 个');
          var text = parts.join('，');
          if (problems.length > 0) text += '：' + problems.slice(0, 3).join('；') + (problems.length > 3 ? '…' : '');
          // A fresh import can land under a higher-priority copy and never load.
          var shadowedNames = ((response.report && response.report.shadowed) || []).map(function (row) { return row.name; });
          var covered = items.filter(function (item) { return item.status === 'imported' && shadowedNames.indexOf(item.name) !== -1; })
            .map(function (item) { return item.name; });
          if (covered.length > 0) text += '；被更高优先级技能遮挡，未生效：' + covered.join('、');
          noticeText(text, response.failed > 0 || response.imported === 0);
        }, function (error) {
          runBtn.disabled = false;
          runBtn.textContent = '导入';
          err.textContent = error.message;
        });
      };

      runBtn.addEventListener('click', submit);
      cancel.addEventListener('click', closeDialog);
      pathInput.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          event.preventDefault();
          submit();
        }
      });
      pathInput.addEventListener('dragover', function (event) { event.preventDefault(); });
      pathInput.addEventListener('drop', function (event) {
        event.preventDefault();
        var files = event.dataTransfer && event.dataTransfer.files;
        var path = files && files.length > 0 ? files[0].path : '';
        if (typeof path === 'string' && path !== '') {
          pathInput.value = path;
          err.textContent = '';
        }
      });

      openDialog(function (box) { box.appendChild(wrap); });
      try { pathInput.focus({ preventScroll: true }); } catch (error) { /* older engines */ }
    }

    /** Read one workspace catalog; rejects with a readable message. */
    function fetchReport(workspacePath) {
      var url = ENDPOINT + '?path=' + encodeURIComponent(workspacePath);
      return fetch(url, { headers: { accept: 'application/json' } })
        .then(function (response) {
          if (!response.ok) {
            return response.json().then(function (body) {
              throw new Error((body && body.error) || ('HTTP ' + response.status));
            }, function () {
              throw new Error('HTTP ' + response.status);
            });
          }
          return response.json();
        });
    }

    /** Re-read the current workspace without discarding the visible list first. */
    function refresh() {
      if (view === null || !view.workspacePath) return;
      if (view.refreshBtn.disabled) return;
      view.refreshBtn.disabled = true;
      noticeText('正在读取…');
      var query = view.search.value;
      fetchReport(view.workspacePath).then(function (data) {
        if (view === null) return;
        view.refreshBtn.disabled = false;
        applyReport(data);
        view.search.value = query;
        applyFilter();
        noticeText('已读取 ' + data.skills.length + ' 个技能');
      }, function (error) {
        if (view === null) return;
        view.refreshBtn.disabled = false;
        noticeText('读取失败：' + String((error && error.message) || error), true);
      });
    }

    function show(workspacePath, displayTitle) {
      var current = ensureView();
      if (current.host.style.display === 'none') current.restore = document.activeElement;
      closeMenu();
      closeDialog();
      current.data = null;
      current.form = null;
      if (displayTitle) current.title.textContent = displayTitle + ' · 技能作用域';
      current.path.textContent = workspacePath;
      current.chips.textContent = '';
      current.list.textContent = '';
      current.cards = [];
      current.host.style.display = '';
      current.workspacePath = workspacePath;
      current.addBtn.disabled = true;
      current.importBtn.disabled = true;
      current.refreshBtn.disabled = true;
      noticeText('');
      document.addEventListener('keydown', current.onKey, true);
      try { current.search.focus({ preventScroll: true }); } catch (error) { /* older engines */ }

      var loading = el('div', 'empty');
      loading.appendChild(el('p', null, '正在读取该工作区的技能…'));
      current.list.appendChild(loading);

      fetchReport(workspacePath)
        .then(function (data) {
          render(data);
          applyFilter();
        })
        .catch(function (error) {
          renderMessage('读取技能失败', String((error && error.message) || error), function () {
            show(workspacePath, displayTitle);
          });
        });
    }

    function apply(ctx) {
      // The menu package is a build-time dependency (declared in
      // package.json's dsh.client.inject). At runtime Cordis exposes the
      // service under the short name provided by ctx.provide("contextMenus").
      var menus = (ctx.get && ctx.get('contextMenus')) || ctx.contextMenus;
      if (!menus) return;
      ctx.effect(function () {
        return menus.register({
          id: MENU_ID,
          target: 'workspace',
          order: 150,
          resolve: function (value) {
            var workspacePath = value && value.path;
            if (!workspacePath) return [];
            var title = (value && value.displayTitle) || '';
            return [{
              id: 'open',
              label: '查看技能作用域',
              run: function () { show(workspacePath, title); }
            }];
          }
        });
      }, 'skill-scope: context menu entry');
    }

    // Runtime Cordis service name, NOT the package/module id. The web-app
    // bundle mounts @deepseek-ai/dsh-client-ui-context-menu (id: ui-context-menu)
    // which calls ctx.provide("contextMenus", ...). Using the package id here
    // leaves this entry permanently pending and fails web boot.
    var inject = ['contextMenus'];

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  }
});