(function(window) {
    'use strict';

    var NetworkManagerUI = {
        mount: function(win) {
            var activeTab = 'signals';
            win.bodyEl.innerHTML =
                '<div class="net-mgr-wrap">' +
                '  <div class="net-mgr-tabs">' +
                '    <button class="tab-btn active" data-nm-tab="signals">Signals</button>' +
                '    <button class="tab-btn" data-nm-tab="switches">Switches</button>' +
                '    <button class="tab-btn" data-nm-tab="trains">Trains</button>' +
                '    <button class="tab-btn" data-nm-tab="log">Log</button>' +
                '  </div>' +
                '  <div class="net-mgr-body"></div>' +
                '</div>';

            var body = win.bodyEl.querySelector('.net-mgr-body');
            var tabs = win.bodyEl.querySelectorAll('[data-nm-tab]');

            var buildTemplateOptions = function(selectedId, includeCustom) {
                var html = includeCustom ? '<option value="__custom__">Custom Blank Signal (2-Aspect)</option>' : '';
                for (var tk in NetworkState.templates) {
                    var sel = (tk === selectedId) ? ' selected' : '';
                    html += '<option value="' + tk + '"' + sel + '>' + NetworkState.templates[tk].name + '</option>';
                }
                return html;
            };

            var buildBlockOptions = function() {
                var html = '';
                for (var i = 0; i < NetworkState.blocks.length; i++) {
                    var b = NetworkState.blocks[i];
                    html += '<option value="' + b.id + '">' + b.id + ' (' + b.name + ')</option>';
                }
                return html;
            };

            var render = function() {
                var html = '';
                if (activeTab === 'signals') {
                    html += '<div class="net-card" style="border-color:var(--accent);">';
                    html += '  <div class="net-card-row"><strong>+ Add Signal to Network</strong></div>';
                    html += '  <div class="form-row-2">';
                    html += '    <input class="form-input nm-new-id" placeholder="Signal ID (e.g. S5)" value="SIG_' + (NetworkState.signals.length + 1) + '"/>';
                    html += '    <select class="form-select nm-new-tpl">' + buildTemplateOptions('indian', true) + '</select>';
                    html += '  </div>';
                    html += '  <div class="form-row-2">';
                    html += '    <select class="form-select nm-new-blk">' + buildBlockOptions() + '</select>';
                    html += '    <select class="form-select nm-new-dir"><option value="1">Forward (&rarr;)</option><option value="-1">Reverse (&larr;)</option></select>';
                    html += '  </div>';
                    html += '  <div class="net-card-row"><button class="btn-primary nm-place-sig" style="width:100%;">Place Signal on Block</button></div>';
                    html += '</div>';

                    for (var i = 0; i < NetworkState.signals.length; i++) {
                        var s = NetworkState.signals[i];
                        var isAct = s.id === NetworkState.activeSignalId;
                        var cmd = s.trainCommand || { action: 'STOP', maxSpeed: 0 };
                        var cmdCls = cmd.action === 'STOP' ? 'danger' : 'ok';
                        html += '<div class="net-card ' + (isAct ? 'is-active' : '') + '">';
                        html += '  <div class="net-card-row"><strong>' + s.id + ' (' + s.name + ')</strong><div style="display:flex;gap:4px;"><span class="net-badge ' + cmdCls + '">' + cmd.action + ' ' + cmd.maxSpeed + 'k</span><span class="net-badge">' + (s.currentAspect || 'DANGER') + '</span></div></div>';
                        var reason = NetworkTopology.getSignalStatusReason(s);
                        html += '  <div class="net-card-row" style="font-size:10px;color:var(--text-secondary);">Block: ' + (s.blockId || 'none') + ' | ' + reason + '</div>';
                        html += '  <div class="form-row"><select class="form-select nm-sig-tpl" data-id="' + s.id + '">' + buildTemplateOptions(s.templateId, false) + '</select></div>';
                        html += '  <div class="net-card-row">';
                        html += '    <button class="tool-btn nm-sel-sig" data-id="' + s.id + '">Select</button>';
                        html += '    <button class="tool-btn nm-edit-sig" data-id="' + s.id + '">Edit Code</button>';
                        html += '    <button class="tool-btn nm-save-tpl" data-id="' + s.id + '">Save Preset</button>';
                        html += '    <button class="tool-btn nm-del-sig" data-id="' + s.id + '" style="color:#d45b5b;">Del</button>';
                        html += '  </div>';
                        html += '</div>';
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
                    html += '<div class="net-card"><div class="net-card-row"><select class="form-select nm-trn-blk" style="flex:1;">' + buildBlockOptions() + '</select><button class="btn-primary nm-add-trn">+ Spawn</button><button class="tool-btn nm-step-all">Step All &rarr;</button></div></div>';
                    for (var trIdx = 0; trIdx < NetworkState.trains.length; trIdx++) {
                        var tr = NetworkState.trains[trIdx];
                        html += '<div class="net-card">';
                        html += '  <div class="net-card-row"><strong>' + tr.id + '</strong><span class="net-badge">' + tr.blockId + '</span><span class="net-badge ' + (tr.heldBySignal ? 'danger' : 'ok') + '">' + (tr.status || 'READY') + ' ' + (tr.maxSpeed !== undefined ? tr.maxSpeed : 80) + 'km/h</span></div>';
                        html += '  <div class="net-card-row"><button class="tool-btn nm-step-trn" data-id="' + tr.id + '">Step &rarr;</button><button class="tool-btn nm-rev-trn" data-id="' + tr.id + '">Reverse</button><button class="tool-btn nm-ren-trn" data-id="' + tr.id + '">Rename</button><button class="tool-btn nm-del-trn" data-id="' + tr.id + '" style="color:#d45b5b;">Remove</button></div>';
                        html += '</div>';
                    }
                    html += '<div style="font-size:10px;color:var(--text-secondary);margin:8px 0 6px;">Track Blocks (' + NetworkState.blocks.length + ')</div>';
                    for (var b = 0; b < NetworkState.blocks.length; b++) {
                        var bk = NetworkState.blocks[b];
                        html += '<div class="net-card"><div class="net-card-row"><span>' + bk.id + ' (' + bk.name + ')</span><span class="net-badge ' + (bk.occupied ? 'danger' : 'ok') + '">' + (bk.occupied ? 'OCCUPIED' : 'CLEAR') + '</span></div></div>';
                    }
                } else if (activeTab === 'log') {
                    for (var l = 0; l < NetworkState.eventLog.length; l++) {
                        var ev = NetworkState.eventLog[l];
                        html += '<div style="font-size:10px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,0.05);color:' + (ev.level === 'warn' ? '#dfc082' : (ev.level === 'error' ? '#e4a3a3' : '#b8c0cc')) + ';">[' + ev.time + '] ' + ev.message + '</div>';
                    }
                }
                body.innerHTML = html;
                bindBody();
            };

            var bindBody = function() {
                var placeBtn = body.querySelector('.nm-place-sig');
                if (placeBtn) placeBtn.onclick = function() {
                    var rawId = (body.querySelector('.nm-new-id').value || '').replace(/[^a-zA-Z0-9_]/g, '') || ('SIG_' + (NetworkState.signals.length + 1));
                    var tplVal = body.querySelector('.nm-new-tpl').value;
                    var blkId = body.querySelector('.nm-new-blk').value;
                    var dir = parseInt(body.querySelector('.nm-new-dir').value, 10) || 1;
                    var sig;
                    if (tplVal === '__custom__') {
                        sig = NetworkTopology.addSignalOnBlock(blkId, { id: rawId, name: rawId, direction: dir, pos: dir === 1 ? 0.85 : 0.15, useTemplateCode: false });
                        sig.lamps = [{ id: 'RED', color: 'red', diameter: 34, x: 0, y: -95, hood: 'round', brightness: 1.0 }, { id: 'GREEN', color: 'green', diameter: 34, x: 0, y: -45, hood: 'round', brightness: 1.0 }];
                        sig.shapes = [{ id: 'plate_main', name: 'Main Plate', isMain: true, type: 'rounded-rect', x: -26, y: -130, width: 52, height: 110, corners: [26, 26, 26, 26], fill: '#0a0d16', stroke: '#262d3e', strokeWidth: 2.5 }];
                        sig.controls = [{ id: 'ModeLever', type: 'lever', label: 'Auto/Man', color: '#2e68f8', states: ['AUTO', 'MANUAL'], positions: 2, defaultValue: 0, x: 20, y: 20 }, { id: 'SignalLever', type: 'lever', label: 'Aspect', color: '#d92525', states: ['STOP', 'PROC'], positions: 2, defaultValue: 0, x: 140, y: 20 }];
                        sig.controlValues = { ModeLever: 0, SignalLever: 0 };
                        sig.lampStates = { RED: true, GREEN: false };
                        sig.script = 'aspect DANGER { unset ALL; set RED; train stop; train maxspeed 0; }\naspect PROCEED { unset ALL; set GREEN; train move; train maxspeed 100; }\nmainloop {\n    if ModeLever is MANUAL {\n        if SignalLever is 0 { aspect DANGER; } else { aspect PROCEED; }\n    } elif block next occupied OR next.aspect is DANGER {\n        aspect DANGER;\n    } else { aspect PROCEED; }\n}';
                    } else {
                        sig = NetworkTopology.addSignalOnBlock(blkId, { id: rawId, name: rawId, templateId: tplVal, direction: dir, pos: dir === 1 ? 0.85 : 0.15, useTemplateCode: true });
                    }
                    NetworkRuntime.compileSignal(sig);
                    NetworkState.setActiveSignal(sig.id);
                    NetworkRuntime.onTick();
                    SignalEvents.emit('state:persist');
                    render();
                };

                body.querySelectorAll('.nm-sig-tpl').forEach(function(sel) {
                    sel.onchange = function() {
                        var sid = this.getAttribute('data-id');
                        NetworkState.applyTemplateToSignal(sid, this.value, true);
                        var sig = NetworkState.getSignal(sid);
                        if (sig) NetworkRuntime.compileSignal(sig);
                        NetworkRuntime.onTick();
                        render();
                    };
                });
                body.querySelectorAll('.nm-sel-sig').forEach(function(b) {
                    b.onclick = function() { NetworkState.setActiveSignal(this.getAttribute('data-id')); render(); };
                });
                body.querySelectorAll('.nm-edit-sig').forEach(function(b) {
                    b.onclick = function() {
                        NetworkState.setActiveSignal(this.getAttribute('data-id'));
                        WindowManager.focusOrOpenType('scripteditor', { type: 'scripteditor', title: 'Signal Script Editor', x: 30, y: 10, w: 48, h: 66 });
                    };
                });
                body.querySelectorAll('.nm-save-tpl').forEach(function(b) {
                    b.onclick = function() {
                        var s = NetworkState.getSignal(this.getAttribute('data-id'));
                        if (!s) return;
                        var nm = prompt('Save signal "' + s.id + '" as reusable preset:', s.name || s.id);
                        if (!nm) return;
                        var tid = nm.toLowerCase().replace(/[^a-z0-9]/g, '') || ('tpl' + Date.now());
                        if (s.id === NetworkState.activeSignalId) NetworkState.saveGlobalStateToSignal(s);
                        NetworkState.registerTemplateFromPreset(tid, nm, s);
                        s.templateId = tid;
                        NetworkState.log('Saved preset: ' + nm);
                        render();
                    };
                });
                body.querySelectorAll('.nm-del-sig').forEach(function(b) {
                    b.onclick = function() { NetworkTopology.removeSignal(this.getAttribute('data-id')); NetworkRuntime.compileAll(); render(); };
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
                var addTrn = body.querySelector('.nm-add-trn');
                if (addTrn) addTrn.onclick = function() {
                    var bId = body.querySelector('.nm-trn-blk').value;
                    if (bId) { TrainSimulator.placeTrain(bId, {}); NetworkRuntime.onTick(); render(); }
                };
                var stepAll = body.querySelector('.nm-step-all');
                if (stepAll) stepAll.onclick = function() { TrainSimulator.stepAllTrains(); NetworkRuntime.onTick(); render(); };
                body.querySelectorAll('.nm-step-trn').forEach(function(b) {
                    b.onclick = function() { TrainSimulator.stepTrainManual(this.getAttribute('data-id'), true); NetworkRuntime.onTick(); render(); };
                });
                body.querySelectorAll('.nm-rev-trn').forEach(function(b) {
                    b.onclick = function() { TrainSimulator.reverseTrain(this.getAttribute('data-id')); render(); };
                });
                body.querySelectorAll('.nm-ren-trn').forEach(function(b) {
                    b.onclick = function() {
                        var tid = this.getAttribute('data-id');
                        var n = prompt('Enter new train name:', tid);
                        if (n !== null && n.trim()) {
                            TrainSimulator.renameTrain(tid, n);
                            render();
                        }
                    };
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