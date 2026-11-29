(function(window) {
    'use strict';

    var TrackMapUI = {
        mount: function(win) {
            var tool = 'operate';
            var selectedTrainId = null;
            var scale = 0.9, panX = 20, panY = 20;

            win.bodyEl.innerHTML =
                '<div class="tm-container">' +
                '  <div class="tm-toolbar">' +
                '    <button class="tm-tool-btn active" data-tm-tool="operate">Operate</button>' +
                '    <button class="tm-tool-btn" data-tm-tool="signal">+ Signal</button>' +
                '    <button class="tm-tool-btn" data-tm-tool="branch">+ Branch</button>' +
                '    <button class="tm-tool-btn" data-tm-tool="train">+ Train</button>' +
                '    <button class="tm-tool-btn" data-tm-tool="nodes">Move Nodes</button>' +
                '    <span class="separator"></span>' +
                '    <button class="tm-tool-btn tm-orient-btn">Horizontal</button>' +
                '    <button class="tm-tool-btn is-play tm-step-all-btn">Step All &rarr;</button>' +
                '    <button class="tm-tool-btn tm-fit-btn">Fit</button>' +
                '  </div>' +
                '  <div class="tm-svg-wrap">' +
                '    <svg class="tm-svg" xmlns="http://www.w3.org/2000/svg"><g class="tm-root"></g></svg>' +
                '  </div>' +
                '  <div class="tm-train-popover" style="display:none;"></div>' +
                '  <div class="tm-hint-bar">Click signal to focus, click switch to throw, click train to step.</div>' +
                '</div>';

            var svgWrap = win.bodyEl.querySelector('.tm-svg-wrap');
            var root = win.bodyEl.querySelector('.tm-root');
            var hint = win.bodyEl.querySelector('.tm-hint-bar');
            var trainPop = win.bodyEl.querySelector('.tm-train-popover');
            var orientBtn = win.bodyEl.querySelector('.tm-orient-btn');

            var applyXform = function() { root.setAttribute('transform', 'translate(' + panX + ',' + panY + ') scale(' + scale + ')'); };
            var fitMap = function() {
                if (!NetworkState.nodes.length) return;
                var isV = NetworkState.mapOrientation === 'vertical';
                var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
                for (var i = 0; i < NetworkState.nodes.length; i++) {
                    var p = TrackMapRenderer.getPt(NetworkState.nodes[i], isV);
                    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
                    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
                }
                var w = Math.max(180, svgWrap.clientWidth || 400), h = Math.max(120, svgWrap.clientHeight || 220);
                var bw = Math.max(160, maxX - minX + 140), bh = Math.max(140, maxY - minY + 140);
                scale = Math.min(1.4, Math.max(0.25, Math.min((w - 24) / bw, (h - 24) / bh)));
                panX = Math.round(w / 2 - ((minX + maxX) / 2) * scale);
                panY = Math.round(h / 2 - ((minY + maxY) / 2) * scale);
                applyXform();
            };

            trainPop.innerHTML =
                '<strong class="tm-t-info"></strong>' +
                '<button class="tool-btn tm-t-prev">&larr; Step</button>' +
                '<button class="tool-btn tm-t-next">Step &rarr;</button>' +
                '<button class="tool-btn tm-t-rev">Reverse</button>' +
                '<button class="tool-btn tm-t-ren">Rename</button>' +
                '<button class="tool-btn tm-t-del" style="color:#d45b5b;">Remove</button>';
            var trainInfoEl = trainPop.querySelector('.tm-t-info');
            trainPop.addEventListener('pointerdown', function(e) { e.stopPropagation(); });
            trainPop.querySelector('.tm-t-prev').addEventListener('click', function(e) {
                e.stopPropagation();
                if (!selectedTrainId) return;
                TrainSimulator.stepTrainManual(selectedTrainId, false);
                NetworkRuntime.onTick();
            });
            trainPop.querySelector('.tm-t-next').addEventListener('click', function(e) {
                e.stopPropagation();
                if (!selectedTrainId) return;
                TrainSimulator.stepTrainManual(selectedTrainId, true);
                NetworkRuntime.onTick();
            });
            trainPop.querySelector('.tm-t-rev').addEventListener('click', function(e) {
                e.stopPropagation();
                if (!selectedTrainId) return;
                TrainSimulator.reverseTrain(selectedTrainId);
            });
            trainPop.querySelector('.tm-t-ren').addEventListener('click', function(e) {
                e.stopPropagation();
                if (!selectedTrainId) return;
                var tr = TrainSimulator.getTrain(selectedTrainId);
                var n = prompt('Enter new train name:', tr ? tr.id : selectedTrainId);
                if (n !== null && n.trim()) {
                    selectedTrainId = TrainSimulator.renameTrain(selectedTrainId, n);
                    render();
                }
            });
            trainPop.querySelector('.tm-t-del').addEventListener('click', function(e) {
                e.stopPropagation();
                if (!selectedTrainId) return;
                var delId = selectedTrainId;
                selectedTrainId = null;
                TrainSimulator.removeTrain(delId);
                NetworkRuntime.onTick();
            });

            var renderTrainBar = function() {
                var tr = selectedTrainId ? TrainSimulator.getTrain(selectedTrainId) : null;
                if (!tr) { trainPop.style.display = 'none'; return; }
                trainPop.style.display = 'flex';
                var holdInfo = '';
                if (tr.heldBySignal) {
                    var hs = NetworkState.getSignal(tr.heldBySignal);
                    var hr = hs ? NetworkTopology.getSignalStatusReason(hs) : '';
                    holdInfo = hr ? (' | ' + hr) : (' | Held @ ' + tr.heldBySignal);
                }
                trainInfoEl.textContent = tr.id + ' [' + (tr.status || 'READY') + ' | ' + (tr.maxSpeed !== undefined ? tr.maxSpeed : 80) + ' km/h' + holdInfo + ']';
            };

            var updateRouteSummary = function() {
                if (tool !== 'operate') return;
                var parts = [];
                for (var r = 0; r < NetworkState.routes.length; r++) {
                    if (NetworkState.routes[r].active) parts.push('Route:' + NetworkState.routes[r].id);
                }
                for (var w = 0; w < NetworkState.switches.length; w++) {
                    var sw = NetworkState.switches[w];
                    var leg = sw.position === 'REVERSE' ? sw.reverseBlock : sw.normalBlock;
                    parts.push(sw.id + '->' + leg);
                }
                hint.textContent = (parts.length ? ('Lined: ' + parts.join(' | ') + '  |  ') : '') + 'Blue=Lined  Red=Occupied  Gap=Closed';
            };

            var render = function() {
                orientBtn.textContent = NetworkState.mapOrientation === 'vertical' ? 'Vertical' : 'Horizontal';
                root.innerHTML = TrackMapRenderer.render(selectedTrainId);
                applyXform();
                renderTrainBar();
                updateRouteSummary();
            };

            var toolBtns = win.bodyEl.querySelectorAll('[data-tm-tool]');
            for (var i = 0; i < toolBtns.length; i++) {
                toolBtns[i].addEventListener('click', function() {
                    for (var k = 0; k < toolBtns.length; k++) toolBtns[k].classList.remove('active');
                    this.classList.add('active');
                    tool = this.getAttribute('data-tm-tool');
                    var msgs = {
                        operate: 'Operate: Click signal to focus, switch to throw, train to step.',
                        signal: 'Add Signal: Click any track block to place a signal.',
                        branch: 'Add Branch: Click a node to attach a diverging branch & switch.',
                        train: 'Add Train: Click any track block to place a train.',
                        nodes: 'Move Nodes: Drag any track node to reshape the layout.'
                    };
                    hint.textContent = msgs[tool] || '';
                });
            }

            orientBtn.addEventListener('click', function() {
                NetworkState.mapOrientation = NetworkState.mapOrientation === 'vertical' ? 'horizontal' : 'vertical';
                fitMap(); render(); SignalEvents.emit('state:persist');
            });
            win.bodyEl.querySelector('.tm-step-all-btn').addEventListener('click', function() {
                TrainSimulator.stepAllTrains();
                NetworkRuntime.onTick();
            });
            win.bodyEl.querySelector('.tm-fit-btn').addEventListener('click', fitMap);

            var dragMode = null, dragId = null, sx = 0, sy = 0;
            svgWrap.addEventListener('pointerdown', function(e) {
                var sigEl = e.target.closest('.tm-signal-btn');
                var swEl = e.target.closest('.tm-switch-btn');
                var trEl = e.target.closest('.tm-train-btn');
                var ndEl = e.target.closest('.tm-node-pt');
                var blkEl = e.target.closest('.tm-block-hit');

                if (sigEl && tool === 'operate') {
                    NetworkState.setActiveSignal(sigEl.getAttribute('data-signal-id'));
                    render(); return;
                }
                if (swEl && tool === 'operate') {
                    NetworkTopology.toggleSwitch(swEl.getAttribute('data-switch-id'));
                    NetworkRuntime.onTick(); render(); return;
                }
                if (trEl && tool === 'operate') {
                    selectedTrainId = trEl.getAttribute('data-train-id');
                    dragMode = 'train'; dragId = selectedTrainId;
                    render(); return;
                }
                if (ndEl && tool === 'branch') {
                    NetworkTopology.addBranchFromNode(ndEl.getAttribute('data-node-id'));
                    render(); return;
                }
                if (ndEl && tool === 'nodes') {
                    dragMode = 'node'; dragId = ndEl.getAttribute('data-node-id');
                    return;
                }
                if (blkEl && tool === 'signal') {
                    var sig = NetworkTopology.addSignalOnBlock(blkEl.getAttribute('data-block-id'), {});
                    NetworkRuntime.compileSignal(sig);
                    NetworkState.setActiveSignal(sig.id);
                    NetworkRuntime.onTick(); render(); return;
                }
                if (blkEl && tool === 'train') {
                    var tr = TrainSimulator.placeTrain(blkEl.getAttribute('data-block-id'), {});
                    if (tr) selectedTrainId = tr.id;
                    NetworkRuntime.onTick(); render(); return;
                }
                dragMode = 'pan'; sx = e.clientX - panX; sy = e.clientY - panY;
                svgWrap.classList.add('grabbing');
            });

            var onMove = function(e) {
                if (!dragMode) return;
                if (dragMode === 'pan') {
                    panX = e.clientX - sx; panY = e.clientY - sy; applyXform();
                } else if (dragMode === 'node') {
                    var rect = svgWrap.getBoundingClientRect();
                    var gx = Math.round(((e.clientX - rect.left - panX) / scale) / 20) * 20;
                    var gy = Math.round(((e.clientY - rect.top - panY) / scale) / 20) * 20;
                    var nd = NetworkTopology.getNode(dragId);
                    if (nd) {
                        if (NetworkState.mapOrientation === 'vertical') { nd.y = gx; nd.x = gy; }
                        else { nd.x = gx; nd.y = gy; }
                        render();
                    }
                }
            };
            var onUp = function(e) {
                if (dragMode === 'train' && dragId) {
                    var hit = document.elementFromPoint(e.clientX, e.clientY);
                    var bHit = hit && hit.closest ? hit.closest('.tm-block-hit') : null;
                    if (bHit) {
                        TrainSimulator.moveTrainToBlock(dragId, bHit.getAttribute('data-block-id'), 0.5);
                        NetworkRuntime.onTick();
                    }
                }
                if (dragMode === 'node') SignalEvents.emit('state:persist');
                dragMode = null; dragId = null; svgWrap.classList.remove('grabbing');
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            svgWrap.addEventListener('wheel', function(e) {
                e.preventDefault();
                var oldScale = scale;
                var newScale = Math.min(3.0, Math.max(0.25, oldScale * (e.deltaY > 0 ? 0.9 : 1.1)));
                var cx = (svgWrap.clientWidth || 400) / 2;
                var cy = (svgWrap.clientHeight || 220) / 2;
                panX = cx - (cx - panX) * (newScale / oldScale);
                panY = cy - (cy - panY) * (newScale / oldScale);
                scale = newScale;
                applyXform();
            }, { passive: false });

            var e1 = SignalEvents.on('network:map:updated', render);
            var e2 = SignalEvents.on('network:aspect:changed', render);
            var e3 = SignalEvents.on('network:lamp:updated', render);
            var e4 = SignalEvents.on('network:updated', render);
            var e5 = SignalEvents.on('network:activeSignalChanged', render);

            win.onResize = fitMap;
            win.cleanup = function() {
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
                SignalEvents.off('network:map:updated', e1);
                SignalEvents.off('network:aspect:changed', e2);
                SignalEvents.off('network:lamp:updated', e3);
                SignalEvents.off('network:updated', e4);
                SignalEvents.off('network:activeSignalChanged', e5);
            };
            setTimeout(function() { fitMap(); render(); }, 25);
        }
    };

    window.TrackMapUI = TrackMapUI;
})(window);