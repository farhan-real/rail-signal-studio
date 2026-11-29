(function(window) {
    'use strict';

    var GAP = 6;
    var THRESHOLD = 13;

    var WMSnap = {
        GAP: GAP,

        SNAP_LAYOUTS: [
            { id: 'tl', label: 'Top L', x: 0, y: 0, w: 50, h: 50 },
            { id: 'top', label: 'Top 50', x: 0, y: 0, w: 100, h: 50 },
            { id: 'tr', label: 'Top R', x: 50, y: 0, w: 50, h: 50 },
            { id: 'left', label: 'Left 50', x: 0, y: 0, w: 50, h: 100 },
            { id: 'full', label: 'Full', x: 0, y: 0, w: 100, h: 100 },
            { id: 'right', label: 'Right 50', x: 50, y: 0, w: 50, h: 100 },
            { id: 'bl', label: 'Bot L', x: 0, y: 50, w: 50, h: 50 },
            { id: 'bot', label: 'Bot 50', x: 0, y: 50, w: 100, h: 50 },
            { id: 'br', label: 'Bot R', x: 50, y: 50, w: 50, h: 50 }
        ],

        snapDragRect: function(rect, otherRects, deskW, deskH) {
            var xCands = [GAP, deskW - GAP - rect.w, Math.round(deskW / 2) + Math.round(GAP / 2), Math.round(deskW / 2) - rect.w - Math.round(GAP / 2)];
            var yCands = [GAP, deskH - GAP - rect.h, Math.round(deskH / 2) + Math.round(GAP / 2), Math.round(deskH / 2) - rect.h - Math.round(GAP / 2)];

            for (var i = 0; i < otherRects.length; i++) {
                var o = otherRects[i];
                xCands.push(o.x, o.x + o.w + GAP, o.x - GAP - rect.w, o.x + o.w - rect.w);
                yCands.push(o.y, o.y + o.h + GAP, o.y - GAP - rect.h, o.y + o.h - rect.h);
            }

            var bestX = rect.x, minDx = THRESHOLD, guideX = null;
            for (var ix = 0; ix < xCands.length; ix++) {
                var dx = Math.abs(rect.x - xCands[ix]);
                if (dx < minDx) { minDx = dx; bestX = xCands[ix]; guideX = xCands[ix]; }
            }

            var bestY = rect.y, minDy = THRESHOLD, guideY = null;
            for (var iy = 0; iy < yCands.length; iy++) {
                var dy = Math.abs(rect.y - yCands[iy]);
                if (dy < minDy) { minDy = dy; bestY = yCands[iy]; guideY = yCands[iy]; }
            }

            var guides = [];
            if (guideX !== null) guides.push({ axis: 'x', pos: guideX });
            if (guideY !== null) guides.push({ axis: 'y', pos: guideY });

            return {
                rect: {
                    x: Math.max(GAP, Math.min(deskW - rect.w - GAP, bestX)),
                    y: Math.max(GAP, Math.min(deskH - rect.h - GAP, bestY)),
                    w: rect.w,
                    h: rect.h
                },
                guides: guides
            };
        },

        snapResizeRect: function(rect, dir, otherRects, deskW, deskH) {
            var xEdges = [GAP, deskW - GAP, Math.round(deskW / 2) - Math.round(GAP / 2), Math.round(deskW / 2) + Math.round(GAP / 2)];
            var yEdges = [GAP, deskH - GAP, Math.round(deskH / 2) - Math.round(GAP / 2), Math.round(deskH / 2) + Math.round(GAP / 2)];
            for (var i = 0; i < otherRects.length; i++) {
                var o = otherRects[i];
                xEdges.push(o.x, o.x - GAP, o.x + o.w, o.x + o.w + GAP);
                yEdges.push(o.y, o.y - GAP, o.y + o.h, o.y + o.h + GAP);
            }
            var guides = [];
            var r = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };

            if (dir.indexOf('e') !== -1) {
                var right = r.x + r.w, bestR = right, mdR = THRESHOLD;
                for (var e = 0; e < xEdges.length; e++) {
                    if (Math.abs(right - xEdges[e]) < mdR) { mdR = Math.abs(right - xEdges[e]); bestR = xEdges[e]; }
                }
                if (bestR !== right && bestR - r.x >= 180) { r.w = bestR - r.x; guides.push({ axis: 'x', pos: bestR }); }
            }
            if (dir.indexOf('s') !== -1) {
                var bot = r.y + r.h, bestB = bot, mdB = THRESHOLD;
                for (var s = 0; s < yEdges.length; s++) {
                    if (Math.abs(bot - yEdges[s]) < mdB) { mdB = Math.abs(bot - yEdges[s]); bestB = yEdges[s]; }
                }
                if (bestB !== bot && bestB - r.y >= 120) { r.h = bestB - r.y; guides.push({ axis: 'y', pos: bestB }); }
            }
            if (dir.indexOf('w') !== -1) {
                var bestL = r.x, mdL = THRESHOLD, origR = r.x + r.w;
                for (var w = 0; w < xEdges.length; w++) {
                    if (Math.abs(r.x - xEdges[w]) < mdL) { mdL = Math.abs(r.x - xEdges[w]); bestL = xEdges[w]; }
                }
                if (bestL !== r.x && origR - bestL >= 180) { r.x = bestL; r.w = origR - bestL; guides.push({ axis: 'x', pos: bestL }); }
            }
            if (dir.indexOf('n') !== -1) {
                var bestT = r.y, mdT = THRESHOLD, origB = r.y + r.h;
                for (var n = 0; n < yEdges.length; n++) {
                    if (Math.abs(r.y - yEdges[n]) < mdT) { mdT = Math.abs(r.y - yEdges[n]); bestT = yEdges[n]; }
                }
                if (bestT !== r.y && origB - bestT >= 120) { r.y = bestT; r.h = origB - bestT; guides.push({ axis: 'y', pos: bestT }); }
            }
            return { rect: r, guides: guides };
        },

        detectZoneSnap: function(clientX, clientY, deskRect) {
            var lx = clientX - deskRect.left;
            var ly = clientY - deskRect.top;
            var edge = 16, corner = 64;
            if (lx < 0 || ly < 0 || lx > deskRect.width || ly > deskRect.height) return null;

            if (lx <= edge && ly <= corner) return { x: 0, y: 0, w: 50, h: 50 };
            if (lx >= deskRect.width - edge && ly <= corner) return { x: 50, y: 0, w: 50, h: 50 };
            if (lx <= edge && ly >= deskRect.height - corner) return { x: 0, y: 50, w: 50, h: 50 };
            if (lx >= deskRect.width - edge && ly >= deskRect.height - corner) return { x: 50, y: 50, w: 50, h: 50 };
            if (lx <= edge) return { x: 0, y: 0, w: 50, h: 100 };
            if (lx >= deskRect.width - edge) return { x: 50, y: 0, w: 50, h: 100 };
            if (ly <= 10) return { x: 0, y: 0, w: 100, h: 100 };
            return null;
        }
    };

    window.WMSnap = WMSnap;
})(window);