(function(window) {
    'use strict';

    var WMEditors = {
        mount: function(win) {
            if (win.type === 'creator') this.mountCreator(win);
            else if (win.type === 'scripteditor') this.mountScriptEditor(win);
            else if (win.type === 'interlockeditor') this.mountInterlockEditor(win);
        },

        mountCreator: function(win) {
            var old = document.getElementById('creatorContent');
            if (old) old.innerHTML = '';
            win.bodyEl.innerHTML = '<div style="flex:1;overflow-y:auto;padding:10px;" class="wm-creator-mount"></div>';
            var mountEl = win.bodyEl.querySelector('.wm-creator-mount');
            var prevCont = CreatorUI.container;
            CreatorUI.container = mountEl;
            CreatorUI.render();
            var h = SignalEvents.on('network:activeSignalChanged', function() { CreatorUI.render(); });
            win.cleanup = function() {
                CreatorUI.container = prevCont;
                SignalEvents.off('network:activeSignalChanged', h);
            };
        },

        mountScriptEditor: function(win) {
            var sig = NetworkState.getActiveSignal();
            win.bodyEl.innerHTML =
                '<div class="wm-editor-bar">' +
                '  <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">' +
                '    <span class="net-badge wm-ed-sigid">' + (sig ? sig.id : 'NONE') + '</span>' +
                '    <select class="form-select wm-tpl-sel" style="width:auto;padding:2px 6px;"></select>' +
                '    <button class="tool-btn wm-mode-code-btn"></button>' +
                '  </div>' +
                '  <div style="display:flex;gap:4px;">' +
                '    <button class="tool-btn wm-save-tpl-btn" title="Save code into selected preset">Update Preset</button>' +
                '    <button class="btn-primary wm-apply-sig">Apply</button>' +
                '  </div>' +
                '</div>' +
                '<div class="editor-block">' +
                '  <div class="editor-gutter"><div class="gutter-numbers wm-g-nums"></div></div>' +
                '  <div class="editor-area">' +
                '    <div class="editor-backdrop"><div class="editor-backdrop-content wm-b-cnt"></div></div>' +
                '    <textarea class="script-editor wm-ta" spellcheck="false" autocomplete="off" autocapitalize="off"></textarea>' +
                '  </div>' +
                '</div>' +
                '<div class="editor-status wm-ed-stat">Ready</div>';

            var ta = win.bodyEl.querySelector('.wm-ta');
            var gNums = win.bodyEl.querySelector('.wm-g-nums');
            var bCnt = win.bodyEl.querySelector('.wm-b-cnt');
            var stat = win.bodyEl.querySelector('.wm-ed-stat');
            var tplSel = win.bodyEl.querySelector('.wm-tpl-sel');
            var modeBtn = win.bodyEl.querySelector('.wm-mode-code-btn');
            var sigBadge = win.bodyEl.querySelector('.wm-ed-sigid');

            var refreshMeta = function() {
                var s = NetworkState.getActiveSignal();
                if (!s) return;
                sigBadge.textContent = s.id + ' (' + s.name + ')';
                var html = '';
                for (var tk in NetworkState.templates) {
                    html += '<option value="' + tk + '">' + NetworkState.templates[tk].name + '</option>';
                }
                tplSel.innerHTML = html;
                tplSel.value = s.templateId || 'indian';
                modeBtn.textContent = s.useTemplateCode ? 'Using Preset Code (Click to Customize)' : 'Custom Code (Click to Inherit Preset)';
                ta.value = NetworkState.getEffectiveScript(s);
                renderHl();
            };

            var renderHl = function() {
                var val = ta.value, lines = val.split(/\r?\n/), nHtml = '', sHtml = '';
                for (var i = 0; i < lines.length; i++) {
                    var isSec = /^\s*%%/.test(lines[i]);
                    nHtml += '<div class="' + (isSec ? 'gutter-num is-section' : 'gutter-num') + '">' + (i + 1) + '</div>';
                    if (isSec) sHtml += '<div class="section-separator-line" style="top:' + (i * 20 + 8) + 'px;"></div>';
                }
                gNums.innerHTML = nHtml;
                bCnt.innerHTML = sHtml + '<div class="editor-syntax-layer">' + SignalHighlighter.highlight(val) + '</div>';
                var res = SignalLinter.lint(val);
                stat.textContent = res.valid ? 'Syntax Valid' : ('Line ' + res.errors[0].line + ': ' + res.errors[0].message);
                stat.style.color = res.valid ? '#8a919e' : '#d45b5b';
            };

            ta.addEventListener('input', function() {
                var s = NetworkState.getActiveSignal();
                if (s && s.useTemplateCode) {
                    s.useTemplateCode = false;
                    modeBtn.textContent = 'Custom Code (Click to Inherit Preset)';
                }
                if (s) s.script = ta.value;
                renderHl();
            });
            ta.addEventListener('scroll', function() {
                gNums.style.transform = 'translateY(' + (-ta.scrollTop) + 'px)';
                bCnt.style.transform = 'translate(' + (-ta.scrollLeft) + 'px,' + (-ta.scrollTop) + 'px)';
            });

            tplSel.addEventListener('change', function() {
                var s = NetworkState.getActiveSignal();
                if (s) {
                    NetworkState.applyTemplateToSignal(s.id, this.value, true);
                    NetworkRuntime.compileSignal(s);
                    refreshMeta();
                }
            });

            modeBtn.addEventListener('click', function() {
                var s = NetworkState.getActiveSignal();
                if (!s) return;
                s.useTemplateCode = !s.useTemplateCode;
                if (!s.useTemplateCode && !s.script && s.templateId && NetworkState.templates[s.templateId]) {
                    s.script = NetworkState.templates[s.templateId].script;
                }
                NetworkRuntime.compileSignal(s);
                refreshMeta();
            });

            win.bodyEl.querySelector('.wm-save-tpl-btn').addEventListener('click', function() {
                var s = NetworkState.getActiveSignal();
                if (!s || !s.templateId || !NetworkState.templates[s.templateId]) return;
                NetworkState.templates[s.templateId].script = ta.value;
                s.useTemplateCode = true;
                for (var i = 0; i < NetworkState.signals.length; i++) {
                    if (NetworkState.signals[i].templateId === s.templateId && NetworkState.signals[i].useTemplateCode) {
                        NetworkRuntime.compileSignal(NetworkState.signals[i]);
                    }
                }
                NetworkState.log('Updated preset ' + s.templateId + ' script');
                refreshMeta();
            });

            win.bodyEl.querySelector('.wm-apply-sig').addEventListener('click', function() {
                var s = NetworkState.getActiveSignal();
                if (!s) return;
                if (!s.useTemplateCode) s.script = ta.value;
                else if (s.templateId && NetworkState.templates[s.templateId]) NetworkState.templates[s.templateId].script = ta.value;
                NetworkRuntime.compileSignal(s);
                NetworkRuntime.onTick();
                SignalEvents.emit('state:persist');
                stat.textContent = 'Applied to ' + s.id;
                stat.style.color = '#5cb885';
            });

            var h1 = SignalEvents.on('network:activeSignalChanged', refreshMeta);
            win.cleanup = function() { SignalEvents.off('network:activeSignalChanged', h1); };
            refreshMeta();
        },

        mountInterlockEditor: function(win) {
            win.bodyEl.innerHTML =
                '<div class="wm-editor-bar">' +
                '  <span class="net-badge">COMMON STATION INTERLOCK</span>' +
                '  <div style="display:flex;gap:4px;">' +
                '    <button class="tool-btn wm-int-snip">+ Switch Rule</button>' +
                '    <button class="btn-primary wm-apply-int">Apply Interlock</button>' +
                '  </div>' +
                '</div>' +
                '<div class="editor-block">' +
                '  <div class="editor-gutter"><div class="gutter-numbers wm-ig-nums"></div></div>' +
                '  <div class="editor-area">' +
                '    <div class="editor-backdrop"><div class="editor-backdrop-content wm-ib-cnt"></div></div>' +
                '    <textarea class="script-editor wm-ita" spellcheck="false" autocomplete="off" autocapitalize="off"></textarea>' +
                '  </div>' +
                '</div>' +
                '<div class="editor-status wm-ied-stat">Ready</div>';

            var ta = win.bodyEl.querySelector('.wm-ita');
            var gNums = win.bodyEl.querySelector('.wm-ig-nums');
            var bCnt = win.bodyEl.querySelector('.wm-ib-cnt');
            var stat = win.bodyEl.querySelector('.wm-ied-stat');
            ta.value = NetworkState.interlockScript || '';

            var renderHl = function() {
                var val = ta.value, lines = val.split(/\r?\n/), nHtml = '', sHtml = '';
                for (var i = 0; i < lines.length; i++) {
                    var isSec = /^\s*%%/.test(lines[i]);
                    nHtml += '<div class="' + (isSec ? 'gutter-num is-section' : 'gutter-num') + '">' + (i + 1) + '</div>';
                    if (isSec) sHtml += '<div class="section-separator-line" style="top:' + (i * 20 + 8) + 'px;"></div>';
                }
                gNums.innerHTML = nHtml;
                bCnt.innerHTML = sHtml + '<div class="editor-syntax-layer">' + SignalHighlighter.highlight(val) + '</div>';
                var res = SignalLinter.lint(val);
                stat.textContent = res.valid ? 'Interlock Valid' : ('Line ' + res.errors[0].line + ': ' + res.errors[0].message);
                stat.style.color = res.valid ? '#8a919e' : '#d45b5b';
            };

            ta.addEventListener('input', function() { NetworkState.interlockScript = ta.value; renderHl(); });
            ta.addEventListener('scroll', function() {
                gNums.style.transform = 'translateY(' + (-ta.scrollTop) + 'px)';
                bCnt.style.transform = 'translate(' + (-ta.scrollLeft) + 'px,' + (-ta.scrollTop) + 'px)';
            });
            win.bodyEl.querySelector('.wm-int-snip').addEventListener('click', function() {
                ta.value += '\n// Interlock rule example\n// if EmergencyStop is 1 { S1.aspect DANGER; }\n';
                NetworkState.interlockScript = ta.value;
                renderHl();
            });
            win.bodyEl.querySelector('.wm-apply-int').addEventListener('click', function() {
                NetworkState.interlockScript = ta.value;
                NetworkRuntime.compileAll();
                SignalEvents.emit('state:persist');
                stat.textContent = 'Interlock Compiled & Active';
                stat.style.color = '#5cb885';
            });
            renderHl();
        }
    };

    window.WMEditors = WMEditors;
})(window);