(function(window) {
    'use strict';

    var LAMP_HEX = {
        red: '#ef4444',
        yellow: '#f59e0b',
        green: '#22c55e',
        white: '#f8fafc',
        blue: '#3b82f6',
        violet: '#a855f7'
    };

    var TrackMapRenderer = {
        getPt: function(node, isVert) {
            return isVert ? { x: node.y, y: node.x } : { x: node.x, y: node.y };
        },

        getBlockPolyline: function(blk, isVert) {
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
            var off = blk.laneOffset || ((blk.trackType === 'branch' && parallelCount > 0) ? 72 : 0);
            var dx = p2.x - p1.x, dy = p2.y - p1.y;

            if (off !== 0 && Math.abs(isVert ? dx : dy) < 6) {
                var span = isVert ? Math.abs(dy) : Math.abs(dx);
                var turn = Math.min(Math.abs(off) * 0.85, span * 0.25);
                var s1 = isVert
                    ? { x: p1.x + off, y: p1.y + (dy >= 0 ? turn : -turn) }
                    : { x: p1.x + (dx >= 0 ? turn : -turn), y: p1.y + off };
                var s2 = isVert
                    ? { x: p2.x + off, y: p2.y - (dy >= 0 ? turn : -turn) }
                    : { x: p2.x - (dx >= 0 ? turn : -turn), y: p2.y + off };
                return [p1, s1, s2, p2];
            }

            if (Math.abs(dx) > 6 && Math.abs(dy) > 6 && blk.trackType === 'branch') {
                if (isVert) {
                    var tV = Math.min(Math.abs(dx), Math.abs(dy) * 0.45);
                    return [p1, { x: p2.x, y: p1.y + (dy >= 0 ? tV : -tV) }, p2];
                } else {
                    var tH = Math.min(Math.abs(dy), Math.abs(dx) * 0.45);
                    return [p1, { x: p1.x + (dx >= 0 ? tH : -tH), y: p2.y }, p2];
                }
            }

            return [p1, p2];
        },

        clonePts: function(pts) {
            return pts.map(function(p) { return { x: p.x, y: p.y }; });
        },

        trimStart: function(pts, gapPx) {
            if (pts.length < 2) return pts;
            var a = pts[0], b = pts[1];
            var len = Math.hypot(b.x - a.x, b.y - a.y);
            if (len < 4) return pts;
            var d = Math.min(gapPx, len * 0.35);
            pts[0] = { x: a.x + ((b.x - a.x) / len) * d, y: a.y + ((b.y - a.y) / len) * d };
            return pts;
        },

        trimEnd: function(pts, gapPx) {
            if (pts.length < 2) return pts;
            var last = pts.length - 1;
            var a = pts[last], b = pts[last - 1];
            var len = Math.hypot(b.x - a.x, b.y - a.y);
            if (len < 4) return pts;
            var d = Math.min(gapPx, len * 0.35);
            pts[last] = { x: a.x + ((b.x - a.x) / len) * d, y: a.y + ((b.y - a.y) / len) * d };
            return pts;
        },

        isBlockDisconnectedAtNode: function(blkId, nodeId) {
            var sw = NetworkTopology.getSwitchAtNode(nodeId);
            if (!sw) return false;
            var activeLeg = (sw.position === 'REVERSE') ? sw.reverseBlock : sw.normalBlock;
            if (blkId === sw.entryBlock || blkId === activeLeg) return false;
            return (blkId === sw.normalBlock || blkId === sw.reverseBlock);
        },

        getUnlinedBlocksMap: function() {
            var unlined = {};
            for (var i = 0; i < NetworkState.switches.length; i++) {
                var sw = NetworkState.switches[i];
                var closedLeg = (sw.position === 'REVERSE') ? sw.normalBlock : sw.reverseBlock;
                if (closedLeg) unlined[closedLeg] = true;
            }
            return unlined;
        },

        getSwitchBladeSegment: function(sw, isVert) {
            var activeId = (sw.position === 'REVERSE') ? sw.reverseBlock : sw.normalBlock;
            var blk = NetworkTopology.getBlock(activeId);
            if (!blk) return null;
            var pts = this.getBlockPolyline(blk, isVert);
            if (!pts || pts.length < 2) return null;
            var p0, p1;
            if (blk.fromNode === sw.nodeId) {
                p0 = pts[0]; p1 = pts[1];
            } else if (blk.toNode === sw.nodeId) {
                p0 = pts[pts.length - 1]; p1 = pts[pts.length - 2];
            } else {
                return null;
            }
            var len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
            if (len < 2) return null;
            var bladeLen = Math.min(22, len * 0.45);
            return {
                x1: p0.x, y1: p0.y,
                x2: p0.x + ((p1.x - p0.x) / len) * bladeLen,
                y2: p0.y + ((p1.y - p0.y) / len) * bladeLen
            };
        },

        evalBlockAt: function(pts, t) {
            if (!pts || pts.length < 2) return { x: 0, y: 0, angle: 0 };
            var segs = [], total = 0;
            for (var i = 0; i < pts.length - 1; i++) {
                var len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
                segs.push(len);
                total += len;
            }
            if (total < 0.001) return { x: pts[0].x, y: pts[0].y, angle: 0 };
            var target = Math.max(0, Math.min(1, t)) * total;
            var acc = 0;
            for (var s = 0; s < segs.length; s++) {
                if (target <= acc + segs[s] || s === segs.length - 1) {
                    var localT = segs[s] > 0 ? (target - acc) / segs[s] : 0;
                    var a = pts[s], b = pts[s + 1];
                    return {
                        x: a.x + (b.x - a.x) * localT,
                        y: a.y + (b.y - a.y) * localT,
                        angle: Math.atan2(b.y - a.y, b.x - a.x)
                    };
                }
                acc += segs[s];
            }
            return { x: pts[0].x, y: pts[0].y, angle: 0 };
        },

        getLitLampColors: function(sig) {
            var colors = [];
            if (!sig || !sig.lamps) return ['#ef4444'];
            for (var i = 0; i < sig.lamps.length; i++) {
                var lp = sig.lamps[i];
                if (sig.lampStates && sig.lampStates[lp.id]) {
                    colors.push(LAMP_HEX[(lp.color || 'red').toLowerCase()] || '#f8fafc');
                }
            }
            if (colors.length === 0) colors.push('#334155');
            return colors;
        },

        render: function(selectedTrainId) {
            var isVert = NetworkState.mapOrientation === 'vertical';
            var unlined = this.getUnlinedBlocksMap();
            var out = '<g class="tm-layer-blocks">';

            for (var i = 0; i < NetworkState.blocks.length; i++) {
                var blk = NetworkState.blocks[i];
                var basePts = this.getBlockPolyline(blk, isVert);
                if (!basePts) continue;
                var drawPts = this.clonePts(basePts);
                if (this.isBlockDisconnectedAtNode(blk.id, blk.fromNode)) this.trimStart(drawPts, 17);
                if (this.isBlockDisconnectedAtNode(blk.id, blk.toNode)) this.trimEnd(drawPts, 17);

                var dHit = 'M ' + basePts[0].x + ' ' + basePts[0].y;
                for (var h = 1; h < basePts.length; h++) dHit += ' L ' + basePts[h].x + ' ' + basePts[h].y;

                var dDraw = 'M ' + drawPts[0].x + ' ' + drawPts[0].y;
                for (var p = 1; p < drawPts.length; p++) dDraw += ' L ' + drawPts[p].x + ' ' + drawPts[p].y;

                var isUnlined = !!unlined[blk.id];
                var stroke = blk.occupied ? '#f38ba8' : (blk.lockedByRoute ? '#a6e3a1' : (isUnlined ? '#313244' : '#89b4fa'));
                var width = isUnlined ? 3.5 : 5;

                out += '<path class="tm-block-hit" data-block-id="' + blk.id + '" d="' + dHit + '" stroke="transparent" stroke-width="24" fill="none" style="cursor:pointer;"/>';
                out += '<path d="' + dDraw + '" stroke="#111118" stroke-width="10" stroke-linejoin="miter" stroke-linecap="butt" fill="none" pointer-events="none"/>';
                out += '<path d="' + dDraw + '" stroke="' + stroke + '" stroke-width="' + width + '" stroke-linejoin="miter" stroke-linecap="butt" fill="none" pointer-events="none"/>';

                var mid = this.evalBlockAt(basePts, 0.45);
                var lblY = mid.y + (isVert ? 0 : 18);
                var lblX = mid.x + (isVert ? -28 : 0);
                var lblCol = blk.occupied ? '#fca5a5' : (isUnlined ? '#475569' : '#93c5fd');
                out += '<text x="' + lblX + '" y="' + lblY + '" fill="' + lblCol + '" font-size="9" font-weight="700" text-anchor="middle" pointer-events="none">' + blk.id + '</text>';
            }
            out += '</g><g class="tm-layer-nodes">';

            for (var n = 0; n < NetworkState.nodes.length; n++) {
                var nd = NetworkState.nodes[n];
                var pt = this.getPt(nd, isVert);
                var hasSw = !!NetworkTopology.getSwitchAtNode(nd.id);
                if (!hasSw) {
                    out += '<circle class="tm-node-pt" data-node-id="' + nd.id + '" cx="' + pt.x + '" cy="' + pt.y + '" r="4.5" fill="#1e293b" stroke="#64748b" stroke-width="1.5" style="cursor:pointer;"/>';
                }
            }
            out += '</g><g class="tm-layer-switches">';

            for (var w = 0; w < NetworkState.switches.length; w++) {
                var sw = NetworkState.switches[w];
                var sNd = NetworkTopology.getNode(sw.nodeId);
                if (!sNd) continue;
                var sp = this.getPt(sNd, isVert);
                var blade = this.getSwitchBladeSegment(sw, isVert);
                var isRev = sw.position === 'REVERSE';
                var bladeCol = isRev ? '#f59e0b' : '#7dd3fc';
                var tagX = isVert ? (sp.x + 22) : sp.x;
                var tagY = isVert ? (sp.y + 3) : (sp.y - 14);

                out += '<g class="tm-switch-btn" data-switch-id="' + sw.id + '" style="cursor:pointer;" pointer-events="all">';
                out += '  <circle cx="' + sp.x + '" cy="' + sp.y + '" r="22" fill="rgba(0,0,0,0.001)"/>';
                if (blade) {
                    out += '  <line x1="' + blade.x1 + '" y1="' + blade.y1 + '" x2="' + blade.x2 + '" y2="' + blade.y2 + '" stroke="' + bladeCol + '" stroke-width="6" stroke-linecap="butt"/>';
                }
                out += '  <circle cx="' + sp.x + '" cy="' + sp.y + '" r="3.2" fill="#ffffff"/>';
                out += '  <text x="' + tagX + '" y="' + tagY + '" fill="' + bladeCol + '" font-size="8.5" font-weight="700" text-anchor="middle">' + sw.id + (sw.locked ? '*' : '') + '</text>';
                out += '</g>';
            }
            out += '</g><g class="tm-layer-signals">';

            for (var s = 0; s < NetworkState.signals.length; s++) {
                var sig = NetworkState.signals[s];
                var sBlk = NetworkTopology.getBlock(sig.blockId);
                var ptsS = sBlk ? this.getBlockPolyline(sBlk, isVert) : null;
                if (!ptsS) continue;
                var pos = this.evalBlockAt(ptsS, sig.pos || 0.85);
                var nx = -Math.sin(pos.angle) * (sig.direction === 1 ? -22 : 22);
                var ny = Math.cos(pos.angle) * (sig.direction === 1 ? -22 : 22);
                var sx = pos.x + nx, sy = pos.y + ny;
                var isAct = sig.id === NetworkState.activeSignalId;
                var litCols = this.getLitLampColors(sig).slice(0, 4);
                var pillW = Math.max(18, litCols.length * 10 + 6);
                var pillH = 16;

                out += '<g class="tm-signal-btn" data-signal-id="' + sig.id + '" style="cursor:pointer;">';
                out += '  <line x1="' + pos.x + '" y1="' + pos.y + '" x2="' + sx + '" y2="' + sy + '" stroke="#475569" stroke-width="2"/>';
                out += '  <rect x="' + (sx - pillW / 2) + '" y="' + (sy - pillH / 2) + '" width="' + pillW + '" height="' + pillH + '" rx="4" fill="#0d0e14" stroke="' + (isAct ? '#4b8fe2' : '#5c6678') + '" stroke-width="' + (isAct ? '2' : '1.4') + '"/>';
                for (var lc = 0; lc < litCols.length; lc++) {
                    var lx = sx - ((litCols.length - 1) * 5) + lc * 10;
                    out += '  <circle cx="' + lx + '" cy="' + sy + '" r="3.6" fill="' + litCols[lc] + '"/>';
                }
                if (sig.matrix && sig.matrix.lit && sig.matrix.text) {
                    out += '  <rect x="' + (sx + pillW / 2 + 2) + '" y="' + (sy - 7) + '" width="14" height="14" rx="2" fill="#0f172a" stroke="#e2e8f0" stroke-width="1"/>';
                    out += '  <text x="' + (sx + pillW / 2 + 9) + '" y="' + (sy + 3) + '" fill="#ffffff" font-size="8" font-weight="800" text-anchor="middle">' + sig.matrix.text.substring(0, 2) + '</text>';
                }
                out += '  <text x="' + sx + '" y="' + (sy - 12) + '" fill="' + (isAct ? '#93c5fd' : '#cbd5e1') + '" font-size="9" font-weight="700" text-anchor="middle">' + sig.id + '</text>';
                out += '</g>';
            }
            out += '</g><g class="tm-layer-trains">';

            for (var t = 0; t < NetworkState.trains.length; t++) {
                var tr = NetworkState.trains[t];
                var tBlk = NetworkTopology.getBlock(tr.blockId);
                var ptsT = tBlk ? this.getBlockPolyline(tBlk, isVert) : null;
                if (!ptsT) continue;
                var tp = this.evalBlockAt(ptsT, tr.offset || 0.5);
                var deg = (tp.angle * 180 / Math.PI) + (tr.direction === -1 ? 180 : 0);
                var selRing = tr.id === selectedTrainId ? 'stroke="#ffffff" stroke-width="2.2"' : 'stroke="#0f172a" stroke-width="1.5"';
                var trLabel = tr.id + (tr.heldBySignal ? ' [HOLD]' : (' ' + (tr.maxSpeed !== undefined ? tr.maxSpeed + 'k' : '')));

                var ux = Math.cos(tp.angle), uy = Math.sin(tp.angle);
                if (ux < 0) { ux = -ux; uy = -uy; }
                var lblX = 0, lblY = -14, lblAnchor = 'middle';
                if (Math.abs(uy) < 0.15) {
                    var halfBoxY = Math.abs(19 * uy) + Math.abs(9 * ux);
                    lblX = 0;
                    lblY = -(halfBoxY + 5);
                    lblAnchor = 'middle';
                } else if (Math.abs(ux) < 0.2) {
                    lblX = 15;
                    lblY = 3;
                    lblAnchor = 'start';
                } else {
                    var dist = 16;
                    lblX = uy * dist;
                    lblY = -ux * dist;
                    lblAnchor = (uy >= 0) ? 'start' : 'end';
                }

                out += '<g class="tm-train-btn" data-train-id="' + tr.id + '" transform="translate(' + tp.x + ',' + tp.y + ')" style="cursor:grab;">';
                out += '  <g transform="rotate(' + deg.toFixed(1) + ')">';
                out += '    <rect x="-18" y="-8" width="36" height="16" rx="3" fill="' + tr.color + '" ' + selRing + '/>';
                out += '    <polygon points="12,-5 18,0 12,5" fill="#ffffff"/>';
                out += '  </g>';
                out += '  <text x="' + lblX.toFixed(1) + '" y="' + lblY.toFixed(1) + '" fill="#ffffff" font-size="8.5" font-weight="800" text-anchor="' + lblAnchor + '" paint-order="stroke" stroke="#020617" stroke-width="3" stroke-linejoin="round">' + trLabel + '</text>';
                out += '</g>';
            }
            out += '</g>';
            return out;
        }
    };

    window.TrackMapRenderer = TrackMapRenderer;
})(window);