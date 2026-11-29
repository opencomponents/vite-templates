/**
 * Client-side dev panel served at `/__oc/panel.js`.
 *
 * This module only holds a string: it is never executed by the server. Keeping
 * the panel dependency-free means it can be dropped into any preview page
 * without touching the component bundle or Vite's module graph.
 */
export const devPanelJs = `(function () {
  'use strict';

  var CSS = [
    '*{box-sizing:border-box;}',
    ':host{all:initial;}',
    '.wrap{display:flex;flex-direction:column;align-items:flex-end;gap:8px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;font-size:12px;color:#1f2430;}',
    '.pill{display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border:1px solid #ccd3df;border-radius:999px;background:#fff;color:#1f2430;font:inherit;font-size:12px;line-height:1;cursor:pointer;box-shadow:0 4px 14px rgba(15,23,42,.16);}',
    '.pill:hover{background:#f6f8fb;}',
    '.dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#d9480f;}',
    '.card{display:flex;flex-direction:column;width:300px;max-height:60vh;overflow:hidden;background:#fff;border:1px solid #ccd3df;border-radius:10px;box-shadow:0 12px 32px rgba(15,23,42,.22);}',
    '.hidden{display:none !important;}',
    '.head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid #e6eaf1;}',
    '.title{font-weight:600;font-size:12px;}',
    '.meta{margin-top:2px;color:#6b7280;font-size:11px;word-break:break-word;}',
    '.close{padding:0 2px;border:0;background:transparent;color:#6b7280;font-size:16px;line-height:1;cursor:pointer;}',
    '.close:hover{color:#111827;}',
    '.rows{display:flex;flex-direction:column;gap:12px;padding:10px 12px;overflow:auto;}',
    '.row{display:flex;flex-direction:column;gap:4px;padding-left:6px;border-left:2px solid transparent;}',
    '.row.missing{border-left-color:#d9480f;background:#fff7f2;}',
    '.row-top{display:flex;align-items:center;flex-wrap:wrap;gap:6px;}',
    '.name{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;font-weight:600;}',
    '.badge{padding:2px 5px;border-radius:4px;background:#eef1f6;color:#475569;font-size:10px;line-height:1;}',
    '.badge.required{background:#fff0f0;color:#b42318;}',
    '.badge.optional{background:#eef6ff;color:#1d4ed8;}',
    '.chip{color:#b42318;font-size:10px;font-weight:600;}',
    '.desc{color:#6b7280;font-size:11px;line-height:1.35;}',
    '.hint{color:#94a3b8;font-size:10px;}',
    'input,select{width:100%;padding:5px 7px;border:1px solid #ccd3df;border-radius:6px;background:#fff;color:#1f2430;font:inherit;font-size:12px;}',
    'input:focus,select:focus{outline:2px solid #bfdbfe;outline-offset:1px;border-color:#60a5fa;}',
    '.empty{color:#6b7280;font-size:11px;}',
    '.foot{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-top:1px solid #e6eaf1;}',
    '.actions{display:flex;gap:8px;}',
    'button.action{padding:5px 10px;border:1px solid #ccd3df;border-radius:6px;background:#fff;color:#1f2430;font:inherit;font-size:11px;cursor:pointer;}',
    'button.action:hover{background:#f6f8fb;}',
    'button.action.primary{background:#1d4ed8;border-color:#1d4ed8;color:#fff;}',
    'button.action.primary:hover{background:#1e40af;}',
    '.errors{padding:0 12px 10px;color:#b42318;font-size:11px;line-height:1.4;}',
    '.linkbtn{padding:0;border:0;background:transparent;color:#1d4ed8;font:inherit;font-size:11px;text-decoration:underline;cursor:pointer;}',
    '.mocks{padding:8px 12px 10px;border-top:1px solid #e6eaf1;color:#94a3b8;font-size:10px;line-height:1.35;word-break:break-word;}'
  ].join('');

  function boot() {
    try {
      if (document.querySelector('[data-oc-dev-panel]')) return;

      var island = document.getElementById('__oc_params__');
      if (!island) return;

      var payload;
      try {
        payload = JSON.parse(island.textContent || '');
      } catch (error) {
        return;
      }
      if (
        !payload ||
        typeof payload !== 'object' ||
        !Array.isArray(payload.parameters)
      ) {
        return;
      }

      var query;
      try {
        query = new URLSearchParams(window.location.search || '');
      } catch (error) {
        query = new URLSearchParams('');
      }

      var host = document.createElement('div');
      host.setAttribute('data-oc-dev-panel', '');
      host.style.cssText =
        'position:fixed;bottom:16px;right:16px;z-index:2147483647;';

      var shadow = host.attachShadow({ mode: 'open' });

      var style = document.createElement('style');
      style.textContent = CSS;
      shadow.appendChild(style);

      var wrap = document.createElement('div');
      wrap.className = 'wrap';
      shadow.appendChild(wrap);

      var pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'pill';
      pill.title =
        (payload.name ? String(payload.name) : 'OC component parameters') +
        ' (Alt+P)';
      pill.setAttribute('aria-expanded', 'false');
      pill.setAttribute('aria-controls', 'oc-dev-card');

      var pillLabel = document.createElement('span');
      pillLabel.textContent = '⚙ OC params';
      pill.appendChild(pillLabel);

      // Always created; refreshMissing shows it while a required value is
      // empty. This keeps the warning live instead of baked in at load.
      var dot = document.createElement('span');
      dot.className = 'dot hidden';
      dot.setAttribute('aria-hidden', 'true');
      pill.appendChild(dot);
      wrap.appendChild(pill);

      var card = document.createElement('div');
      card.className = 'card hidden';
      card.id = 'oc-dev-card';
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-label', 'OC dev parameters');

      var head = document.createElement('div');
      head.className = 'head';

      var headText = document.createElement('div');
      var title = document.createElement('div');
      title.className = 'title';
      title.textContent = 'OC dev · parameters';
      var meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent =
        String(payload.name || 'component') +
        (payload.version ? ' · v' + String(payload.version) : '');
      headText.appendChild(title);
      headText.appendChild(meta);

      var close = document.createElement('button');
      close.type = 'button';
      close.className = 'close';
      close.setAttribute('aria-label', 'Close parameters panel');
      close.textContent = '×';

      head.appendChild(headText);
      head.appendChild(close);
      card.appendChild(head);

      var rows = document.createElement('div');
      rows.className = 'rows';

      var fields = [];

      if (payload.parameters.length === 0) {
        var empty = document.createElement('div');
        empty.className = 'empty';
        empty.textContent = 'No parameters declared';
        rows.appendChild(empty);
      }

      payload.parameters.forEach(function (rawParam) {
        var param = rawParam && typeof rawParam === 'object' ? rawParam : {};
        var name = String(param.name || '');
        if (!name) return;

        var type =
          param.type === 'number' || param.type === 'boolean'
            ? param.type
            : 'string';
        var mandatory = param.mandatory === true;
        var example = param.example === undefined ? null : param.example;
        var fallback = param.default === undefined ? null : param.default;
        var hint = example !== null ? example : fallback;

        var row = document.createElement('div');
        row.className = 'row';

        var top = document.createElement('div');
        top.className = 'row-top';

        var nameEl = document.createElement('span');
        nameEl.className = 'name';
        nameEl.textContent = name;
        top.appendChild(nameEl);

        var typeBadge = document.createElement('span');
        typeBadge.className = 'badge';
        typeBadge.textContent = type;
        top.appendChild(typeBadge);

        var requiredBadge = document.createElement('span');
        requiredBadge.className = 'badge ' + (mandatory ? 'required' : 'optional');
        requiredBadge.textContent = mandatory ? 'required' : 'optional';
        top.appendChild(requiredBadge);

        var chip = document.createElement('span');
        chip.className = 'chip hidden';
        chip.textContent = 'missing';
        top.appendChild(chip);
        row.appendChild(top);

        if (param.description) {
          var desc = document.createElement('div');
          desc.className = 'desc';
          desc.textContent = String(param.description);
          row.appendChild(desc);
        }

        var initial = query.get(name);
        if (initial === null) initial = '';

        var input;
        if (type === 'boolean') {
          input = document.createElement('select');
          [
            ['', '(unset)'],
            ['true', 'true'],
            ['false', 'false']
          ].forEach(function (choice) {
            var option = document.createElement('option');
            option.value = choice[0];
            option.textContent = choice[1];
            input.appendChild(option);
          });
          if (initial === '1') initial = 'true';
          if (initial === '0') initial = 'false';
          input.value =
            initial === 'true' || initial === 'false' ? initial : '';
        } else {
          input = document.createElement('input');
          input.type = type === 'number' ? 'number' : 'text';
          input.value = initial;
          if (hint !== null) input.placeholder = String(hint);
          else if (mandatory) input.placeholder = 'required';
        }
        input.name = name;
        input.setAttribute('aria-label', name);
        row.appendChild(input);

        if (hint !== null) {
          var hintEl = document.createElement('div');
          hintEl.className = 'hint';
          hintEl.textContent =
            (example !== null ? 'example: ' : 'default: ') + String(hint);
          row.appendChild(hintEl);
        }

        rows.appendChild(row);
        fields.push({
          name: name,
          param: param,
          input: input,
          row: row,
          chip: chip
        });
        input.addEventListener('input', refreshMissing);
        input.addEventListener('change', refreshMissing);
      });

      card.appendChild(rows);

      var errors = document.createElement('div');
      errors.className = 'errors hidden';
      card.appendChild(errors);

      var foot = document.createElement('div');
      foot.className = 'foot';

      var reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'action';
      reset.textContent = 'Reset';

      var actions = document.createElement('div');
      actions.className = 'actions';

      var copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'action';
      copy.textContent = 'Copy link';

      var apply = document.createElement('button');
      apply.type = 'button';
      apply.className = 'action primary';
      apply.textContent = 'Apply';

      actions.appendChild(copy);
      actions.appendChild(apply);
      foot.appendChild(reset);
      foot.appendChild(actions);
      card.appendChild(foot);

      var mockedPlugins = [];
      if (Array.isArray(payload.mockedPlugins)) {
        payload.mockedPlugins.forEach(function (pluginName) {
          if (pluginName === undefined || pluginName === null) return;
          var label = String(pluginName);
          if (label) mockedPlugins.push(label);
        });
      }

      if (mockedPlugins.length > 0) {
        var mocks = document.createElement('div');
        mocks.className = 'mocks';
        mocks.textContent =
          String(mockedPlugins.length) +
          (mockedPlugins.length === 1
            ? ' plugin mocked: '
            : ' plugins mocked: ') +
          mockedPlugins.join(', ');
        card.appendChild(mocks);
      }

      wrap.appendChild(card);

      var force = false;
      var open = false;
      var copyTimer = null;

      function isEmptyField(field) {
        var value = field.input.value;
        return value === undefined || value === null || String(value) === '';
      }

      // Same rule Apply uses: required, empty and with no fallback to resolve.
      function isMissingNow(field) {
        var param = field.param;
        return (
          isEmptyField(field) &&
          param.mandatory === true &&
          param.example === undefined &&
          param.default === undefined
        );
      }

      function refreshMissing() {
        var anyMissing = false;

        fields.forEach(function (field) {
          var missing = isMissingNow(field);
          if (missing) anyMissing = true;
          field.row.className = missing ? 'row missing' : 'row';
          field.chip.className = missing ? 'chip' : 'chip hidden';
        });

        dot.className = anyMissing ? 'dot' : 'dot hidden';
        return anyMissing;
      }

      function collect() {
        var params = new URLSearchParams();
        var missingNames = [];

        fields.forEach(function (field) {
          var value = String(
            field.input.value === undefined || field.input.value === null
              ? ''
              : field.input.value
          );
          if (value === '') {
            var param = field.param;
            if (
              param.mandatory === true &&
              param.example === undefined &&
              param.default === undefined
            ) {
              missingNames.push(field.name);
            }
            return;
          }
          params.set(field.name, value);
        });

        return { params: params, missingNames: missingNames };
      }

      function clearErrors() {
        errors.textContent = '';
        errors.className = 'errors hidden';
      }

      function showMissing(names) {
        errors.textContent = '';
        var label = document.createElement('div');
        label.textContent = 'Missing required: ' + names.join(', ');
        errors.appendChild(label);

        var anyway = document.createElement('button');
        anyway.type = 'button';
        anyway.className = 'linkbtn';
        anyway.textContent = 'apply anyway';
        anyway.addEventListener('click', function () {
          force = true;
          navigate();
        });
        errors.appendChild(anyway);
        errors.className = 'errors';
      }

      function navigate() {
        clearErrors();
        var result = collect();
        if (!force && result.missingNames.length > 0) {
          showMissing(result.missingNames);
          return;
        }
        var search = result.params.toString();
        window.location.assign(
          window.location.pathname + (search ? '?' + search : '')
        );
      }

      function setOpen(next) {
        open = next;
        pill.setAttribute('aria-expanded', open ? 'true' : 'false');
        card.className = open ? 'card' : 'card hidden';
      }

      function copyLink() {
        var search = collect().params.toString();
        var url =
          window.location.origin +
          window.location.pathname +
          (search ? '?' + search : '');

        function markCopied() {
          copy.textContent = 'Copied';
          if (copyTimer !== null) window.clearTimeout(copyTimer);
          copyTimer = window.setTimeout(function () {
            copy.textContent = 'Copy link';
            copyTimer = null;
          }, 1500);
        }

        try {
          var clipboard = navigator.clipboard;
          if (!clipboard || typeof clipboard.writeText !== 'function') return;
          var pending = clipboard.writeText(url);
          // Older browsers return undefined; a rejected promise (permissions,
          // insecure origin) is deliberately ignored.
          if (pending && typeof pending.then === 'function') {
            pending.then(markCopied, function () {});
          } else {
            markCopied();
          }
        } catch (error) {
          // Clipboard access is best-effort in a dev-only tool.
        }
      }

      function isFromPanel(event) {
        try {
          if (typeof event.composedPath === 'function') {
            return event.composedPath().indexOf(host) !== -1;
          }
          return !!(
            event.target &&
            typeof host.contains === 'function' &&
            host.contains(event.target)
          );
        } catch (error) {
          return true;
        }
      }

      pill.addEventListener('click', function () {
        setOpen(!open);
      });
      close.addEventListener('click', function () {
        setOpen(false);
      });
      apply.addEventListener('click', function () {
        force = false;
        navigate();
      });
      reset.addEventListener('click', function () {
        window.location.assign(window.location.pathname);
      });
      copy.addEventListener('click', copyLink);
      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && open) {
          setOpen(false);
          return;
        }

        // Alt+P works even when the Option key turns 'p' into another glyph,
        // hence the physical-key check. Events from inside the panel never
        // self-toggle, and the default is only prevented when handled.
        var isToggle =
          event.altKey === true &&
          !event.ctrlKey &&
          !event.metaKey &&
          (event.key === 'p' || event.key === 'P' || event.code === 'KeyP');

        if (!isToggle || event.defaultPrevented || isFromPanel(event)) return;

        event.preventDefault();
        setOpen(!open);
      });

      refreshMissing();

      (document.body || document.documentElement).appendChild(host);
    } catch (error) {
      // The dev panel must never break the component preview.
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();`;
