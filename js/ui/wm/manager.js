(function(window) {
    'use strict';

    var WindowManager = {
        desktop: null,
        windows: [],
        topZ: 10,
        snapPreviewEl: null,
        guides: [],
        activePopover: null,

        init: function() {
            this.desktop = document.getElementById('wmDesktop');
            var self = this;
            window.addEventListener('resize', function() {
                if (NetworkState.mode === 'network') self.relayoutAll();
            });
            window.addEventListener('pointerdown', function(e) {
                if (self.activePopover && !self.activePopover.contains(e.target) && !e.target.classList.contains('wm-btn-snap')) {
                    self.closePopover();
                }
            });
            window.addEventListener('keydown', function(e) {
                if (!window.NetworkState || NetworkState.mode !== 'network') return;
                if (e.altKey && !e.ctrlKey && !e.metaKey && e.key >= '1' && e.key <= '9') {
                    var idx = parseInt(e.key, 10) - 1;
                    if (NetworkState.workspaces && NetworkState.workspaces[idx]) {
                        e.preventDefault();
                        self.switchWorkspace(NetworkState.workspaces[idx].id);
                    }
                }
            });
        },

        renderWorkspaceBar: function() {
            var bar = document.getElementById('workspaceBar');
            if (!bar || !window.NetworkState) return;
            var wsList = NetworkState.workspaces || [];
            if (wsList.length === 0) {
                NetworkState.getActiveWorkspace();
                wsList = NetworkState.workspaces;
            }
            var self = this;
            bar.innerHTML = '';
            for (var i = 0; i < wsList.length; i++) {
                (function(ws, idx) {
                    var b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'ws-pill-btn' + (ws.id === NetworkState.activeWorkspaceId ? ' active' : '');
                    var idxSpan = document.createElement('span');
                    idxSpan.className = 'ws-idx';
                    idxSpan.textContent = String(idx + 1);
                    var nameSpan = document.createElement('span');
                    nameSpan.textContent = ws.name;
                    b.appendChild(idxSpan);
                    b.appendChild(nameSpan);
                    b.title = 'Workspace ' + (idx + 1) + ': ' + ws.name + ' (Alt+' + (idx + 1) + ')';
                    b.addEventListener('click', function() {
                        self.switchWorkspace(ws.id);
                    });
                    bar.appendChild(b);
                })(wsList[i], i);
            }
            var addB = document.createElement('button');
            addB.type = 'button';
            addB.className = 'ws-add-btn';
            addB.textContent = '+';
            addB.title = 'Add Workspace';
            addB.addEventListener('click', function() { self.addWorkspace(); });
            bar.appendChild(addB);
        },

        loadWorkspace: function(wsId) {
            if (!window.NetworkState) return;
            if (wsId) NetworkState.activeWorkspaceId = wsId;
            var ws = NetworkState.getActiveWorkspace();
            NetworkState.activeWorkspaceId = ws.id;
            this.loadLayout(ws.windows);
            this.renderWorkspaceBar();
        },

        switchWorkspace: function(wsId) {
            if (!window.NetworkState || NetworkState.activeWorkspaceId === wsId) return;
            this.syncLayoutState();
            this.loadWorkspace(wsId);
            SignalEvents.emit('state:persist');
        },

        addWorkspace: function(customName) {
            if (!window.NetworkState) return;
            this.syncLayoutState();
            var num = (NetworkState.workspaces ? NetworkState.workspaces.length : 0) + 1;
            var nm = customName || prompt('New workspace name:', 'WS ' + num);
            if (nm === null) return;
            nm = nm.trim() || ('WS ' + num);
            var ws = {
                id: 'ws_' + Date.now(),
                name: nm,
                windows: [
                    { id: 'win_map_' + Date.now(), type: 'trackmap', title: 'Track Layout Map', x: 0, y: 0, w: 100, h: 100 }
                ]
            };
            NetworkState.workspaces.push(ws);
            this.loadWorkspace(ws.id);
            SignalEvents.emit('state:persist');
        },

        removeWorkspace: function(wsId) {
            if (!window.NetworkState || !NetworkState.workspaces || NetworkState.workspaces.length <= 1) return;
            var targetId = wsId || NetworkState.activeWorkspaceId;
            NetworkState.workspaces = NetworkState.workspaces.filter(function(w) { return w.id !== targetId; });
            var next = NetworkState.workspaces[0];
            this.loadWorkspace(next.id);
            SignalEvents.emit('state:persist');
        },

        focusOrOpenType: function(type, fallbackSpec) {
            for (var i = 0; i < this.windows.length; i++) {
                if (this.windows[i].type === type) {
                    this.focusWindow(this.windows[i]);
                    return;
                }
            }
            if (window.NetworkState && NetworkState.workspaces) {
                for (var w = 0; w < NetworkState.workspaces.length; w++) {
                    var ws = NetworkState.workspaces[w];
                    for (var k = 0; k < (ws.windows || []).length; k++) {
                        if (ws.windows[k].type === type) {
                            this.switchWorkspace(ws.id);
                            return;
                        }
                    }
                }
            }
            this.openWindow(fallbackSpec);
        },

        clear: function() {
            this.closePopover();
            for (var i = 0; i < this.windows.length; i++) {
                if (this.windows[i].cleanup) this.windows[i].cleanup();
            }
            this.windows = [];
            if (this.desktop) this.desktop.innerHTML = '';
            this.snapPreviewEl = null;
        },

        ensureHelpers: function() {
            if (!this.desktop) return;
            if (!this.snapPreviewEl) {
                this.snapPreviewEl = document.createElement('div');
                this.snapPreviewEl.className = 'wm-snap-preview';
                this.desktop.appendChild(this.snapPreviewEl);
            }
        },

        loadLayout: function(specs) {
            this.clear();
            this.ensureHelpers();
            var list = (specs && specs.length) ? specs : [
                { id: 'win_map', type: 'trackmap', title: 'Track Layout Map', x: 0, y: 0, w: 62, h: 52 },
                { id: 'win_desk', type: 'controldesk', title: 'Control Desk', target: 'global', x: 0, y: 52, w: 62, h: 48 },
                { id: 'win_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 62, y: 0, w: 38, h: 55 },
                { id: 'win_net', type: 'networkmanager', title: 'Network Manager', x: 62, y: 55, w: 38, h: 45 }
            ];
            for (var i = 0; i < list.length; i++) {
                this.openWindow(list[i], true);
            }
            this.syncLayoutState();
        },

        autoTile: function() {
            var vis = this.windows.filter(function(w) { return !w.minimized; });
            if (vis.length === 0) return;
            var cols = vis.length <= 2 ? vis.length : (vis.length <= 4 ? 2 : 3);
            var rows = Math.ceil(vis.length / cols);
            for (var i = 0; i < vis.length; i++) {
                var c = i % cols, r = Math.floor(i / cols);
                vis[i].xPct = (c / cols) * 100;
                vis[i].yPct = (r / rows) * 100;
                vis[i].wPct = 100 / cols;
                vis[i].hPct = 100 / rows;
                vis[i].maximized = false;
            }
            this.relayoutAll();
            this.syncLayoutState();
        },

        pctToPx: function(win) {
            var d = this.desktop.getBoundingClientRect();
            var dw = Math.max(320, d.width), dh = Math.max(240, d.height);
            var gap = WMSnap.GAP;
            var x = Math.round((win.xPct / 100) * dw) + gap / 2;
            var y = Math.round((win.yPct / 100) * dh) + gap / 2;
            var w = Math.round((win.wPct / 100) * dw) - gap;
            var h = Math.round((win.hPct / 100) * dh) - gap;
            return {
                x: Math.max(gap, x),
                y: Math.max(gap, y),
                w: Math.max(180, Math.min(dw - gap * 2, w)),
                h: Math.max(120, Math.min(dh - gap * 2, h))
            };
        },

        pxToPct: function(px) {
            var d = this.desktop.getBoundingClientRect();
            var dw = Math.max(320, d.width), dh = Math.max(240, d.height);
            var gap = WMSnap.GAP;
            return {
                xPct: Math.max(0, Math.min(90, ((px.x - gap / 2) / dw) * 100)),
                yPct: Math.max(0, Math.min(90, ((px.y - gap / 2) / dh) * 100)),
                wPct: Math.max(12, Math.min(100, ((px.w + gap) / dw) * 100)),
                hPct: Math.max(12, Math.min(100, ((px.h + gap) / dh) * 100))
            };
        },

        applyRect: function(win) {
            var r = win.maximized
                ? { x: WMSnap.GAP, y: WMSnap.GAP, w: Math.max(240, this.desktop.clientWidth - WMSnap.GAP * 2), h: Math.max(180, this.desktop.clientHeight - WMSnap.GAP * 2) }
                : this.pctToPx(win);
            win.el.style.left = r.x + 'px';
            win.el.style.top = r.y + 'px';
            win.el.style.width = r.w + 'px';
            win.el.style.height = r.h + 'px';
            if (win.onResize) win.onResize();
        },

        relayoutAll: function() {
            for (var i = 0; i < this.windows.length; i++) this.applyRect(this.windows[i]);
        },

        focusWindow: function(win) {
            this.topZ++;
            for (var i = 0; i < this.windows.length; i++) this.windows[i].el.classList.remove('is-focused');
            win.zIndex = this.topZ;
            win.el.style.zIndex = this.topZ;
            win.el.classList.add('is-focused');
        },

        openWindow: function(spec, skipPersist) {
            this.ensureHelpers();
            var id = spec.id || ('win_' + Date.now() + '_' + Math.floor(Math.random() * 1000));
            var win = {
                id: id,
                type: spec.type,
                title: spec.title || spec.type,
                target: spec.target || 'active',
                xPct: spec.x !== undefined ? spec.x : 12 + (this.windows.length % 4) * 5,
                yPct: spec.y !== undefined ? spec.y : 8 + (this.windows.length % 4) * 5,
                wPct: spec.w !== undefined ? spec.w : 44,
                hPct: spec.h !== undefined ? spec.h : 54,
                minimized: false,
                maximized: false,
                zIndex: ++this.topZ,
                el: null,
                bodyEl: null,
                cleanup: null,
                onResize: null
            };

            var el = document.createElement('div');
            el.className = 'wm-window';
            el.style.zIndex = win.zIndex;

            var bar = document.createElement('div');
            bar.className = 'wm-titlebar';

            var left = document.createElement('div');
            left.className = 'wm-title-left';
            left.innerHTML = '<span class="wm-title-dot"></span><span class="wm-title-text"></span>';
            left.querySelector('.wm-title-text').textContent = win.title;
            bar.appendChild(left);

            var acts = document.createElement('div');
            acts.className = 'wm-win-actions';
            acts.innerHTML =
                '<button class="wm-btn wm-btn-snap" title="Snap Layout">&#9638;</button>' +
                '<button class="wm-btn wm-btn-min" title="Minimize">&#8722;</button>' +
                '<button class="wm-btn wm-btn-max" title="Maximize">&#9633;</button>' +
                '<button class="wm-btn wm-btn-close" title="Close">&times;</button>';
            bar.appendChild(acts);

            var body = document.createElement('div');
            body.className = 'wm-body';
            el.appendChild(bar);
            el.appendChild(body);

            var dirs = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];
            for (var d = 0; d < dirs.length; d++) {
                var h = document.createElement('div');
                h.className = 'wm-resize-handle wm-resize-' + dirs[d];
                h.setAttribute('data-dir', dirs[d]);
                el.appendChild(h);
                this.bindResize(win, h, dirs[d]);
            }

            win.el = el;
            win.bodyEl = body;
            win.titleLeftEl = left;
            this.desktop.appendChild(el);
            this.windows.push(win);
            this.bindWindowEvents(win, bar, acts);
            this.applyRect(win);
            this.focusWindow(win);

            if (window.WMWindows) WMWindows.mount(win);
            if (!skipPersist) this.syncLayoutState();
            return win;
        },

        closeWindow: function(winId) {
            for (var i = 0; i < this.windows.length; i++) {
                if (this.windows[i].id === winId) {
                    var w = this.windows[i];
                    if (w.cleanup) w.cleanup();
                    if (w.el && w.el.parentNode) w.el.parentNode.removeChild(w.el);
                    this.windows.splice(i, 1);
                    this.syncLayoutState();
                    break;
                }
            }
        },

        bindWindowEvents: function(win, bar, acts) {
            var self = this;
            win.el.addEventListener('pointerdown', function() { self.focusWindow(win); });

            acts.querySelector('.wm-btn-close').addEventListener('click', function(e) {
                e.stopPropagation();
                self.closeWindow(win.id);
            });
            acts.querySelector('.wm-btn-min').addEventListener('click', function(e) {
                e.stopPropagation();
                win.minimized = !win.minimized;
                win.el.classList.toggle('is-minimized', win.minimized);
            });
            acts.querySelector('.wm-btn-max').addEventListener('click', function(e) {
                e.stopPropagation();
                win.maximized = !win.maximized;
                win.minimized = false;
                win.el.classList.remove('is-minimized');
                self.applyRect(win);
            });
            var snapBtn = acts.querySelector('.wm-btn-snap');
            snapBtn.addEventListener('click', function(e) {
                e.stopPropagation();
                self.openSnapPopover(win, snapBtn);
            });

            var dragging = false, sx = 0, sy = 0, startPx = null, zoneSnap = null;
            bar.addEventListener('pointerdown', function(e) {
                if (e.target.closest('button, select, input')) return;
                dragging = true;
                self.focusWindow(win);
                if (win.maximized) { win.maximized = false; self.applyRect(win); }
                sx = e.clientX; sy = e.clientY;
                startPx = {
                    x: parseFloat(win.el.style.left) || 0,
                    y: parseFloat(win.el.style.top) || 0,
                    w: parseFloat(win.el.style.width) || 300,
                    h: parseFloat(win.el.style.height) || 240
                };
                try { bar.setPointerCapture(e.pointerId); } catch (err) {}
            });

            bar.addEventListener('pointermove', function(e) {
                if (!dragging) return;
                var dRect = self.desktop.getBoundingClientRect();
                var others = self.getOtherPxRects(win);
                var raw = { x: startPx.x + (e.clientX - sx), y: startPx.y + (e.clientY - sy), w: startPx.w, h: startPx.h };
                var snapped = WMSnap.snapDragRect(raw, others, dRect.width, dRect.height);
                win.el.style.left = snapped.rect.x + 'px';
                win.el.style.top = snapped.rect.y + 'px';
                self.renderGuides(snapped.guides);

                zoneSnap = WMSnap.detectZoneSnap(e.clientX, e.clientY, dRect);
                self.showZonePreview(zoneSnap, dRect);
            });

            var stopDrag = function(e) {
                if (!dragging) return;
                dragging = false;
                try { bar.releasePointerCapture(e.pointerId); } catch (err) {}
                self.clearGuides();
                self.showZonePreview(null);
                if (zoneSnap) {
                    win.xPct = zoneSnap.x; win.yPct = zoneSnap.y; win.wPct = zoneSnap.w; win.hPct = zoneSnap.h;
                    zoneSnap = null;
                    self.applyRect(win);
                } else {
                    var cur = {
                        x: parseFloat(win.el.style.left) || 0,
                        y: parseFloat(win.el.style.top) || 0,
                        w: parseFloat(win.el.style.width) || 300,
                        h: parseFloat(win.el.style.height) || 240
                    };
                    var p = self.pxToPct(cur);
                    win.xPct = p.xPct; win.yPct = p.yPct; win.wPct = p.wPct; win.hPct = p.hPct;
                }
                self.syncLayoutState();
            };
            bar.addEventListener('pointerup', stopDrag);
            bar.addEventListener('pointercancel', stopDrag);
        },

        bindResize: function(win, handle, dir) {
            var self = this, resizing = false, sx = 0, sy = 0, startPx = null;
            handle.addEventListener('pointerdown', function(e) {
                e.stopPropagation();
                resizing = true;
                self.focusWindow(win);
                win.maximized = false;
                sx = e.clientX; sy = e.clientY;
                startPx = {
                    x: parseFloat(win.el.style.left) || 0,
                    y: parseFloat(win.el.style.top) || 0,
                    w: parseFloat(win.el.style.width) || 300,
                    h: parseFloat(win.el.style.height) || 240
                };
                try { handle.setPointerCapture(e.pointerId); } catch (err) {}
            });

            handle.addEventListener('pointermove', function(e) {
                if (!resizing) return;
                var dx = e.clientX - sx, dy = e.clientY - sy;
                var raw = { x: startPx.x, y: startPx.y, w: startPx.w, h: startPx.h };
                if (dir.indexOf('e') !== -1) raw.w = Math.max(180, startPx.w + dx);
                if (dir.indexOf('s') !== -1) raw.h = Math.max(120, startPx.h + dy);
                if (dir.indexOf('w') !== -1) { var nw = Math.max(180, startPx.w - dx); raw.x = startPx.x + (startPx.w - nw); raw.w = nw; }
                if (dir.indexOf('n') !== -1) { var nh = Math.max(120, startPx.h - dy); raw.y = startPx.y + (startPx.h - nh); raw.h = nh; }

                var dRect = self.desktop.getBoundingClientRect();
                var res = WMSnap.snapResizeRect(raw, dir, self.getOtherPxRects(win), dRect.width, dRect.height);
                win.el.style.left = res.rect.x + 'px';
                win.el.style.top = res.rect.y + 'px';
                win.el.style.width = res.rect.w + 'px';
                win.el.style.height = res.rect.h + 'px';
                self.renderGuides(res.guides);
                if (win.onResize) win.onResize();
            });

            var stopRes = function(e) {
                if (!resizing) return;
                resizing = false;
                try { handle.releasePointerCapture(e.pointerId); } catch (err) {}
                self.clearGuides();
                var p = self.pxToPct({
                    x: parseFloat(win.el.style.left) || 0,
                    y: parseFloat(win.el.style.top) || 0,
                    w: parseFloat(win.el.style.width) || 300,
                    h: parseFloat(win.el.style.height) || 240
                });
                win.xPct = p.xPct; win.yPct = p.yPct; win.wPct = p.wPct; win.hPct = p.hPct;
                self.syncLayoutState();
            };
            handle.addEventListener('pointerup', stopRes);
            handle.addEventListener('pointercancel', stopRes);
        },

        getOtherPxRects: function(win) {
            var out = [];
            for (var i = 0; i < this.windows.length; i++) {
                var w = this.windows[i];
                if (w.id === win.id || w.minimized) continue;
                out.push({
                    x: parseFloat(w.el.style.left) || 0,
                    y: parseFloat(w.el.style.top) || 0,
                    w: parseFloat(w.el.style.width) || 200,
                    h: parseFloat(w.el.style.height) || 150
                });
            }
            return out;
        },

        renderGuides: function(list) {
            this.clearGuides();
            for (var i = 0; i < list.length; i++) {
                var g = document.createElement('div');
                g.className = 'wm-snap-guide';
                if (list[i].axis === 'x') g.style.cssText = 'left:' + list[i].pos + 'px; top:0; bottom:0; width:1px;';
                else g.style.cssText = 'top:' + list[i].pos + 'px; left:0; right:0; height:1px;';
                this.desktop.appendChild(g);
                this.guides.push(g);
            }
        },

        clearGuides: function() {
            for (var i = 0; i < this.guides.length; i++) {
                if (this.guides[i].parentNode) this.guides[i].parentNode.removeChild(this.guides[i]);
            }
            this.guides = [];
        },

        showZonePreview: function(zone, dRect) {
            if (!this.snapPreviewEl) return;
            if (!zone) { this.snapPreviewEl.style.display = 'none'; return; }
            var gap = WMSnap.GAP;
            this.snapPreviewEl.style.display = 'block';
            this.snapPreviewEl.style.left = ((zone.x / 100) * dRect.width + gap) + 'px';
            this.snapPreviewEl.style.top = ((zone.y / 100) * dRect.height + gap) + 'px';
            this.snapPreviewEl.style.width = ((zone.w / 100) * dRect.width - gap * 2) + 'px';
            this.snapPreviewEl.style.height = ((zone.h / 100) * dRect.height - gap * 2) + 'px';
        },

        openSnapPopover: function(win, anchorBtn) {
            this.closePopover();
            var pop = document.createElement('div');
            pop.className = 'wm-snap-popover';
            var self = this;
            WMSnap.SNAP_LAYOUTS.forEach(function(tile) {
                var b = document.createElement('button');
                b.className = 'wm-snap-tile-btn';
                b.textContent = tile.label;
                b.addEventListener('click', function(e) {
                    e.stopPropagation();
                    win.maximized = false; win.minimized = false; win.el.classList.remove('is-minimized');
                    win.xPct = tile.x; win.yPct = tile.y; win.wPct = tile.w; win.hPct = tile.h;
                    self.applyRect(win);
                    self.syncLayoutState();
                    self.closePopover();
                });
                pop.appendChild(b);
            });
            var rect = anchorBtn.getBoundingClientRect();
            pop.style.top = (rect.bottom + 4) + 'px';
            pop.style.left = Math.max(8, Math.min(window.innerWidth - 165, rect.right - 150)) + 'px';
            document.body.appendChild(pop);
            this.activePopover = pop;
        },

        closePopover: function() {
            if (this.activePopover && this.activePopover.parentNode) {
                this.activePopover.parentNode.removeChild(this.activePopover);
            }
            this.activePopover = null;
        },

        syncLayoutState: function() {
            if (!window.NetworkState) return;
            var mapped = this.windows.map(function(w) {
                return {
                    id: w.id, type: w.type, title: w.title, target: w.target,
                    x: Math.round(w.xPct * 10) / 10, y: Math.round(w.yPct * 10) / 10,
                    w: Math.round(w.wPct * 10) / 10, h: Math.round(w.hPct * 10) / 10
                };
            });
            NetworkState.windowLayout = mapped;
            var actWs = NetworkState.getActiveWorkspace();
            if (actWs) actWs.windows = JSON.parse(JSON.stringify(mapped));
            SignalEvents.emit('state:persist');
        }
    };

    window.WindowManager = WindowManager;
})(window);