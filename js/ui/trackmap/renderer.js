(function(window) {
    'use strict';

    var TrackMapRenderer = {
        getPt: function(node, isVert) {
            return isVert ? { x: node.y, y: node.x } : { x: node.x, y: node.y };
        },

        getBlockGeometry: function(blk, isVert) {
            var n1 = NetworkTopology.getNode(blk.fromNode);
            var n2 = NetworkTopology.getNode(blk.toNode);
            if (!n1 || !n2) return null;
            var p1 = this.getPt(n1, isVert), p2 = this.getPt(n2, isVert);

            var parallelCount = 0;
            for (var i = 0; i < NetworkState.blocks.length; i++) {
                var ob = NetworkState.blocks[i];
                if (ob.id !== blk.id && ((ob.fromNode === blk.fromNode && ob.toNode === blk.toNode) || (ob.fromNode === blk.toNode && ob.toNode === blk.fromNode))) {
                    parallelCount++;
                }
            }
            var curveOff = (blk.trackType === 'branch' && parallelCount > 0) ? 75 : 0;
            var mx = (p1.x + p2.x) / 2 + (isVert ? curveOff : 0);
            var my = (p1.y + p2.y) / 2 + (isVert ? 0 : curveOff);
            return { p1: p1, p2: p2, mx: mx, my: my, curved: curveOff !== 0 };
        },

        evalBlockAt: function(geom, t) {
            if (!geom) return { x: 0, y: 0, angle: 0 };
            if (!geom.curved) {
                var x = geom.p1.x + (geom.p2.x - geom.p1.x) * t;
                var y = geom.p1.y + (geom.p2.y - geom.p1.y) * t;
                var ang = Math.atan2(geom.p2.y - geom.p1.y, geom.p2.x - geom.p1.x);
                return { x: x, y: y, angle: ang };
            }
            var u = 1 - t;
            var qx = u * u * geom.p1.x + 2 * u * t * geom.mx + t * t * geom.p2.x;
            var qy = u * u * geom.p1.y + 2 * u * t * geom.my + t * t * geom.p2.y;
            var dx = 2 * u * (geom.mx - geom.p1.x) + 2 * t * (geom.p2.x - geom.mx);
            var dy = 2 * u * (geom.my - geom.p1.y) + 2 * t * (geom.p2.y - geom.my);
            return { x: qx, y: qy, angle: Math.atan2(dy, dx) };
        },

        getSignalLampColor: function(sig) {
            if (!sig || !sig.lampStates) return '#4b5563';
            var lMap = {};
            for (var i = 0; i < sig.lamps.length; i++) lMap[sig.lamps[i].id] = sig.lamps[i].color;
            for (var lid in sig.lampStates) {
                if (sig.lampStates[lid]) {
                    var c = (lMap[lid] || '').toLowerCase();
                    if (c === 'green') return '#22c55e';
                    if (c === 'yellow') return '#f59e0b';
                    if (c === 'red') return '#ef4444';
                    if (c === 'white') return '#e2e8f0';
                }
            }
            return '#64748b';
        },

        render: function(selectedTrainId) {
            var isVert = NetworkState.mapOrientation === 'vertical';
            var out = '<g class="tm-layer-blocks">';

            for (var i = 0; i < NetworkState.blocks.length; i++) {
                var blk = NetworkState.blocks[i];
                var g = this.getBlockGeometry(blk, isVert);
                if (!g) continue;
                var d = g.curved
                    ? ('M ' + g.p1.x + ' ' + g.p1.y + ' Q ' + g.mx + ' ' + g.my + ' ' + g.p2.x + ' ' + g.p2.y)
                    : ('M ' + g.p1.x + ' ' + g.p1.y + ' L ' + g.p2.x + ' ' + g.p2.y);

                var stroke = blk.occupied ? '#ef4444' : (blk.lockedByRoute ? '#10b981' : '#334155');
                var glow = blk.occupied ? 'filter:drop-shadow(0 0 6px rgba(239,68,68,0.85));' : (blk.lockedByRoute ? 'filter:drop-shadow(0 0 4px rgba(16,185,129,0.65));' : '');
                out += '<path class="tm-block-hit" data-block-id="' + blk.id + '" d="' + d + '" stroke="transparent" stroke-width="24" fill="none" style="cursor:pointer;"/>';
                out += '<path d="' + d + '" stroke="#0f172a" stroke-width="11" stroke-linecap="round" fill="none" pointer-events="none"/>';
                out += '<path d="' + d + '" stroke="' + stroke + '" stroke-width="5" stroke-linecap="round" fill="none" style="' + glow + '" pointer-events="none"/>';
                var mid = this.evalBlockAt(g, 0.45);
                var lblY = mid.y + (isVert ? 0 : 18);
                var lblX = mid.x + (isVert ? -26 : 0);
                out += '<text x="' + lblX + '" y="' + lblY + '" fill="' + (blk.occupied ? '#fca5a5' : '#64748b') + '" font-size="9" font-weight="700" text-anchor="middle" pointer-events="none">' + blk.id + '</text>';
            }
            out += '</g><g class="tm-layer-nodes">';

            for (var n = 0; n < NetworkState.nodes.length; n++) {
                var nd = NetworkState.nodes[n];
                var pt = this.getPt(nd, isVert);
                out += '<circle class="tm-node-pt" data-node-id="' + nd.id + '" cx="' + pt.x + '" cy="' + pt.y + '" r="6" fill="#1e293b" stroke="#64748b" stroke-width="2" style="cursor:pointer;"/>';
            }
            out += '</g><g class="tm-layer-switches">';

            for (var w = 0; w < NetworkState.switches.length; w++) {
                var sw = NetworkState.switches[w];
                var sNd = NetworkTopology.getNode(sw.nodeId);
                if (!sNd) continue;
                var sp = this.getPt(sNd, isVert);
                var isRev = sw.position === 'REVERSE';
                var col = isRev ? '#f59e0b' : '#38bdf8';
                out += '<g class="tm-switch-btn" data-switch-id="' + sw.id + '" style="cursor:pointer;">';
                out += '  <circle cx="' + sp.x + '" cy="' + sp.y + '" r="12" fill="#0f172a" stroke="' + col + '" stroke-width="2.5"/>';
                out += '  <text x="' + sp.x + '" y="' + (sp.y + 3) + '" fill="' + col + '" font-size="9" font-weight="800" text-anchor="middle">' + (isRev ? 'R' : 'N') + '</text>';
                out += '  <rect x="' + (sp.x - 22) + '" y="' + (sp.y - 28) + '" width="44" height="14" rx="3" fill="#111827" stroke="' + col + '" stroke-width="1"/>';
                out += '  <text x="' + sp.x + '" y="' + (sp.y - 18) + '" fill="#e2e8f0" font-size="8" font-weight="700" text-anchor="middle">' + sw.id + (sw.locked ? '*' : '') + '</text>';
                out += '</g>';
            }
            out += '</g><g class="tm-layer-signals">';

            for (var s = 0; s < NetworkState.signals.length; s++) {
                var sig = NetworkState.signals[s];
                var sBlk = NetworkTopology.getBlock(sig.blockId);
                var sg = sBlk ? this.getBlockGeometry(sBlk, isVert) : null;
                if (!sg) continue;
                var pos = this.evalBlockAt(sg, sig.pos || 0.85);
                var nx = -Math.sin(pos.angle) * (sig.direction === 1 ? -18 : 18);
                var ny = Math.cos(pos.angle) * (sig.direction === 1 ? -18 : 18);
                var sx = pos.x + nx, sy = pos.y + ny;
                var isAct = sig.id === NetworkState.activeSignalId;
                var lampCol = this.getSignalLampColor(sig);

                out += '<g class="tm-signal-btn" data-signal-id="' + sig.id + '" style="cursor:pointer;">';
                out += '  <line x1="' + pos.x + '" y1="' + pos.y + '" x2="' + sx + '" y2="' + sy + '" stroke="#475569" stroke-width="2"/>';
                if (isAct) out += '  <circle cx="' + sx + '" cy="' + sy + '" r="13" fill="none" stroke="#3b82f6" stroke-width="2" stroke-dasharray="3 2"/>';
                out += '  <circle cx="' + sx + '" cy="' + sy + '" r="9" fill="#090b10" stroke="#64748b" stroke-width="2"/>';
                out += '  <circle cx="' + sx + '" cy="' + sy + '" r="5.5" fill="' + lampCol + '" style="filter:drop-shadow(0 0 5px ' + lampCol + ');"/>';
                out += '  <text x="' + sx + '" y="' + (sy - 13) + '" fill="' + (isAct ? '#93c5fd' : '#cbd5e1') + '" font-size="9" font-weight="700" text-anchor="middle">' + sig.id + '</text>';
                out += '</g>';
            }
            out += '</g><g class="tm-layer-trains">';

            for (var t = 0; t < NetworkState.trains.length; t++) {
                var tr = NetworkState.trains[t];
                var tBlk = NetworkTopology.getBlock(tr.blockId);
                var tg = tBlk ? this.getBlockGeometry(tBlk, isVert) : null;
                if (!tg) continue;
                var tp = this.evalBlockAt(tg, tr.offset || 0.5);
                var deg = (tp.angle * 180 / Math.PI) + (tr.direction === -1 ? 180 : 0);
                var selRing = tr.id === selectedTrainId ? 'stroke="#ffffff" stroke-width="2.2"' : 'stroke="#0f172a" stroke-width="1.5"';

                out += '<g class="tm-train-btn" data-train-id="' + tr.id + '" transform="translate(' + tp.x + ',' + tp.y + ')" style="cursor:grab;">';
                out += '  <g transform="rotate(' + deg.toFixed(1) + ')">';
                out += '    <rect x="-18" y="-8" width="36" height="16" rx="4" fill="' + tr.color + '" ' + selRing + '/>';
                out += '    <polygon points="12,-5 18,0 12,5" fill="#ffffff"/>';
                out += '  </g>';
                out += '  <text x="0" y="-13" fill="#ffffff" font-size="9" font-weight="800" text-anchor="middle">' + tr.id + (tr.heldBySignal ? ' [HOLD]' : '') + '</text>';
                out += '</g>';
            }
            out += '</g>';
            return out;
        }
    };

    window.TrackMapRenderer = TrackMapRenderer;
})(window);