(function(window) {
    'use strict';

    var WMWindows = {
        mount: function(win) {
            if (win.type === 'trackmap' && window.TrackMapUI) {
                TrackMapUI.mount(win);
            } else if (win.type === 'signalview') {
                this.mountSignalView(win);
            } else if (win.type === 'controldesk') {
                this.mountControlDesk(win);
            } else if (win.type === 'networkmanager' && window.NetworkManagerUI) {
                NetworkManagerUI.mount(win);
            } else if (window.WMEditors) {
                WMEditors.mount(win);
            }
        },

        mountSignalView: function(win) {
            var sel = document.createElement('select');
            sel.className = 'wm-target-select';
            var fillOptions = function() {
                var html = '<option value="active">Follow Active</option>';
                for (var i = 0; i < NetworkState.signals.length; i++) {
                    var s = NetworkState.signals[i];
                    html += '<option value="' + s.id + '">' + s.id + ' (' + (s.name || s.id) + ')</option>';
                }
                sel.innerHTML = html;
                sel.value = win.target || 'active';
            };
            fillOptions();
            win.titleLeftEl.appendChild(sel);

            win.bodyEl.innerHTML =
                '<div class="wm-sig-toolbar">' +
                '  <span class="aspect-badge active wm-sig-asp">UNSET</span>' +
                '  <div style="display:flex;gap:4px;">' +
                '    <button class="tool-btn wm-z-in">+</button>' +
                '    <button class="tool-btn wm-z-out">-</button>' +
                '    <button class="tool-btn wm-z-fit">Fit</button>' +
                '  </div>' +
                '</div>' +
                '<div class="canvas-container" style="flex:1;">' +
                '  <svg class="signal-svg" xmlns="http://www.w3.org/2000/svg">' +
                '    <defs>' + document.getElementById('svgDefs').innerHTML + '</defs>' +
                '    <g class="wm-sig-root"></g>' +
                '  </svg>' +
                '</div>';

            var root = win.bodyEl.querySelector('.wm-sig-root');
            var aspBadge = win.bodyEl.querySelector('.wm-sig-asp');
            var ctn = win.bodyEl.querySelector('.canvas-container');
            var scale = 0.85, panX = 120, panY = 160, dragging = false, sx = 0, sy = 0;

            var getSig = function() {
                return (win.target && win.target !== 'active')
                    ? (NetworkState.getSignal(win.target) || NetworkState.getActiveSignal())
                    : NetworkState.getActiveSignal();
            };
            var applyXform = function() { root.setAttribute('transform', 'translate(' + panX + ',' + panY + ') scale(' + scale + ')'); };
            var fitView = function() {
                var sig = getSig();
                if (!sig) return;
                NetworkState.withSignalContext(sig, function() {
                    var b = ViewportUI.getSignalBounds();
                    var w = Math.max(120, ctn.clientWidth || 260), h = Math.max(120, ctn.clientHeight || 240);
                    scale = Math.min(1.15, Math.max(0.14, Math.min((h - 32) / b.height, (w - 32) / b.width)));
                    panX = Math.round(w / 2 - b.centerX * scale);
                    panY = Math.round(h / 2 - b.centerY * scale);
                    applyXform();
                });
            };
            var renderSvg = function() {
                var sig = getSig();
                if (!sig) { root.innerHTML = ''; return; }
                NetworkState.withSignalContext(sig, function() {
                    var out = '';
                    if (SignalState.mast) out += MastRenderer.render(SignalState.mast);
                    for (var i = 0; i < SignalState.shapes.length; i++) out += ShapeRenderer.render(SignalState.shapes[i]);
                    if ((SignalState.feathers && SignalState.feathers.length) || (SignalState.featherBase && SignalState.featherBase.enabled)) {
                        out += FeatherRenderer.renderAll(SignalState.feathers || [], function(id) { return SignalState.getLamp(id); });
                    }
                    for (var j = 0; j < SignalState.lamps.length; j++) {
                        out += LampRenderer.render(SignalState.lamps[j], SignalState.getLamp(SignalState.lamps[j].id));
                    }
                    if (SignalState.matrix && SignalState.matrix.enabled) {
                        out += MatrixRenderer.render(SignalState.matrix, SignalState.matrix.text);
                    }
                    root.innerHTML = out;
                });
                var tCmd = sig.trainCommand ? (' | ' + sig.trainCommand.action + ' ' + sig.trainCommand.maxSpeed + 'k') : '';
                aspBadge.textContent = sig.id + ' : ' + (sig.currentAspect || 'DANGER') + tCmd;
                applyXform();
            };

            sel.addEventListener('change', function() {
                win.target = this.value;
                WindowManager.syncLayoutState();
                fitView(); renderSvg();
            });
            var zoomCenter = function(factor) {
                var oldScale = scale;
                var newScale = Math.min(3.0, Math.max(0.12, oldScale * factor));
                var cx = (ctn.clientWidth || 260) / 2;
                var cy = (ctn.clientHeight || 240) / 2;
                panX = cx - (cx - panX) * (newScale / oldScale);
                panY = cy - (cy - panY) * (newScale / oldScale);
                scale = newScale;
                applyXform();
            };
            win.bodyEl.querySelector('.wm-z-in').addEventListener('click', function() { zoomCenter(1.2); });
            win.bodyEl.querySelector('.wm-z-out').addEventListener('click', function() { zoomCenter(1 / 1.2); });
            win.bodyEl.querySelector('.wm-z-fit').addEventListener('click', fitView);

            ctn.addEventListener('pointerdown', function(e) { dragging = true; sx = e.clientX - panX; sy = e.clientY - panY; });
            var onMove = function(e) { if (dragging) { panX = e.clientX - sx; panY = e.clientY - sy; applyXform(); } };
            var onUp = function() { dragging = false; };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            ctn.addEventListener('wheel', function(e) { e.preventDefault(); zoomCenter(e.deltaY > 0 ? 0.9 : 1.1); }, { passive: false });

            var updateLamp = function(sigId, lid, visible) {
                var sig = getSig();
                if (!sig || sig.id !== sigId) return;
                var u = String(lid).toUpperCase();
                var els = root.querySelectorAll('[data-lamp-id], [data-feather-id]');
                for (var i = 0; i < els.length; i++) {
                    var attr = els[i].getAttribute('data-lamp-id') || els[i].getAttribute('data-feather-id') || '';
                    if (attr.toUpperCase() === u) {
                        els[i].classList.toggle('lit', !!visible);
                        var ly = els[i].querySelector('.lamp-lit-layer, .feather-lit-layer');
                        if (ly) ly.style.display = visible ? 'inline' : 'none';
                    }
                }
            };

            var h1 = SignalEvents.on('network:updated', function() { fillOptions(); fitView(); renderSvg(); });
            var h2 = SignalEvents.on('network:activeSignalChanged', function() { if (win.target === 'active') { fitView(); renderSvg(); } });
            var h3 = SignalEvents.on('state:changed', renderSvg);
            var h4 = SignalEvents.on('network:aspect:changed', function(p) {
                var sig = getSig();
                if (sig && sig.id === p.signalId) {
                    var tc = sig.trainCommand ? (' | ' + sig.trainCommand.action + ' ' + sig.trainCommand.maxSpeed + 'k') : '';
                    aspBadge.textContent = sig.id + ' : ' + p.aspect + tc;
                    renderSvg();
                }
            });
            var h5 = SignalEvents.on('network:lamp:updated', function(p) { updateLamp(p.signalId, p.id, p.lit); });
            var h6 = SignalEvents.on('network:lamp:blink', function(p) { updateLamp(p.signalId, p.id, p.visible); });

            win.onResize = fitView;
            win.cleanup = function() {
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
                SignalEvents.off('network:updated', h1);
                SignalEvents.off('network:activeSignalChanged', h2);
                SignalEvents.off('state:changed', h3);
                SignalEvents.off('network:aspect:changed', h4);
                SignalEvents.off('network:lamp:updated', h5);
                SignalEvents.off('network:lamp:blink', h6);
            };
            setTimeout(function() { fitView(); renderSvg(); }, 20);
        },

        mountControlDesk: function(win) {
            var sel = document.createElement('select');
            sel.className = 'wm-target-select';
            var fillTargets = function() {
                var html = '<option value="global">Global Interlock Desk</option><option value="active">Active Signal Desk</option>';
                for (var i = 0; i < NetworkState.signals.length; i++) {
                    var s = NetworkState.signals[i];
                    html += '<option value="' + s.id + '">Signal: ' + s.id + '</option>';
                }
                sel.innerHTML = html;
                sel.value = win.target || 'global';
            };
            fillTargets();
            win.titleLeftEl.appendChild(sel);

            win.bodyEl.innerHTML =
                '<div class="wm-desk-toolbar">' +
                '  <button class="console-btn wm-add-c" data-ctype="lever">+ Lever</button>' +
                '  <button class="console-btn wm-add-c" data-ctype="knob">+ Rotary</button>' +
                '  <button class="console-btn wm-add-c" data-ctype="button">+ Button</button>' +
                '  <button class="console-btn wm-add-c" data-ctype="switch">+ Switch</button>' +
                '  <button class="console-btn wm-add-c" data-ctype="led">+ LED</button>' +
                '  <button class="console-btn wm-add-c" data-ctype="text">+ Text</button>' +
                '</div>' +
                '<div class="console-desk" style="flex:1;"></div>';

            var desk = win.bodyEl.querySelector('.console-desk');
            var getCtx = function() {
                if (win.target === 'global') {
                    return {
                        isGlobal: true,
                        controls: NetworkState.globalControls,
                        texts: NetworkState.globalTexts,
                        controlValues: NetworkState.globalControlValues,
                        lampStates: NetworkState.globalLampStates
                    };
                }
                var sig = (win.target === 'active') ? NetworkState.getActiveSignal() : NetworkState.getSignal(win.target);
                if (!sig) return null;
                return { isGlobal: false, sig: sig, controls: sig.controls, texts: sig.texts, controlValues: sig.controlValues, lampStates: sig.lampStates };
            };

            var withCtx = function(fn) {
                var ctx = getCtx();
                if (!ctx) return;
                var prevTarget = SignalState.__deskTarget;
                if (!ctx.isGlobal) {
                    SignalState.__deskTarget = ctx.sig.id;
                    try {
                        return NetworkState.withSignalContext(ctx.sig, fn);
                    } finally {
                        SignalState.__deskTarget = prevTarget;
                    }
                }
                SignalState.__deskTarget = 'global';
                var bk = { c: SignalState.controls, v: SignalState.controlValues, l: SignalState.lampStates, t: SignalState.texts };
                SignalState.controls = ctx.controls;
                SignalState.controlValues = ctx.controlValues;
                SignalState.lampStates = ctx.lampStates;
                SignalState.texts = ctx.texts;
                try { return fn(); } finally {
                    SignalState.controls = bk.c; SignalState.controlValues = bk.v; SignalState.lampStates = bk.l; SignalState.texts = bk.t;
                    SignalState.__deskTarget = prevTarget;
                }
            };

            var titleTxt = win.titleLeftEl.querySelector('.wm-title-text');
            var renderDesk = function() {
                var curCtx = getCtx();
                if (titleTxt) {
                    titleTxt.textContent = curCtx ? (curCtx.isGlobal ? 'Global Interlock Desk' : ('Signal Desk: ' + curCtx.sig.id)) : 'Control Desk';
                }
                desk.innerHTML = '';
                withCtx(function() {
                    if (SignalState.controls.length === 0 && SignalState.texts.length === 0) {
                        desk.innerHTML = '<div style="padding:14px;color:var(--text-secondary);font-size:11px;">No controls on this desk yet. Click + Lever / + Rotary / + Switch above.</div>';
                    }
                    var placed = [];
                    var maxDeskW = Math.max(260, desk.clientWidth || 340);
                    for (var i = 0; i < SignalState.controls.length; i++) {
                        var ctrl = SignalState.controls[i];
                        var body = '';
                        if (ctrl.type === 'lever') body = LeverControl.render(ctrl);
                        else if (ctrl.type === 'knob') body = KnobControl.render(ctrl);
                        else if (ctrl.type === 'button') body = ButtonControl.renderButton(ctrl);
                        else if (ctrl.type === 'switch') body = ButtonControl.renderSwitch(ctrl);
                        else if (ctrl.type === 'led') body = LedControl.render(ctrl);

                        var sc = ctrl.scale || 1.0;
                        var px = Math.round((ctrl.x !== undefined ? ctrl.x : 20) / 20) * 20;
                        var py = Math.round((ctrl.y !== undefined ? ctrl.y : 20) / 20) * 20;

                        var wrap = document.createElement('div');
                        wrap.className = 'draggable-wrapper';
                        wrap.setAttribute('data-id', ctrl.id);
                        wrap.style.cssText = 'left:' + px + 'px; top:' + py + 'px; transform-origin: top left;' + (sc !== 1.0 ? (' transform: scale(' + sc + ');') : '');
                        wrap.innerHTML = body;
                        if (window.ConsoleMenu) ConsoleMenu.attachDot(wrap, ctrl.id, true);
                        desk.appendChild(wrap);

                        var cw = Math.round((wrap.offsetWidth || SignalState.getControlWidth(ctrl)) * sc);
                        var ch = Math.round((wrap.offsetHeight || SignalState.getControlHeight(ctrl)) * sc);

                        for (var p = 0; p < placed.length; p++) {
                            var b = placed[p];
                            if (px < b.r && (px + cw) > b.x && py < b.b && (py + ch) > b.y) {
                                px = Math.ceil((b.r + 14) / 20) * 20;
                                if (px + cw > maxDeskW && maxDeskW > cw + 24) {
                                    px = 20;
                                    py = Math.ceil((b.b + 14) / 20) * 20;
                                }
                                p = -1;
                            }
                        }
                        if (px !== 20 && (px + cw) > maxDeskW && placed.length > 0 && maxDeskW > cw + 24) {
                            var maxBottom = 20;
                            for (var mb = 0; mb < placed.length; mb++) maxBottom = Math.max(maxBottom, placed[mb].b);
                            px = 20;
                            py = Math.ceil((maxBottom + 14) / 20) * 20;
                        }
                        ctrl.x = px; ctrl.y = py;
                        wrap.style.left = px + 'px';
                        wrap.style.top = py + 'px';
                        placed.push({ x: px, y: py, r: px + cw, b: py + ch });
                    }
                    for (var t = 0; t < SignalState.texts.length; t++) {
                        var txt = SignalState.texts[t];
                        var tx = Math.round((txt.x !== undefined ? txt.x : 20) / 20) * 20;
                        var ty = Math.round((txt.y !== undefined ? txt.y : 140) / 20) * 20;
                        var tWrap = document.createElement('div');
                        tWrap.className = 'draggable-wrapper';
                        tWrap.setAttribute('data-text-id', txt.id);
                        var tsc = txt.scale || 1.0;
                        tWrap.style.cssText = 'left:' + tx + 'px; top:' + ty + 'px; transform-origin: top left;' + (tsc !== 1.0 ? (' transform: scale(' + tsc + ');') : '');
                        tWrap.innerHTML = '<div class="console-item text-item"><input type="text" class="text-content" value="' + txt.text + '" data-input-text="' + txt.id + '"/></div>';
                        if (window.ConsoleMenu) ConsoleMenu.attachDot(tWrap, txt.id, false);
                        desk.appendChild(tWrap);
                    }
                    LeverControl.bindEvents(desk);
                    KnobControl.bindEvents(desk);
                    ButtonControl.bindEvents(desk);
                    LedControl.bindEvents(desk);
                });
            };
            desk._withCtx = withCtx;
            desk._rerender = renderDesk;

            var syncDeskTarget = function() {
                var ctx = getCtx();
                SignalState.__deskTarget = ctx ? (ctx.isGlobal ? 'global' : ctx.sig.id) : null;
            };
            desk.addEventListener('pointerdown', syncDeskTarget, true);
            desk.addEventListener('click', syncDeskTarget, true);

            var addBtns = win.bodyEl.querySelectorAll('.wm-add-c');
            for (var b = 0; b < addBtns.length; b++) {
                addBtns[b].addEventListener('click', function() {
                    var tp = this.getAttribute('data-ctype');
                    var ctx = getCtx();
                    if (!ctx) return;
                    if (tp === 'text') {
                        ctx.texts.push({ id: 'text_' + Date.now(), text: 'Label', x: 20, y: 140, scale: 1.0 });
                        renderDesk();
                        SignalEvents.emit('state:persist');
                        return;
                    }
                    var id = tp.toUpperCase() + '_' + (ctx.controls.length + 1);
                    var item = { id: id, label: id, type: tp, x: 20, y: 20, defaultValue: 0 };
                    if (tp === 'lever') { item.color = '#d92525'; item.positions = 3; }
                    if (tp === 'knob') { item.states = ['0', '1', '2']; item.mode = 'half'; }
                    if (tp === 'button') { item.color = '#5e97f6'; item.isToggle = false; }
                    if (tp === 'led') { item.colorKey = 'green'; }
                    ctx.controls.push(item);
                    ctx.controlValues[id] = 0;
                    renderDesk();
                    SignalEvents.emit('state:persist');
                });
            }

            sel.addEventListener('change', function() {
                win.target = this.value;
                WindowManager.syncLayoutState();
                renderDesk();
            });

            var hUpd = function() {
                var prevDesk = ConsoleUI.desk;
                ConsoleUI.desk = desk;
                withCtx(function() { ConsoleUI.updateControlStates(); });
                ConsoleUI.desk = prevDesk;
            };
            var hLed = function(p) {
                if (win.target === 'global') {
                    var prevDesk = ConsoleUI.desk;
                    ConsoleUI.desk = desk;
                    ConsoleUI.setLedVisual(p.id, !!p.lit);
                    ConsoleUI.desk = prevDesk;
                }
            };

            var e1 = SignalEvents.on('network:globalControlChanged', hUpd);
            var e2 = SignalEvents.on('control:changed', hUpd);
            var e3 = SignalEvents.on('network:globalLampUpdated', hLed);
            var e4 = SignalEvents.on('network:activeSignalChanged', function() { if (win.target === 'active') renderDesk(); });
            var e5 = SignalEvents.on('network:updated', function() { fillTargets(); renderDesk(); });

            win.cleanup = function() {
                SignalEvents.off('network:globalControlChanged', e1);
                SignalEvents.off('control:changed', e2);
                SignalEvents.off('network:globalLampUpdated', e3);
                SignalEvents.off('network:activeSignalChanged', e4);
                SignalEvents.off('network:updated', e5);
            };
            renderDesk();
        }
    };

    window.WMWindows = WMWindows;
})(window);