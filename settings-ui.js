/* QQ 增强 · SnowLora 设置入口。与 renderer.js 末尾保持一致。 */
(() => {
  if (window.__qqEnhanceSettingsUi || !/^#\/setting(?:\/|$)/.test(location.hash) || !window.qq_enhance) return;
  window.__qqEnhanceSettingsUi = true;
  const CSS = `
/* Shared with the main renderer bundle. The view inherits Liuli colors but
   has complete light and dark palettes when installed on its own. */
.qe-settings-view {
  --qe-ink: var(--ll-on-glass, var(--text_primary, #1c2939));
  --qe-panel: var(--ll-app-bg, #fff);
  --qe-accent: var(--ll-brand, #0868af);
  --qe-on-accent: var(--ll-on-brand, #fff);
  --qe-card: color-mix(in srgb, var(--qe-panel) 82%, transparent);
  --qe-muted: color-mix(in srgb, var(--qe-ink) 69%, var(--qe-panel));
  --qe-line: color-mix(in srgb, var(--qe-ink) 10%, transparent);
  --qe-stroke: color-mix(in srgb, var(--qe-ink) 16%, transparent);
  --qe-tile: color-mix(in srgb, var(--qe-ink) 5%, transparent);
  --qe-highlight: color-mix(in srgb, var(--qe-accent) 11%, transparent);
  --qe-good: #11745b;
  --qe-alert: #b3432d;
  --qe-shadow: 0 1px 3px rgb(22 33 50 / .055);
  box-sizing: border-box;
  width: 100%; height: 100%; min-height: 0;
  padding: 8px clamp(10px, 3%, 30px) 0;
  overflow: hidden !important;
  color: var(--qe-ink);
  font: 13px/1.48 'MiSans', 'Microsoft YaHei UI', system-ui, sans-serif;
  -webkit-app-region: no-drag;
}
:is([q-theme="dark"],.q-theme-tokens-dark,body[data-liuli-dark="1"]) .qe-settings-view {
  color-scheme: dark;
  --qe-ink: var(--ll-on-glass, var(--text_primary, #e6ebf1));
  --qe-panel: color-mix(in srgb, var(--ll-app-bg, #1f2025) 93%, white);
  --qe-card: color-mix(in srgb, var(--qe-panel) 87%, transparent);
  --qe-accent: var(--ll-brand, #9bd0ff);
  --qe-on-accent: var(--ll-on-brand, #123250);
  --qe-good: #86dec2;
  --qe-alert: #ffad99;
}
.qe-settings-view::before { content: none; }
.qe-settings-view :where(*, *::before, *::after) { box-sizing: border-box; }
.qe-settings-view [hidden] { display: none !important; }
.qe-settings-view :where(button, input, textarea) {
  font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0;
}
.qe-settings-view :where(input, textarea) { user-select: text; -webkit-user-select: text; }
.qe-settings-view :where(button, [role=switch], [role=option]) { cursor: pointer; -webkit-user-select: none; }
.qe-settings-view :where(button, input, textarea, [tabindex]):focus-visible {
  outline: 2px solid var(--qe-accent); outline-offset: 2px;
}
.qe-settings-view :where(:disabled,[aria-disabled=true]) { cursor: not-allowed; opacity: .56; }
.qe-settings-view .qe-svg { pointer-events: none; flex: none; display: block; }
.qe-settings-view .qe-app {
  width: 100%; max-width: 960px; height: 100%; margin-inline: auto;
  display: flex; flex-flow: column; min-height: 0; container: qe / inline-size;
}
.qe-settings-view .qe-toolbar {
  position: relative; z-index: 5; display: flex; align-items: center; gap: 12px;
  flex: none; padding: 2px 3px 12px;
}
.qe-tabs {
  display: flex; gap: 3px; padding: 4px;
  background: color-mix(in srgb,var(--qe-ink) 7%,transparent);
  border-radius: 14px; box-shadow: inset 0 0 0 1px var(--qe-tile);
}
.qe-tabs[aria-label="设置分区"] { flex: 1 1 auto; }
.qe-tabs > button {
  flex: 1 1 auto; min-width: 0; display: inline-flex; gap: 6px;
  align-items: center; justify-content: center; height: 34px; padding: 0 10px;
  font-weight: 500; white-space: nowrap; color: var(--qe-muted); border-radius: 10px;
}
.qe-tabs > button[aria-selected=true] {
  font-weight: 650; color: var(--qe-accent); background: var(--qe-panel); box-shadow: var(--qe-shadow);
}
.qe-tabs > button[aria-selected=false]:hover { color: var(--qe-ink); background: var(--qe-tile); }
.qe-finder {
  display: flex; align-items: center; position: relative; flex: 0 1 29%; min-width: 157px;
  background: var(--qe-card); color: var(--qe-muted); padding: 0 10px; height: 38px;
  gap: 7px; border-radius: 12px; box-shadow: inset 0 0 0 1px var(--qe-line);
}
.qe-finder:focus-within { box-shadow: inset 0 0 0 1.5px var(--qe-accent); }
.qe-finder input { flex: 1; min-width: 0; height: 100%; width: 100%; color: var(--qe-ink); }
.qe-finder input:focus-visible { outline: 0; }
.qe-finder input::placeholder, .qe-settings-view .qe-input::placeholder { color: var(--qe-muted); opacity: .85; }
.qe-finder input::-webkit-search-cancel-button { display: none; }
.qe-finder kbd { font: inherit; font-size: 12px; white-space: nowrap; border: 1px solid var(--qe-line); border-radius: 5px; padding: 0 5px; }
.qe-finder > button { padding: 5px; border-radius: 7px; }
.qe-finder > button:hover { background: var(--qe-line); }
.qe-results {
  position: absolute; top: calc(100% + 6px); right: 0; width: min(365px, 97cqw);
  border: 1px solid var(--qe-line); border-radius: 14px; background: var(--qe-panel);
  max-height: min(48vh, 375px); overflow: auto; overscroll-behavior: contain; padding: 5px;
  box-shadow: 0 5px 24px rgb(20 26 38 / .18); color: var(--qe-ink);
}
.qe-results [role=option] { display: flex; align-items: center; gap: 8px; border-radius: 9px; padding: 9px; }
.qe-results [role=option][aria-selected=true] { color: var(--qe-accent); background: var(--qe-highlight); }
.qe-results small { font-size: 12px; margin-left: auto; flex: none; color: var(--qe-muted); }
.qe-empty-results { padding: 14px 10px; font-size: 13px; color: var(--qe-muted); }
.qe-content {
  overflow: hidden auto; overscroll-behavior: contain; flex: 1 1 auto; min-height: 0;
  padding: 2px 3px 24px; scroll-padding-block: 12px; scrollbar-width: thin;
}
.qe-content > section, .qe-settings-view .qe-sync-panel { display: grid; gap: 14px; min-width: 0; }
.qe-settings-view setting-section {
  display: block; min-width: 0; border-radius: 16px; background: var(--qe-card);
  border: 1px solid var(--qe-line); box-shadow: var(--qe-shadow); padding: 0 18px;
}
.qe-settings-view :where(setting-list,setting-text,setting-panel) { display: block; min-width: 0; }
.qe-settings-view .qe-head {
  display: flex; gap: 10px; align-items: center; padding: 14px 0 6px;
}
.qe-settings-view .qe-head h3 { font-size: 15px; font-weight: 650; line-height:1.4; margin: 0; }
.qe-mark {
  display: inline-grid; place-items: center; width: 32px; height: 32px; flex: none; border-radius: 10px;
  color: var(--qe-accent); background: var(--qe-highlight);
}
.qe-head [data-count], .qe-group-caption { margin-left: auto; font-size: 12px; color: var(--qe-muted); }
.qe-settings-view setting-item {
  display: flex; gap: 16px; justify-content: space-between; align-items: center;
  min-width: 0; padding: 12px 0; line-height: 1.5;
}
.qe-settings-view setting-item > :where(div,form,span,label) { min-width: 0; }
.qe-settings-view setting-item + setting-item, .qe-settings-view .qe-tg-pack { border-top: 1px solid var(--qe-line); }
.qe-settings-view setting-item:last-child { padding-bottom: 16px; }
.qe-settings-view setting-text, .qe-settings-view label { overflow-wrap: anywhere; font-weight: 520; font-size: 13px; }
.qe-settings-view setting-text[data-type=secondary], .qe-settings-view .qe-caption {
  display: block; color: var(--qe-muted); font-size: 12px; font-weight: 400; line-height: 1.55; margin-top: 3px;
  overflow-wrap: anywhere;
}
.qe-settings-view :is(.qe-cloud-token-info,.qe-tg-token-info,.qe-tg-tools)[data-tone=good] { color: var(--qe-good); }
.qe-settings-view [data-tone=error], .qe-settings-view .qe-warning { color: var(--qe-alert) !important; }
.qe-settings-view .qe-feedback {
  margin: 0 2px 10px; flex: none; border-radius: 10px; padding: 8px 12px;
  font-size: 12px; overflow-wrap:anywhere; background: var(--qe-card);
}
.qe-settings-view setting-switch, .qe-settings-view .qe-switch {
  appearance: none; display: block; flex: none; position: relative;
  width: 38px; height: 22px; border: 0; border-radius: 11px;
  background: color-mix(in srgb, var(--qe-ink) 33%, transparent);
  transition: background-color .16s ease;
}
.qe-settings-view setting-switch[is-active], .qe-settings-view .qe-switch:checked { background: var(--qe-accent); }
.qe-settings-view setting-switch::after, .qe-settings-view .qe-switch::after {
  content: ""; position: absolute; display: block; top: 3px; left: 3px; width: 16px; height: 16px;
  border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgb(0 0 0 / .16);
  transition: transform .16s ease;
}
.qe-settings-view setting-switch[is-active]::after, .qe-settings-view .qe-switch:checked::after {
  transform: translateX(16px); background: var(--qe-on-accent);
}
.qe-settings-view .qe-row-disabled setting-text:first-child { color: var(--qe-muted); }
.qe-settings-view .qe-action, .qe-settings-view .qe-cloud-button {
  min-height: 32px; border: 1px solid var(--qe-line); border-radius: 9px;
  font-size: 13px; line-height: 1.4; font-weight: 500; color: var(--qe-ink); padding: 5px 11px;
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap; background: var(--qe-tile);
}
.qe-settings-view :is(.qe-action,.qe-cloud-button):hover:enabled { background: var(--qe-line); }
.qe-settings-view .qe-primary, .qe-settings-view .qe-primary:hover:enabled {
  color: var(--qe-on-accent); background: var(--qe-accent); border-color: transparent;
}
.qe-settings-view .qe-primary:hover:enabled { filter: brightness(1.07); }
.qe-settings-view .qe-plain { color: var(--qe-accent); border-color: transparent; background: transparent; }
.qe-settings-view .qe-danger { color: var(--qe-alert); }
.qe-settings-view .qe-danger[data-confirm=true] { background: color-mix(in srgb,var(--qe-alert) 13%,transparent); border-color: currentColor; }
.qe-settings-view .qe-actions, .qe-settings-view .qe-cloud-fields { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-width: 0; }
.qe-settings-view .qe-metrics {
  display: grid; grid-template-columns: repeat(3, minmax(0,1fr));
  border-radius: 12px; padding: 14px 0; margin: 9px 0 6px; background: var(--qe-tile);
}
.qe-metrics > span { display: grid; gap: 3px; text-align: center; min-width: 0; font-size: 12px; color: var(--qe-muted); }
.qe-metrics > span + span { border-left: 1px solid var(--qe-line); }
.qe-metrics b { color: var(--qe-ink); font-weight: 650; font-size: 16px; line-height: 1.4; overflow-wrap:anywhere; font-variant-numeric: tabular-nums; }
.qe-settings-view .qe-path {
  display: flex; align-items: center; gap: 8px; width:100%; text-align:left; min-width: 0;
  margin: 10px 0 12px; padding: 9px 10px; border-radius: 10px; background: var(--qe-tile);
  border: 1px solid var(--qe-line); font-size: 12px; color: var(--qe-muted);
}
.qe-settings-view .qe-path:hover { border-color: var(--qe-stroke); }
.qe-path > span { flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:var(--qe-ink); }
.qe-path[aria-expanded=true] > span { white-space:normal; overflow-wrap:anywhere; user-select:text; }
.qe-path[aria-expanded=true] > svg:last-child { transform:rotate(180deg); }
.qe-st-actions { margin-bottom: 16px; }
.qe-st-reset { margin-left: auto; }
.qe-provider-tabs { justify-self: start; width: min(100%,330px); }
.qe-provider-tabs > button { height: 30px; }
.qe-settings-view .qe-grid {
  display: grid; gap: 12px; grid-template-columns: minmax(0,1fr) minmax(90px,.4fr) minmax(0,.85fr);
  padding: 10px 0 14px;
}
.qe-settings-view .qe-grid > label { min-width: 0; }
.qe-settings-view .qe-input {
  display: block; box-sizing: border-box; width: 100%; min-width: 0; max-width: 100%; height: 34px;
  padding: 6px 10px; background: var(--qe-tile); border: 1px solid var(--qe-stroke); border-radius: 9px;
  font: inherit; font-size: 13px; font-weight: 400; color: var(--qe-ink);
}
.qe-settings-view textarea.qe-input { resize: vertical; height: auto; min-height: 63px; }
.qe-settings-view .qe-input:focus { outline: 0; border-color: var(--qe-accent); box-shadow: 0 0 0 2px var(--qe-highlight); }
.qe-settings-view label > .qe-input { margin-top: 5px; }
.qe-settings-view .qe-secret { position: relative; display: flex; flex: 1 1 190px; min-width: 100px; align-items: center; }
.qe-settings-view .qe-secret input { padding-right: 34px; }
.qe-settings-view .qe-reveal { position: absolute; right: 4px; width: 27px; height: 26px; display: grid; place-items: center; border-radius: 6px; color: var(--qe-muted); }
.qe-settings-view .qe-reveal:hover { color: var(--qe-accent); background: var(--qe-highlight); }
.qe-settings-view .qe-fields-foot { display: flex; align-items:center; justify-content:space-between; gap:10px; padding-bottom:14px; }
.qe-settings-view .qe-fields-foot > span { font-size: 12px; color: var(--qe-muted); }
.qe-settings-view .qe-fields-foot > button { flex-shrink: 0; }
.qe-settings-view .qe-form-row { display: grid; align-items: center; grid-template-columns: minmax(0,.86fr) minmax(0,1.35fr); gap: 14px; border-top: 1px solid var(--qe-line); }
.qe-settings-view .qe-form-row .qe-cloud-fields { justify-content: flex-end; }
.qe-settings-view .qe-form-row .qe-cloud-fields .qe-input:not(.qe-secret .qe-input) { flex: 1 1 132px; }
.qe-settings-view .qe-cloud-status { font-size: 12px; line-height:1.55; color:var(--qe-muted); overflow-wrap:anywhere; }
.qe-settings-view .qe-job { display:flex; flex-wrap:wrap; align-items:center; gap:10px; border-top:1px solid var(--qe-line); padding:14px 0 16px; }
.qe-settings-view .qe-job > setting-text { flex:1 1 172px; }
.qe-settings-view .qe-job .qe-cloud-fields { margin-left:auto; }
.qe-settings-view .qe-job[aria-busy=true] > setting-text { color:var(--qe-accent); }
.qe-settings-view .qe-tg-add-form { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:9px; margin:10px 0 15px; }
.qe-settings-view .qe-tg-add-form > textarea { grid-column:1/-1; }
.qe-settings-view .qe-tg-pack { flex-wrap:wrap; gap:10px; }
.qe-settings-view .qe-tg-pack-label { display:flex; align-items:flex-start; gap:9px; min-width:0; flex:1 1 195px; }
.qe-tg-pack-label > span { min-width:0; }
.qe-settings-view .qe-tg-enabled { accent-color:var(--qe-accent); width:16px; height:16px; flex-shrink:0; margin-top:2px; }
.qe-settings-view .qe-tg-group-form { flex:1 1 325px; }
.qe-settings-view .qe-tg-group-form .qe-tg-group { flex:1 1 88px; }
.qe-settings-view .qe-tg-group-form button { font-size:12px; padding-inline:9px; }
.qe-settings-view [data-tg-pack-action=remove] { color:var(--qe-alert); }
.qe-settings-view .qe-tg-empty { margin:6px 0 14px; }
.qe-settings-view .qe-auto-push-row { border-top: 1px solid var(--qe-line); }
.qe-settings-view .qe-tg-token-form .qe-secret { flex-basis:145px; }
.qe-settings-view .qe-tg-settings .qe-head + .qe-form-row { border-top:0; }
.qe-settings-view .qe-head :is(.qe-pack-count,.qe-group-caption) { overflow-wrap:anywhere; }
.qe-settings-view :is(.qe-input[readonly],[aria-busy=true]:not(.qe-job)) { cursor: progress; }
.qe-settings-view .qe-job [data-tone=good], .qe-settings-view .qe-fields-foot [data-tone=good] { color:var(--qe-good); }
.qe-settings-view .qe-job .qe-cloud-status:empty { display:none; }
.qe-settings-view .qe-location { position:relative; display:flex;gap:10px;align-items:center; }
.qe-settings-view .qe-location > div { flex:1; min-width:0; }
.qe-settings-view .qe-update setting-item { padding-top:15px; }

.qe-settings-view .qe-tg-settings .qe-tg-pack:last-child { padding-bottom:12px; }

.qe-settings-view .qe-jump { color:var(--qe-accent); font:inherit; font-size:12px; margin-top:4px; }
.qe-settings-view .qe-jump:hover { text-decoration:underline; }

@container qe (max-width:700px) {
  .qe-toolbar .qe-tabs > button { padding-inline:7px; }
  .qe-settings-view .qe-form-row { grid-template-columns:minmax(0,1fr); gap:9px; }
  .qe-settings-view .qe-form-row .qe-cloud-fields { justify-content:flex-start; }
  .qe-settings-view .qe-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
  .qe-settings-view .qe-grid > :first-child { grid-column:1/-1; }
}
@container qe (max-width:575px) {
  .qe-settings-view .qe-toolbar { align-items:stretch; flex-direction:column-reverse; gap:9px; }
  .qe-settings-view .qe-finder { flex-basis:auto; height:34px; z-index:3; }
  .qe-settings-view .qe-tabs button { padding-inline:5px; gap:4px; font-size:12px; }
  .qe-provider-tabs { width:100%; }
  .qe-settings-view setting-section { padding-inline:14px; }
  .qe-settings-view setting-item { gap:12px; }
  .qe-settings-view .qe-tg-group-form { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); }
  .qe-settings-view .qe-tg-group-form .qe-tg-group { grid-column: 1/-1; }
  .qe-settings-view .qe-job .qe-cloud-fields { margin-left:0; }
  .qe-settings-view .qe-results { width:100%; }
}
@container qe (max-width:400px) {
  .qe-settings-view .qe-toolbar .qe-tabs button { flex:1; flex-direction:column; height:48px; padding:0 2px; gap:2px; }
  .qe-settings-view .qe-form-row .qe-cloud-fields .qe-secret { flex:1 1 100%; }
  .qe-settings-view .qe-head { gap:7px; }
  .qe-settings-view .qe-head h3 { font-size:14px; }
  .qe-settings-view .qe-grid { grid-template-columns:minmax(0,1fr); }
  .qe-settings-view :is(.qe-action,.qe-cloud-button) { padding-inline:8px; font-size:12px; }
  .qe-settings-view .qe-st-reset { margin-left:0; }
  .qe-settings-view .qe-metrics b { font-size:14px; }
  .qe-settings-view .qe-row-wrap { flex-wrap:wrap; }
  .qe-settings-view .qe-location { align-items:flex-start; }
}
@container qe (max-width:320px) {
  .qe-settings-view .qe-toolbar .qe-tabs button { letter-spacing:0; }
  .qe-settings-view setting-section { padding-inline:12px; }
  .qe-settings-view .qe-head [data-count] { font-size:12px; }
  .qe-settings-view .qe-st-actions { gap:5px; }
  .qe-settings-view .qe-head .qe-group-caption { max-width:43%; text-align:right; }
  .qe-settings-view .qe-tg-group-form { gap:4px; }
}
@media(prefers-reduced-motion:reduce) {
  .qe-settings-view *, .qe-settings-view *::after { transition:none !important; }
}
.qe-nav-item .name { font-size:14px; }
`;
  const style = document.createElement('style');
  style.id = 'qq-enhance-ui-style';
  style.textContent = CSS;
  (document.head || document.documentElement).appendChild(style);

  const paths = {
    features: 'M3 6h5m4 0h9M3 12h10m4 0h4M3 18h2m4 0h12 M12 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm5 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM9 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
    stickers: 'M4 8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v6l-6 6H8a4 4 0 0 1-4-4ZM20 14h-3a3 3 0 0 0-3 3v3M9 9h.1m5 0h.1M8 12q2 3 5 1',
    cloud: 'M6.5 17a4.5 4.5 0 0 1-.8-8.9 6.5 6.5 0 0 1 12.4.3A4.4 4.4 0 0 1 18 17M12 12v9m-3-3 3 3 3-3',
    data: 'M4 6c0-4 16-4 16 0s-16 4-16 0Zm0 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0',
    search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
    close: 'M6 6l12 12M6 18 18 6',
    chat: 'M21 11a8 8 0 0 1-8 8H8l-5 2 1.5-6A8 8 0 0 1 12 3h1a8 8 0 0 1 8 8ZM8 9h8M8 13h5',
    send: 'm3 11 18-8-7 18-3-7-8-3Zm8 3L21 3',
    update: 'M3 11A9 9 0 0 1 18 5l2 2M20 3v4h-4m5 6a9 9 0 0 1-15 6l-2-2m0 4v-4h4m4-9v8m-3-3 3 3 3-3',
    folder: 'M3 7V5a1 1 0 0 1 1-1h5l2 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10h18',
    grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    chevron: 'm6 9 6 6 6-6',
    github: 'M6 9v6M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm12-12a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM9 18a9 9 0 0 0 9-9',
    telegram: 'M3 10 21 3l-4 18-6-5-4 3v-5l10-8-8 9-6-3q-1-1 0-2Z',
    key: 'M13 13a6 6 0 1 0-2-2l-8 8v2h4l2-2v-2h2v-2ZM17 7h.1',
    sync: 'M4 8h16l-4-4m4 12H4l4 4',
    upload: 'M12 16V3m-5 5 5-5 5 5M4 14v4q0 2 2 2h12q2 0 2-2v-4',
    download: 'M12 3v13m-5-5 5 5 5-5M4 15v3q0 2 2 2h12q2 0 2-2v-3',
    eye: 'M2 12q10-15 20 0-10 15-20 0Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    hide: 'M3 3l18 18M8 6q8-3 14 6-1 2-4 4M5 8l-3 4q6 10 15 6M9 10a3 3 0 0 0 5 5',
    remove: 'M3 6h18M9 6V3h6v3M5 6l1 14h12l1-14M10 10v6m4-6v6',
    open: 'M13 4h7v7m0-7L10 14m0-9H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11q2 0 2-2v-4'
  };
  function icon(name, size = 16) {
    return `<svg class="qe-svg" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  }
  const pages = { features: '功能', stickers: '本地表情', cloud: '云同步', data: '数据' };
  const providers = { github: 'GitHub', telegram: 'Telegram' };
  const heading = (glyph, title, tip = '') =>
    `<div class="qe-head"><span class="qe-mark">${icon(glyph, 19)}</span><h3>${title}</h3>${tip}</div>`;
  const count = '<span data-count></span>';
  function buttons(labels) {
    return Object.entries(labels).map(([key, title]) =>
      `<button type="button" id="qe-tab-${key}" data-page="${key}" role="tab" aria-controls="qe-page-${key}">${icon(key)}${title}</button>`).join('');
  }
  const panel = key => `id="qe-page-${key}" data-pane="${key}" role="tabpanel" aria-labelledby="qe-tab-${key}" hidden`;
  function secret(id, label, attrs, prompt) {
    return `<div class="qe-secret"><input id="${id}" class="qe-input ${id}" type="password" ${attrs}
         placeholder="${prompt}" autocomplete="off" spellcheck="false" aria-label="${label}">
       <button type="button" class="qe-reveal" aria-label="显示${label}" aria-pressed="false" data-label="${label}">${icon('eye')}</button></div>`;
  }
  function cloudSwitch(key, label, hint) {
    return `<setting-item><div><setting-text>${label}</setting-text><setting-text data-type="secondary" id="qe-hint-${key}">${hint}</setting-text></div>
      <setting-switch data-cloud-toggle="${key}" role="switch" tabindex="0" aria-label="${label}" aria-describedby="qe-hint-${key}"></setting-switch></setting-item>`;
  }
  const markup = `
    <div class="qe-app">
      <div class="qe-toolbar">
        <div class="qe-tabs" role="tablist" aria-label="设置分区">${buttons(pages)}</div>
        <div class="qe-finder">
          ${icon('search', 17)}
          <input type="search" role="combobox" spellcheck="false" autocomplete="off" placeholder="搜索设置" aria-label="搜索设置"
            aria-expanded="false" aria-controls="qe-results" aria-autocomplete="list" aria-keyshortcuts="Control+k" maxlength="120">
          <kbd aria-hidden="true">Ctrl K</kbd>
          <button type="button" aria-label="清除搜索" hidden>${icon('close', 14)}</button>
          <div id="qe-results" class="qe-results" role="listbox" aria-label="匹配的设置" hidden></div>
        </div>
      </div>
      <div class="qe-feedback" role="status" hidden></div>
      <div class="qe-content">
        <section ${panel('features')}>
          <setting-section>${heading('chat', '会话与浏览', count)}
            <setting-list class="qe-features" data-switches="antiRecall chatPos arkExternal hideQzoneFeed"></setting-list>
          </setting-section>
          <setting-section>${heading('send', '输入与互动', count)}
            <setting-list class="qe-features" data-switches="repeat quoteNoAt pangu pokeNoCd"></setting-list>
          </setting-section>
          <setting-section>
            <setting-list class="qe-features qe-update" data-switches="pauseAutoUpdate"></setting-list>
          </setting-section>
        </section>
        <section ${panel('stickers')}>
          <setting-section>${heading('stickers', '表情与搜索')}
            <setting-list class="qe-features" data-switches="stickers stickerSearch"></setting-list>
          </setting-section>
          <setting-section>${heading('folder', '表情文件夹', '<span class="qe-group-caption qe-dir-kind"></span>')}
            <div class="qe-metrics"><span><b class="qe-groups">—</b>分组</span><span><b class="qe-files">—</b>表情</span><span><b class="qe-favs">—</b>收藏</span></div>
            <button class="qe-path" type="button" aria-expanded="false" aria-label="展开或收起表情文件夹路径">
              ${icon('folder')}<span class="qe-st-dir">读取中…</span>${icon('chevron', 14)}
            </button>
            <div class="qe-actions qe-st-actions">
              <button class="qe-action qe-st-open" type="button">${icon('open', 15)}打开文件夹</button>
              <button class="qe-action qe-st-pick" type="button">更换位置</button>
              <button class="qe-action qe-plain qe-st-reset" type="button" hidden>恢复默认</button>
            </div>
          </setting-section>
          <setting-section>${heading('grid', 'QQ 表情面板', '<span class="qe-group-caption">显示原生入口</span>')}
            <setting-list class="qe-st-list" data-switches="showEmojiSearch showEmojiDefault showEmojiFav"></setting-list>
          </setting-section>
        </section>
        <section ${panel('cloud')}>
          <div class="qe-tabs qe-provider-tabs" role="tablist" aria-label="同步服务">${buttons(providers)}</div>
          <div class="qe-sync-panel qe-cloud-settings" ${panel('github')}>
            <setting-section>
              ${heading('github', 'GitHub 仓库', '<span class="qe-group-caption">本地表情同步</span>')}
              <div class="qe-grid">
                <label>仓库<input id="qe-cloud-repo" class="qe-input" data-cloud-field="cloudRepo" placeholder="owner/repo" aria-label="GitHub 仓库" autocomplete="off" spellcheck="false"></label>
                <label>分支<input class="qe-input qe-cloud-branch" data-cloud-field="cloudBranch" placeholder="main" aria-label="GitHub 分支" autocomplete="off" spellcheck="false"></label>
                <label>子目录<input class="qe-input" data-cloud-field="cloudPath" placeholder="留空使用根目录" aria-label="仓库子目录" autocomplete="off" spellcheck="false"></label>
              </div>
              <div class="qe-fields-foot"><span class="qe-field-state" role="status">移开焦点时自动保存</span>
                <button type="button" class="qe-cloud-button qe-cloud-save-fields">保存设置</button></div>
              <setting-item class="qe-form-row">
                <div>
                  <label for="qe-cloud-token">GitHub Token</label>
                  <setting-text data-type="secondary" class="qe-cloud-token-info" aria-live="polite">读取中…</setting-text>
                  <setting-text data-type="secondary">仅为目标仓库授予 Contents 读写权限。</setting-text>
                </div>
                <div class="qe-cloud-fields">
                  ${secret('qe-cloud-token', 'GitHub Token', '', '粘贴新的 Token')}
                  <button type="button" class="qe-cloud-button" data-cloud-token="save">保存 Token</button>
                  <button type="button" class="qe-cloud-button qe-plain" data-cloud-token="clear">清除</button>
                </div>
              </setting-item>
              <setting-item class="qe-form-row">
                <div>
                  <label for="qe-cloud-proxy">代理地址</label>
                  <setting-text data-type="secondary">留空使用环境代理，未配置时直连。</setting-text>
                </div>
                ${secret('qe-cloud-proxy', 'GitHub 代理地址', 'data-cloud-field="cloudProxy"', '可选，如 http://127.0.0.1:7890')}
              </setting-item>
            </setting-section>
            <setting-section>
              ${heading('sync', '同步选项')}
              ${cloudSwitch('cloudAutoPull', '启动时自动从云端拉取', '启动 QQ 后，将云端更新带到本地。')}
              ${cloudSwitch('cloudMirrorDelete', '同步删除（镜像模式）', '开启后会删除目标端多余的图片，保留其他文件。默认只新增或更新。')}
              <div class="qe-job">
                <setting-text class="qe-cloud-status" role="status">读取中…</setting-text>
                <div class="qe-cloud-fields">
                  <button type="button" class="qe-cloud-button qe-plain" data-cloud-action="test">测试连接</button>
                  <button type="button" class="qe-cloud-button" data-cloud-action="pull">${icon('download')}从云端拉取</button>
                  <button type="button" class="qe-cloud-button qe-primary" data-cloud-action="push">${icon('upload')}保存到云端</button>
                </div>
              </div>
            </setting-section>
          </div>
          <div class="qe-sync-panel qe-cloud-settings qe-tg-settings" ${panel('telegram')}>
            <setting-section>${heading('telegram', 'Telegram 连接')}
              <setting-item class="qe-form-row">
                <div>
                  <label for="qe-tg-token">Telegram Bot Token</label>
                  <setting-text class="qe-tg-token-info" data-type="secondary" aria-live="polite">读取中…</setting-text>
                  <setting-text data-type="secondary">通过 @BotFather 的 /newbot 获取。</setting-text>
                </div>
                <form class="qe-cloud-fields qe-tg-token-form">
                  ${secret('qe-tg-token', 'Telegram Bot Token', 'required', '粘贴新的 Bot Token')}
                  <button type="submit" class="qe-cloud-button">保存 Token</button>
                  <button type="button" class="qe-cloud-button qe-plain" data-tg-action="clear">清除</button>
                  <button type="button" class="qe-cloud-button" data-tg-action="test">测试连接</button>
                </form>
              </setting-item>
              <setting-item class="qe-form-row">
                <div><label for="qe-tg-proxy">Telegram 代理地址</label>
                  <setting-text class="qe-tg-tools" data-type="secondary" aria-live="polite">正在检查转码环境…</setting-text></div>
                ${secret('qe-tg-proxy', 'Telegram 代理地址', '', '留空沿用 GitHub 或系统代理')}
              </setting-item>
            </setting-section>
            <setting-section>${heading('stickers', '贴纸包', '<span class="qe-group-caption qe-pack-count"></span>')}
              <label for="qe-tg-input" class="qe-caption" id="qe-tg-input-hint">多个链接或包名用换行、逗号或空格分隔。</label>
              <form class="qe-cloud-fields qe-tg-add-form">
                <textarea id="qe-tg-input" class="qe-input" aria-label="添加贴纸包" placeholder="粘贴 t.me/addstickers/… 链接或贴纸包名" rows="2" aria-describedby="qe-tg-input-hint" required spellcheck="false"></textarea>
                <input id="qe-tg-group" class="qe-input" placeholder="分组名，留空使用贴纸包标题" maxlength="80" aria-label="自定义分组名">
                <button type="submit" class="qe-cloud-button">添加</button>
              </form>
              <setting-text data-type="secondary" class="qe-tg-empty">从 Telegram 贴纸包菜单复制链接，粘贴到上方即可添加。</setting-text>
              <div class="qe-tg-packs"></div>
              <setting-item class="qe-auto-push-row">
                <div><label for="qe-tg-auto-push">同步后自动保存到 GitHub</label>
                  <setting-text class="qe-tg-cloud-info" data-type="secondary">正在读取 GitHub 设置…</setting-text>
                  <button type="button" class="qe-jump">配置 GitHub</button></div>
                <input id="qe-tg-auto-push" type="checkbox" role="switch" class="qe-switch">
              </setting-item>
              <div class="qe-job">
                <setting-text class="qe-cloud-status qe-tg-status" role="status">读取中…</setting-text>
                <button type="button" class="qe-cloud-button qe-primary qe-tg-primary" data-tg-action="sync">同步已勾选的贴纸包</button>
              </div>
            </setting-section>
          </div>
        </section>
        <section ${panel('data')}>
          <setting-section>
            ${heading('data', '防撤回数据', '<span class="qe-group-caption qe-ar-mode"></span>')}
            <div class="qe-metrics qe-stats" role="status">
              <span><b class="qe-saved">—</b>已保存原文</span>
              <span><b class="qe-recalled">—</b>撤回标记</span>
              <span><b class="qe-bytes">—</b>占用空间</span>
            </div>
            <setting-item class="qe-row-wrap">
              <div>
                <setting-text>清空本地记录</setting-text>
                <setting-text data-type="secondary" id="qe-clear-help">仅清除插件保存的原文和撤回标记，保留 QQ 聊天记录。此操作无法撤销。</setting-text>
                <button type="button" class="qe-jump">管理防撤回</button>
              </div>
              <button type="button" class="qe-action qe-danger qe-clear" aria-describedby="qe-clear-help">${icon('remove')}清空</button>
            </setting-item>
          </setting-section>
        </section>
      </div>
    </div>`;

  // Search metadata is authored here. Never index the rendered DOM, proxy
  // addresses, saved settings, sync logs, pack titles or local file paths.
  const fields = [
    ['stickers', '表情文件夹', '.qe-path', '打开 更换 位置 分组 路径 收藏 目录 恢复默认'],
    ['github', 'GitHub 仓库', '#qe-cloud-repo', '同步 远程 owner repo 保存设置'],
    ['github', 'GitHub 分支', '.qe-cloud-branch', 'branch main'],
    ['github', '仓库子目录', '[data-cloud-field=cloudPath]', '路径 文件夹'],
    ['github', 'GitHub Token', '#qe-cloud-token', '密钥 令牌 鉴权 加密 PAT'],
    ['github', 'GitHub 代理地址', '#qe-cloud-proxy', '网络 proxy'],
    ['github', '启动时自动从云端拉取', '[data-cloud-toggle=cloudAutoPull]', '自动同步 开机'],
    ['github', '同步删除（镜像模式）', '[data-cloud-toggle=cloudMirrorDelete]', '清理'],
    ['github', '测试 GitHub 连接', '[data-cloud-action=test]', '检查'],
    ['github', '从云端拉取', '[data-cloud-action=pull]', '下载 同步'],
    ['github', '保存到云端', '[data-cloud-action=push]', '上传 同步'],
    ['telegram', 'Telegram Bot Token', '#qe-tg-token', 'tg 机器人 密钥 令牌 BotFather'],
    ['telegram', 'Telegram 代理地址', '#qe-tg-proxy', 'tg 网络 proxy 转码 环境'],
    ['telegram', '测试 Telegram 连接', '[data-tg-action=test]', 'tg 检查'],
    ['telegram', '添加贴纸包', '#qe-tg-input', 'tg 下载 链接 分组 贴图'],
    ['telegram', '同步后自动保存到 GitHub', '#qe-tg-auto-push', 'tg 联动 同步'],
    ['telegram', '同步已勾选的贴纸包', '[data-tg-action=sync]', 'tg 同步 选中'],
    ['data', '清空防撤回数据', '.qe-clear', '原文 清理 清除 消息 标记 空间 存储']
  ];
  function setupNavigation(view) {
    const q = selector => view.querySelector(selector);
    const scroll = q('.qe-content');
    const find = q('.qe-finder input'), clear = q('.qe-finder button');
    const results = q('.qe-results'), shortcut = q('.qe-finder kbd');
    const rows = [...fields];
    for (const [key, title, description] of FEATURES)
      rows.push([key === 'stickers' || key === 'stickerSearch' ? 'stickers' : 'features', title, '[data-feature="' + key + '"]', description]);
    for (const [key, name] of NATIVE_TABS)
      rows.push(['stickers', '表情面板显示「' + name + '」', '[data-feature="' + key + '"]', '原生入口 隐藏']);
    const groups = [...view.querySelectorAll('.qe-tabs')];
    function select(group, key) {
      for (const tab of group.children) {
        const active = key === tab.dataset.page;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        q('#' + tab.getAttribute('aria-controls')).hidden = !active;
      }
    }
    function show(key) {
      const provider = Object.hasOwn(providers, key);
      select(groups[0], provider ? 'cloud' : key);
      if (provider) select(groups[1], key);
      scroll.scrollTop = 0;
      resetSearch();
      hideSecrets();
      q('.qe-feedback').hidden = true;
      view.dispatchEvent(new Event('qe-navigate'));
    }
    for (const group of groups) {
      const list = [...group.children];
      select(group, list[0].dataset.page);
      list.forEach((tab, i) => {
        tab.addEventListener('click', () => show(tab.dataset.page));
        tab.addEventListener('keydown', e => {
          const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
          if (!Number.isInteger(next)) return;
          e.preventDefault();
          const selected = list[(next + list.length) % list.length];
          show(selected.dataset.page);
          selected.focus();
        });
      });
    }
    function hideSecrets() {
      for (const b of view.querySelectorAll('.qe-reveal[aria-pressed=true]')) mask(b, true);
    }
    function mask(button, hidden) {
      button.previousElementSibling.type = hidden ? 'password' : 'text';
      button.setAttribute('aria-pressed', String(!hidden));
      button.setAttribute('aria-label', (hidden ? '显示' : '隐藏') + button.dataset.label);
      button.innerHTML = icon(hidden ? 'eye' : 'hide');
    }
    for (const button of view.querySelectorAll('.qe-reveal')) {
      button.addEventListener('click', () => mask(button, button.getAttribute('aria-pressed') === 'true'));
      button.parentElement.addEventListener('focusout', e => {
        if (!button.parentElement.contains(e.relatedTarget)) mask(button, true);
      });
    }
    function jump(key, selector) {
      show(key);
      const node = q(selector);
      if (!node) return;
      const target = node.disabled ? node.closest('setting-item,.qe-job,setting-section') : node;
      if (target !== node && target) target.tabIndex = -1;
      (target || node).focus({ preventScroll: true });
      node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    q('.qe-tg-settings .qe-jump').onclick = () => jump('github', '#qe-cloud-repo');
    q('#qe-page-data .qe-jump').onclick = () => jump('features', '[data-feature=antiRecall]');
    let cursor = 0, matches = [];
    function closeResults() {
      results.hidden = true;
      find.setAttribute('aria-expanded', 'false');
      find.removeAttribute('aria-activedescendant');
    }
    function resetSearch() {
      closeResults();
      find.value = '';
      clear.hidden = true;
      shortcut.hidden = false;
      results.replaceChildren();
    }
    function highlight(n) {
      if (!matches.length) return;
      cursor = (n + matches.length) % matches.length;
      const selected = results.children[cursor];
      for (const item of results.children) item.setAttribute('aria-selected', String(item === selected));
      find.setAttribute('aria-activedescendant', selected.id);
      selected.scrollIntoView({ block: 'nearest' });
    }
    function choose(index) {
      const row = matches[index];
      if (row) jump(row[0], row[2]);
    }
    function search() {
      const query = find.value.toLowerCase().trim();
      if (!query) { closeResults(); clear.hidden = true; shortcut.hidden = false; return; }
      const terms = query.split(/\s+/);
      const rank = ([, title, , synonyms]) => {
        const label = title.toLowerCase();
        if (label === query) return 0;
        if (label.startsWith(query)) return 1;
        if (label.includes(query)) return 2;
        return synonyms.toLowerCase().includes(query) ? 3 : 4;
      };
      matches = rows.filter(([key, title, , synonyms]) => {
        const name = (pages[key] || '云同步 ' + providers[key]) + ' ' + title + ' ' + synonyms;
        return terms.every(q => name.toLowerCase().includes(q));
      }).sort((a, b) => rank(a) - rank(b));
      results.replaceChildren();
      matches.forEach(([key, name], index) => {
        const item = document.createElement('div');
        item.id = 'qe-result-' + index;
        item.setAttribute('role', 'option');
        item.innerHTML = icon(key) + '<span></span><small></small>';
        item.querySelector('span').textContent = name;
        item.querySelector('small').textContent = pages[key] || providers[key];
        item.addEventListener('pointerdown', e => e.preventDefault());
        item.addEventListener('click', () => choose(index));
        item.addEventListener('mousemove', () => { if (index !== cursor) highlight(index); });
        results.appendChild(item);
      });
      if (!matches.length) results.innerHTML = '<div class="qe-empty-results" role="status">没有匹配的设置，试试「表情」或「同步」</div>';
      results.hidden = clear.hidden = false;
      shortcut.hidden = true;
      find.setAttribute('aria-expanded', 'true');
      find.removeAttribute('aria-activedescendant');
      highlight(0);
    }
    find.addEventListener('input', search);
    find.addEventListener('focus', search);
    clear.onclick = () => { resetSearch(); find.focus(); };
    q('.qe-finder').addEventListener('focusout', e => {
      if (!q('.qe-finder').contains(e.relatedTarget)) closeResults();
    });
    find.addEventListener('keydown', e => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); resetSearch(); }
      else if (!results.hidden && ['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) {
        e.preventDefault(); e.stopPropagation();
        if (e.key === 'Enter') choose(cursor);
        else highlight(cursor + (e.key === 'ArrowDown' ? 1 : -1));
      }
    });
    view.addEventListener('qe-hide', () => { hideSecrets(); resetSearch(); });
    return () => { find.focus(); find.select(); };
  }

  async function onSettingWindowCreated(view) {
    let cfg = config, failed = false;
    try { cfg = (await api.getConfig()) || cfg; } catch { failed = true; }
    view.innerHTML = markup;
    const q = selector => view.querySelector(selector);
    const feedback = q('.qe-feedback');
    function message(text, error = false) {
      feedback.dataset.tone = error ? 'error' : 'info';
      feedback.textContent = text;
      feedback.hidden = !text;
    }
    if (failed) message('未能读取配置，正在显示上次可用的设置。', true);
    const definitions = new Map(FEATURES.map(([key, name, hint]) => [key, { name, hint }]));
    for (const [key, name] of NATIVE_TABS) definitions.set(key, { name, hint: '', native: true });
    const switches = new Map();
    const enabled = key => definitions.get(key).native ? cfg[key] !== false : !!cfg[key];
    function draw() {
      for (const [key, control] of switches) {
        const on = enabled(key);
        const locked = key === 'stickerSearch' && !cfg.stickers;
        control.setAttribute('aria-checked', String(on));
        control.toggleAttribute('is-active', on);
        control.setAttribute('aria-disabled', String(locked || control.hasAttribute('aria-busy')));
        control.parentElement.classList.toggle('qe-row-disabled', locked);
        if (key === 'stickerSearch') {
          q('#qe-hint-stickerSearch').textContent = locked
            ? '先开启本地表情包。重新开启后会沿用这里的选择。' : definitions.get(key).hint;
        }
      }
      for (const summary of view.querySelectorAll('[data-count]')) {
        const all = summary.closest('setting-section').querySelectorAll('[data-feature]');
        summary.textContent = '已开启 ' + [...all].filter(b => b.hasAttribute('is-active')).length + ' / ' + all.length;
      }
      q('.qe-ar-mode').textContent = cfg.antiRecall ? '防撤回已开启' : '防撤回已关闭';
    }
    for (const list of view.querySelectorAll('[data-switches]')) {
      for (const key of list.dataset.switches.split(' ')) {
        const { name, hint } = definitions.get(key);
        const row = document.createElement('setting-item');
        row.innerHTML = '<div><setting-text></setting-text></div><setting-switch role="switch" tabindex="0"></setting-switch>';
        row.querySelector('setting-text').textContent = name;
        const control = row.querySelector('setting-switch');
        control.dataset.feature = key;
        control.setAttribute('aria-label', name);
        if (hint) {
          const note = document.createElement('setting-text');
          note.dataset.type = 'secondary';
          note.id = 'qe-hint-' + key;
          note.textContent = hint;
          control.setAttribute('aria-describedby', note.id);
          row.firstElementChild.append(note);
        }
        if (key === 'pauseAutoUpdate') {
          const copy = row.firstElementChild;
          const group = document.createElement('div');
          group.className = 'qe-location';
          group.innerHTML = '<span class="qe-mark">' + icon('update', 19) + '</span>';
          group.append(copy);
          row.prepend(group);
        }
        switches.set(key, control);
        control.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); control.click(); }
        });
        control.addEventListener('click', async () => {
          if (control.getAttribute('aria-disabled') === 'true') return;
          const next = !enabled(key);
          control.setAttribute('aria-busy', 'true');
          control.setAttribute('aria-disabled', 'true');
          control.toggleAttribute('is-active', next);
          control.setAttribute('aria-checked', String(next));
          try {
            cfg = await api.setConfig({ [key]: next });
            message('');
          } catch {
            message('保存「' + name + '」失败，已恢复原设置。', true);
          } finally {
            control.removeAttribute('aria-busy');
            draw();
          }
        });
        list.append(row);
      }
    }
    draw();
    api.onConfigChanged(next => {
      if (next && view.isConnected) { cfg = next; draw(); }
    });
    installCloudSettings(view, cfg);
    installTelegramSettings(view, cfg);
    let dirGeneration = 0;
    const format = n => Number(n || 0).toLocaleString('zh-CN');
    const refreshDir = async () => {
      const ticket = ++dirGeneration;
      try {
        const data = await api.stickerList();
        if (ticket !== dirGeneration) return;
        q('.qe-groups').textContent = format(data.groups.length);
        q('.qe-files').textContent = format(data.groups.reduce((n, g) => n + g.files.length, 0));
        q('.qe-favs').textContent = format(data.favs.length);
        q('.qe-st-dir').textContent = data.root;
        q('.qe-dir-kind').textContent = data.isDefault ? '默认位置' : '自定义位置';
        q('.qe-st-reset').hidden = data.isDefault;
      } catch {
        if (ticket === dirGeneration) q('.qe-st-dir').textContent = '暂时无法读取表情文件夹';
      }
    };
    const busyButton = (button, action, error) => {
      button.addEventListener('click', async () => {
        if (button.disabled) return;
        button.disabled = true;
        try { message(''); await action(); } catch { message(error, true); }
        finally { button.disabled = false; }
      });
    };
    q('.qe-path').onclick = e => {
      const button = e.currentTarget;
      button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'));
    };
    busyButton(q('.qe-st-open'), async () => {
      const reason = await api.stickerOpenDir();
      if (reason) throw new Error();
    }, '无法打开表情文件夹，请检查路径。');
    busyButton(q('.qe-st-pick'), async () => {
      const picked = await api.stickerPickDir();
      if (picked) { cfg = picked; await refreshDir(); }
    }, '未能更换表情文件夹，原位置已保留。');
    busyButton(q('.qe-st-reset'), async () => {
      cfg = await api.setConfig({ stickerDir: '' });
      await refreshDir();
    }, '恢复默认位置失败，请重试。');
    const refreshStats = async () => {
      try {
        const stats = await api.stats();
        q('.qe-saved').textContent = format(stats.saved);
        q('.qe-recalled').textContent = format(stats.recalled);
        q('.qe-bytes').textContent = fmtBytes(stats.bytes);
      } catch { q('.qe-saved').textContent = '读取失败'; }
    };
    const clear = q('.qe-clear'), initial = clear.innerHTML;
    let expiry;
    function disarm() {
      clearTimeout(expiry);
      expiry = null;
      clear.innerHTML = initial;
      clear.removeAttribute('data-confirm');
    }
    view.addEventListener('qe-hide', disarm);
    view.addEventListener('qe-navigate', disarm);
    busyButton(clear, async () => {
      if (!expiry) {
        clear.textContent = '确定清空？';
        clear.dataset.confirm = 'true';
        expiry = setTimeout(disarm, 3000);
        return;
      }
      disarm();
      const n = await api.clearSaved();
      await refreshStats();
      message('已清理 ' + format(n) + ' 条保存的原文。');
    }, '清理失败，请稍后重试。');
    refreshDir();
    refreshStats();
    return setupNavigation(view);
  }
  window.__qeRenderSettings = onSettingWindowCreated;

  let attempts = 0;
  function mount() {
    const tab = document.querySelector('.setting-tab');
    const sample = tab?.querySelector('.nav-bar .nav-item');
    const main = document.querySelector('.setting-main .setting-main__content');
    const original = main?.querySelector('.q-scroll-view');
    const title = document.querySelector('.setting-main .setting-title');
    if (!sample || !main || !original || !title) {
      if (attempts++ < 60) setTimeout(mount, 250);
      return;
    }
    if (tab.querySelector('.qe-nav-item')) return;
    const nav = sample.cloneNode(true);
    nav.classList.remove('nav-item-active');
    nav.classList.add('qe-nav-item');
    nav.removeAttribute('data-slug');
    nav.removeAttribute('id');
    (nav.querySelector('.name') || nav).textContent = 'QQ 增强';
    nav.setAttribute('aria-label', 'QQ 增强');
    nav.setAttribute('aria-controls', 'qe-settings-pane');
    nav.removeAttribute('aria-selected');
    nav.removeAttribute('aria-current');
    if (!nav.matches('button,a[href]')) {
      if (!nav.hasAttribute('role')) nav.setAttribute('role', 'button');
      nav.tabIndex = 0;
      nav.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); nav.click(); }
      });
    }
    const group = document.createElement('div');
    group.className = 'nav-bar qe-nav';
    group.appendChild(nav);
    tab.appendChild(group);
    const view = document.createElement('div');
    view.id = 'qe-settings-pane';
    view.className = 'q-scroll-view scroll-view--show-scrollbar qe-settings-view';
    view.style.display = 'none';
    main.appendChild(view);
    let titleNode, savedTitle, rendering, focusSearch;
    let sequence = 0;
    nav.addEventListener('click', () => {
      sequence++;
      if (!rendering) {
        view.textContent = '正在读取设置…';
        rendering = onSettingWindowCreated(view).then(focus => {
          focusSearch = focus;
          view.dataset.ready = '1';
        }).catch(() => {
          rendering = null;
          view.textContent = '设置加载失败，请再次点击「QQ 增强」重试。';
        });
      }
      original.style.display = 'none';
      view.style.display = 'block';
      // Only the native text node changes; QQ owns the icon and comment nodes.
      const text = [...title.childNodes].find(n => n.nodeType === 3 && n.nodeValue.trim());
      if (text && text !== titleNode) {
        titleNode = text;
        savedTitle = text.nodeValue;
        titleNode.nodeValue = ' QQ 增强';
      }
      tab.querySelectorAll('.nav-item-active').forEach(item => item.classList.remove('nav-item-active'));
      nav.classList.add('nav-item-active');
      nav.setAttribute('aria-current', 'page');
    });
    tab.addEventListener('click', event => {
      const item = event.target.closest?.('.nav-item');
      if (!item || item === nav || view.style.display === 'none') return;
      const ticket = ++sequence;
      view.dispatchEvent(new Event('qe-hide'));
      view.style.display = 'none';
      original.style.display = 'block';
      nav.classList.remove('nav-item-active');
      nav.removeAttribute('aria-current');
      if (titleNode?.isConnected) titleNode.nodeValue = savedTitle;
      titleNode = null;
      queueMicrotask(() => {
        if (ticket === sequence && !tab.querySelector('.nav-item-active') && item.isConnected)
          item.classList.add('nav-item-active');
      });
    }, true);
    document.addEventListener('keydown', event => {
      if (event.ctrlKey && event.key?.toLowerCase() === 'k' && !event.altKey && !event.isComposing &&
          focusSearch && view.isConnected && view.getClientRects().length && nav.classList.contains('nav-item-active')) {
        event.preventDefault();
        event.stopPropagation();
        focusSearch();
      }
    }, true);
  }
  mount();
})();
