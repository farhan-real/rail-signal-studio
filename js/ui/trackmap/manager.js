(function(window) {
    'use strict';

    var NetworkManagerUI = {
        mount: function(win) {
            var activeTab = 'signals';
            win.bodyEl.innerHTML =
                '<div class="net-mgr-wrap">' +
                '  <div class="net-mgr-tabs">' +
                '    <button class="tab-btn active" data-nm-tab="signals">Signals</button>' +
                '    <button class="tab-btn" data-nm-tab="templates">Presets</button>' +
                '    <button class="tab-btn" data-nm-tab="switches">Switches</button>' +
                '    <button class="tab-btn" data-nm-tab="trains">Trains</button>' +
                '    <button class="tab-btn" data-nm-tab="log">Log</button>' +
                '  </div>' +
                '  <div class="net-mgr-body"></div>' +
                '</div>';

            var body = win.bodyEl.querySelector('.net-mgr-body');
            var tabs = win.bodyEl.querySelectorAll('[data-nm-tab]');

            var render = function() {
                var html = '';
                if (activeTab === 'signals') {
                    for (var i = 0; i < NetworkState.signals.length; i++) {
                        var s = NetworkState.signals[i];
                        var isAct = s.id === NetworkState.activeSignalId;
                        html += '<div class="net-card ' + (isAct ? 'is-active' : '') + '">';
                        html += '  <div class="net-card-row"><strong>' + s.id + ' (' + s.name + ')</strong><span class="net-badge">' + (s.currentAspect || 'UNSET') + '</span></div>';
                        html += '  <div class="net-card-row" style="font-size:10px;color:var(--text-secondary);">Block: ' + (s.blockId || 'none') + ' | Preset: ' + (s.templateId || 'custom') + (s.useTemplateCode ? ' (Inherited)' : ' (Custom)') + '</div>';
                        html += '  <div class="net-card-row">';
                        html += '    <button class="tool-btn nm-sel-sig" data-id="' + s.id + '">Select</button>';
                        html += '    <button class="tool-btn nm-edit-sig" data-id="' + s.id + '">Edit Code</button>';
                        html += '    <button class="tool-btn nm-del-sig" data-id="' + s.id + '" style="color:#f87171;">Delete</button>';
                        html += '  </div>';
                        html += '</div>';
                    }
                } else if (activeTab === 'templates') {
                    html += '<div class="net-card"><div class="net-card-row"><input class="form-input nm-tpl-name" placeholder="New Preset Name from Active Signal" style="flex:1;"/><button class="btn-primary nm-save-tpl">Save Preset</button></div></div>';
                    for (var tk in NetworkState.templates) {
                        var t = NetworkState.templates[tk];
                        html += '<div class="net-card"><div class="net-card-row"><strong>' + t.name + '</strong><button class="tool-btn nm-apply-tpl" data-tid="' + tk + '">Assign to Active</button></div></div>';
                    }
                } else if (activeTab === 'switches') {
                    html += '<div style="font-size:10px;color:var(--text-secondary);margin-bottom:6px;">Switches (' + NetworkState.switches.length + ')</div>';
                    for (var w = 0; w < NetworkState.switches.length; w++) {
                        var sw = NetworkState.switches[w];
                        html += '<div class="net-card"><div class="net-card-row"><strong>' + sw.id + '</strong><span class="net-badge ' + (sw.position === 'REVERSE' ? 'warn' : 'ok') + '">' + sw.position + '</span><button class="tool-btn nm-tog-sw" data-id="' + sw.id + '">Throw</button></div></div>';
                    }
                    html += '<div style="font-size:10px;color:var(--text-secondary);margin:8px 0 6px;">Routes (' + NetworkState.routes.length + ')</div>';
                    for (var r = 0; r < NetworkState.routes.length; r++) {
                        var rt = NetworkState.routes[r];
                        html += '<div class="net-card"><div class="net-card-row"><strong>' + rt.id + '</strong><button class="tool-btn nm-tog-rt" data-id="' + rt.id + '">' + (rt.active ? 'Clear Route' : 'Set Route') + '</button></div></div>';
                    }
                } else if (activeTab === 'trains') {
                    html += '<div class="net-card"><div class="net-card-row"><label style="font-size:11px;display:flex;align-items:center;gap:5px;"><input type="checkbox" class="nm-chk-atp" ' + (NetworkState.respectSignals ? 'checked' : '') + '/> Stop at Red Signals (ATP)</label><button class="btn-primary nm-add-trn">+ Spawn Train</button></div></div>';
                    for (var trIdx = 0; trIdx < NetworkState.trains.length; trIdx++) {
                        var tr = NetworkState.trains[trIdx];
                        html += '<div class="net-card"><div class="net-card-row"><strong>' + tr.id + '</strong><span class="net-badge">' + tr.blockId + '</span><button class="tool-btn nm-step-trn" data-id="' + tr.id + '">Step</button><button class="tool-btn nm-del-trn" data-id="' + tr.id + '" style="color:#f87171;">Remove</button></div></div>';
                    }
                    html += '<div style="font-size:10px;color:var(--text-secondary);margin:8px 0 6px;">Track Blocks (' + NetworkState.blocks.length + ')</div>';
                    for (var b = 0; b < NetworkState.blocks.length; b++) {
                        var bk = NetworkState.blocks[b];
                        html += '<div class="net-card"><div class="net-card-row"><span>' + bk.id + ' (' + bk.name + ')</span><span class="net-badge ' + (bk.occupied ? 'danger' : 'ok') + '">' + (bk.occupied ? 'OCCUPIED' : 'CLEAR') + '</span></div></div>';
                    }
                } else if (activeTab === 'log') {
                    for (var l = 0; l < NetworkState.eventLog.length; l++) {
                        var ev = NetworkState.eventLog[l];
                        html += '<div style="font-size:10px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,0.05);color:' + (ev.level === 'warn' ? '#fcd34d' : (ev.level === 'error' ? '#fca5a5' : '#cbd5e1')) + ';">[' + ev.time + '] ' + ev.message + '</div>';
                    }
                }
                body.innerHTML = html;
                bindBody();
            };

            var bindBody = function() {
                body.querySelectorAll('.nm-sel-sig').forEach(function(b) {
                    b.onclick = function() { NetworkState.setActiveSignal(this.getAttribute('data-id')); render(); };
                });
                body.querySelectorAll('.nm-edit-sig').forEach(function(b) {
                    b.onclick = function() {
                        NetworkState.setActiveSignal(this.getAttribute('data-id'));
                        WindowManager.openWindow({ type: 'scripteditor', title: 'Signal Script Editor', x: 35, y: 10, w: 45, h: 65 });
                    };
                });
                body.querySelectorAll('.nm-del-sig').forEach(function(b) {
                    b.onclick = function() { NetworkTopology.removeSignal(this.getAttribute('data-id')); NetworkRuntime.compileAll(); render(); };
                });
                var saveTpl = body.querySelector('.nm-save-tpl');
                if (saveTpl) saveTpl.onclick = function() {
                    var nm = (body.querySelector('.nm-tpl-name').value || '').trim();
                    var act = NetworkState.getActiveSignal();
                    if (!nm || !act) return;
                    var tid = nm.toLowerCase().replace(/[^a-z0-9]/g, '') || ('tpl' + Date.now());
                    NetworkState.saveGlobalStateToSignal(act);
                    NetworkState.registerTemplateFromPreset(tid, nm, act);
                    NetworkState.log('Saved signal preset: ' + nm);
                    render();
                };
                body.querySelectorAll('.nm-apply-tpl').forEach(function(b) {
                    b.onclick = function() {
                        var act = NetworkState.getActiveSignal();
                        if (!act) return;
                        NetworkState.applyTemplateToSignal(act.id, this.getAttribute('data-tid'), true);
                        NetworkRuntime.compileSignal(act);
                        NetworkRuntime.onTick();
                        render();
                    };
                });
                body.querySelectorAll('.nm-tog-sw').forEach(function(b) {
                    b.onclick = function() { NetworkTopology.toggleSwitch(this.getAttribute('data-id')); NetworkRuntime.onTick(); render(); };
                });
                body.querySelectorAll('.nm-tog-rt').forEach(function(b) {
                    b.onclick = function() {
                        var rt = NetworkTopology.getRoute(this.getAttribute('data-id'));
                        if (rt) NetworkTopology.setRouteActive(rt.id, !rt.active);
                        NetworkRuntime.onTick(); render();
                    };
                });
                var atp = body.querySelector('.nm-chk-atp');
                if (atp) atp.onchange = function() { NetworkState.respectSignals = this.checked; };
                var addTrn = body.querySelector('.nm-add-trn');
                if (addTrn) addTrn.onclick = function() {
                    if (NetworkState.blocks[0]) { TrainSimulator.placeTrain(NetworkState.blocks[0].id, {}); NetworkRuntime.onTick(); render(); }
                };
                body.querySelectorAll('.nm-step-trn').forEach(function(b) {
                    b.onclick = function() { TrainSimulator.stepTrainManual(this.getAttribute('data-id'), true); NetworkRuntime.onTick(); render(); };
                });
                body.querySelectorAll('.nm-del-trn').forEach(function(b) {
                    b.onclick = function() { TrainSimulator.removeTrain(this.getAttribute('data-id')); NetworkRuntime.onTick(); render(); };
                });
            };

            tabs.forEach(function(t) {
                t.addEventListener('click', function() {
                    tabs.forEach(function(x) { x.classList.remove('active'); });
                    this.classList.add('active');
                    activeTab = this.getAttribute('data-nm-tab');
                    render();
                });
            });

            var e1 = SignalEvents.on('network:updated', render);
            var e2 = SignalEvents.on('network:map:updated', render);
            var e3 = SignalEvents.on('network:aspect:changed', render);
            var e4 = SignalEvents.on('network:activeSignalChanged', render);
            var e5 = SignalEvents.on('network:log', function() { if (activeTab === 'log') render(); });
            win.cleanup = function() {
                SignalEvents.off('network:updated', e1);
                SignalEvents.off('network:map:updated', e2);
                SignalEvents.off('network:aspect:changed', e3);
                SignalEvents.off('network:activeSignalChanged', e4);
                SignalEvents.off('network:log', e5);
            };
            render();
        }
    };

    window.NetworkManagerUI = NetworkManagerUI;
})(window);