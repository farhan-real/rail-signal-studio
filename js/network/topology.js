(function(window) {
    'use strict';

    var NetworkTopology = {
        getNode: function(nodeId) {
            for (var i = 0; i < NetworkState.nodes.length; i++) {
                if (NetworkState.nodes[i].id === nodeId) return NetworkState.nodes[i];
            }
            return null;
        },

        getBlock: function(blockId) {
            if (!blockId) return null;
            var u = String(blockId).toUpperCase();
            for (var i = 0; i < NetworkState.blocks.length; i++) {
                var b = NetworkState.blocks[i];
                if (b.id.toUpperCase() === u || (b.name && b.name.toUpperCase() === u)) return b;
            }
            return null;
        },

        getSwitch: function(swId) {
            if (!swId) return null;
            var u = String(swId).toUpperCase();
            for (var i = 0; i < NetworkState.switches.length; i++) {
                var sw = NetworkState.switches[i];
                if (sw.id.toUpperCase() === u || (sw.name && sw.name.toUpperCase() === u)) return sw;
            }
            return null;
        },

        getRoute: function(routeId) {
            if (!routeId) return null;
            var u = String(routeId).toUpperCase();
            for (var i = 0; i < NetworkState.routes.length; i++) {
                var r = NetworkState.routes[i];
                if (r.id.toUpperCase() === u || (r.name && r.name.toUpperCase() === u)) return r;
            }
            return null;
        },

        isNodeEnd: function(nodeId) {
            var count = 0;
            for (var i = 0; i < NetworkState.blocks.length; i++) {
                var b = NetworkState.blocks[i];
                if (b.fromNode === nodeId || b.toNode === nodeId) count++;
            }
            return count <= 1;
        },

        getSwitchAtNode: function(nodeId) {
            for (var i = 0; i < NetworkState.switches.length; i++) {
                if (NetworkState.switches[i].nodeId === nodeId) return NetworkState.switches[i];
            }
            return null;
        },

        getNextBlockFromNode: function(nodeId, fromBlockId) {
            var sw = this.getSwitchAtNode(nodeId);
            if (sw) {
                var pos = (sw.position || 'NORMAL').toUpperCase();
                if (fromBlockId === sw.entryBlock) {
                    return this.getBlock(pos === 'REVERSE' ? sw.reverseBlock : sw.normalBlock);
                }
                if (fromBlockId === sw.normalBlock && pos === 'NORMAL') {
                    return this.getBlock(sw.entryBlock);
                }
                if (fromBlockId === sw.reverseBlock && pos === 'REVERSE') {
                    return this.getBlock(sw.entryBlock);
                }
                return null;
            }
            for (var i = 0; i < NetworkState.blocks.length; i++) {
                var b = NetworkState.blocks[i];
                if (b.id !== fromBlockId && (b.fromNode === nodeId || b.toNode === nodeId)) {
                    return b;
                }
            }
            return null;
        },

        getSignalsOnBlock: function(blockId, dir) {
            var list = [];
            for (var i = 0; i < NetworkState.signals.length; i++) {
                var s = NetworkState.signals[i];
                if (s.blockId === blockId && (dir === undefined || s.direction === dir)) list.push(s);
            }
            list.sort(function(a, b) {
                return (dir === -1) ? (b.pos - a.pos) : (a.pos - b.pos);
            });
            return list;
        },

        stepBlockPath: function(startBlockId, moveDir, maxHops) {
            var chain = [];
            var cur = this.getBlock(startBlockId);
            var curDir = moveDir >= 0 ? 1 : -1;
            var visited = {};

            for (var h = 0; h <= maxHops && cur; h++) {
                chain.push({ block: cur, dir: curDir });
                visited[cur.id] = true;
                var exitNode = curDir === 1 ? cur.toNode : cur.fromNode;
                var nextBlk = this.getNextBlockFromNode(exitNode, cur.id);
                if (!nextBlk || visited[nextBlk.id]) break;
                curDir = (nextBlk.fromNode === exitNode) ? 1 : -1;
                cur = nextBlk;
            }
            return chain;
        },

        getNeighborSignal: function(sigId, offset) {
            var sig = NetworkState.getSignal(sigId);
            if (!sig || !sig.blockId || !offset) return null;
            var stepCount = Math.abs(offset);
            var searchDir = offset > 0 ? sig.direction : -sig.direction;
            var matchDir = sig.direction;

            var found = [];
            var sameBlk = this.getSignalsOnBlock(sig.blockId, matchDir);
            for (var i = 0; i < sameBlk.length; i++) {
                var s = sameBlk[i];
                if (s.id === sig.id) continue;
                var isAhead = searchDir === 1 ? (s.pos > sig.pos) : (s.pos < sig.pos);
                if (isAhead) found.push(s);
            }
            if (searchDir !== matchDir) found.reverse();

            var chain = this.stepBlockPath(sig.blockId, searchDir, 8);
            for (var b = 1; b < chain.length && found.length < stepCount; b++) {
                var blkInfo = chain[b];
                var sigDirOnBlk = (offset > 0) ? blkInfo.dir : -blkInfo.dir;
                var sigs = this.getSignalsOnBlock(blkInfo.block.id, sigDirOnBlk);
                if (offset < 0) sigs.reverse();
                for (var j = 0; j < sigs.length; j++) found.push(sigs[j]);
            }

            return found[stepCount - 1] || null;
        },

        getNeighborBlock: function(sigId, offset) {
            var sig = NetworkState.getSignal(sigId);
            if (!sig || !sig.blockId) return null;
            if (offset === 0) return this.getBlock(sig.blockId);
            var searchDir = offset > 0 ? sig.direction : -sig.direction;
            var chain = this.stepBlockPath(sig.blockId, searchDir, Math.abs(offset));
            var entry = chain[Math.abs(offset)];
            return entry ? entry.block : null;
        },

        getAheadSwitch: function(sigId) {
            var sig = NetworkState.getSignal(sigId);
            if (!sig || !sig.blockId) return null;
            var blk = this.getBlock(sig.blockId);
            if (!blk) return null;
            var exitNode = sig.direction === 1 ? blk.toNode : blk.fromNode;
            return this.getSwitchAtNode(exitNode);
        },

        getSignalStatusReason: function(sig) {
            if (!sig) return '';
            if (NetworkState.globalControlValues && NetworkState.globalControlValues.EmergencyStop === 1) return 'Emergency Stop';
            if (!this.isSignalPathConnected(sig.id)) {
                var sw = this.getAheadSwitch(sig.id);
                return sw ? ('Switch ' + sw.id + ' against ' + sig.blockId) : 'Switch misaligned';
            }
            if (sig.controlValues && sig.controlValues.ModeLever === 1) return 'Manual Lever';
            var nextBlk = this.getNeighborBlock(sig.id, 1);
            if (nextBlk && nextBlk.occupied) {
                var tids = (nextBlk.trainIds && nextBlk.trainIds.length) ? (' (' + nextBlk.trainIds.join(', ') + ')') : '';
                return nextBlk.id + ' occupied' + tids;
            }
            var nextSig = this.getNeighborSignal(sig.id, 1);
            if (nextSig && String(nextSig.currentAspect).toUpperCase() === 'DANGER') {
                return 'Next ' + nextSig.id + ' at DANGER';
            }
            return 'Route clear';
        },

        isSignalPathConnected: function(sigId) {
            var sig = NetworkState.getSignal(sigId);
            if (!sig || !sig.blockId) return false;
            var blk = this.getBlock(sig.blockId);
            if (!blk) return false;
            var same = this.getSignalsOnBlock(blk.id, sig.direction);
            for (var i = 0; i < same.length; i++) {
                if (sig.direction === 1 && same[i].pos > sig.pos) return true;
                if (sig.direction === -1 && same[i].pos < sig.pos) return true;
            }
            var exitNode = sig.direction === 1 ? blk.toNode : blk.fromNode;
            var sw = this.getSwitchAtNode(exitNode);
            if (!sw) return true;
            return this.getNextBlockFromNode(exitNode, blk.id) !== null;
        },

        setSwitch: function(swId, pos) {
            var sw = this.getSwitch(swId);
            if (!sw) return false;
            var nextPos = String(pos || '').toUpperCase() === 'REVERSE' ? 'REVERSE' : 'NORMAL';
            if (sw.position === nextPos) return true;
            if (sw.locked) {
                NetworkState.log('Switch ' + sw.id + ' is locked by active route', 'warn');
                return false;
            }
            sw.position = nextPos;
            if (window.NetworkState && NetworkState.globalControls) {
                for (var i = 0; i < NetworkState.globalControls.length; i++) {
                    var gc = NetworkState.globalControls[i];
                    if (gc.id.toUpperCase() === sw.id.toUpperCase()) {
                        NetworkState.globalControlValues[gc.id] = (nextPos === 'REVERSE' ? 1 : 0);
                        SignalEvents.emit('network:globalControlChanged', { id: gc.id, value: NetworkState.globalControlValues[gc.id] });
                    }
                }
            }
            NetworkState.log('Switch ' + sw.id + ' set to ' + nextPos);
            SignalEvents.emit('network:map:updated');
            return true;
        },

        toggleSwitch: function(swId) {
            var sw = this.getSwitch(swId);
            if (!sw) return false;
            return this.setSwitch(sw.id, sw.position === 'REVERSE' ? 'NORMAL' : 'REVERSE');
        },

        setRouteActive: function(routeId, active) {
            var rt = this.getRoute(routeId);
            if (!rt) return false;
            if (active) {
                for (var i = 0; i < NetworkState.routes.length; i++) {
                    var other = NetworkState.routes[i];
                    if (other.id !== rt.id && other.active && this.routesConflict(rt, other)) {
                        NetworkState.log('Route ' + rt.id + ' conflicts with active route ' + other.id, 'warn');
                        return false;
                    }
                }
                if (rt.switches) {
                    for (var swId in rt.switches) {
                        var sw = this.getSwitch(swId);
                        if (sw) sw.position = rt.switches[swId];
                    }
                }
                rt.active = true;
                this.recomputeLocks();
                NetworkState.log('Route ' + rt.id + ' set ACTIVE');
            } else {
                rt.active = false;
                this.recomputeLocks();
                NetworkState.log('Route ' + rt.id + ' cleared');
            }
            SignalEvents.emit('network:map:updated');
            return true;
        },

        routesConflict: function(r1, r2) {
            var b1 = r1.blocks || [], b2 = r2.blocks || [];
            for (var i = 0; i < b1.length; i++) {
                if (b2.indexOf(b1[i]) !== -1) return true;
            }
            return false;
        },

        recomputeLocks: function() {
            for (var i = 0; i < NetworkState.switches.length; i++) NetworkState.switches[i].locked = false;
            for (var j = 0; j < NetworkState.blocks.length; j++) NetworkState.blocks[j].lockedByRoute = null;
            for (var r = 0; r < NetworkState.routes.length; r++) {
                var rt = NetworkState.routes[r];
                if (!rt.active) continue;
                if (rt.switches) {
                    for (var swId in rt.switches) {
                        var sw = this.getSwitch(swId);
                        if (sw) sw.locked = true;
                    }
                }
                if (rt.blocks) {
                    for (var b = 0; b < rt.blocks.length; b++) {
                        var blk = this.getBlock(rt.blocks[b]);
                        if (blk) blk.lockedByRoute = rt.id;
                    }
                }
            }
        },

        addSignalOnBlock: function(blockId, opts) {
            opts = opts || {};
            var num = NetworkState.signals.length + 1;
            var id = opts.id || ('SIG_' + num);
            while (NetworkState.getSignal(id)) { num++; id = 'SIG_' + num; }
            var sig = NetworkState.createSignalFromTemplate({
                id: id,
                name: opts.name || id,
                templateId: opts.templateId || 'indian',
                useTemplateCode: opts.useTemplateCode !== undefined ? opts.useTemplateCode : true,
                blockId: blockId,
                direction: opts.direction !== undefined ? opts.direction : 1,
                pos: opts.pos !== undefined ? opts.pos : 0.85
            });
            NetworkState.signals.push(sig);
            NetworkState.log('Added signal ' + sig.id + ' on ' + blockId);
            SignalEvents.emit('network:updated');
            return sig;
        },

        addBranchFromNode: function(nodeId) {
            var anchor = this.getNode(nodeId);
            if (!anchor) return null;
            var connected = [];
            for (var i = 0; i < NetworkState.blocks.length; i++) {
                var b = NetworkState.blocks[i];
                if (b.fromNode === nodeId || b.toNode === nodeId) connected.push(b);
            }
            if (connected.length === 0) return null;

            var nIdx = NetworkState.nodes.length + 1;
            var newNodeId = 'N' + nIdx;
            var newNode = { id: newNodeId, x: anchor.x + 180, y: anchor.y + 90, label: 'Branch ' + nIdx };
            NetworkState.nodes.push(newNode);

            var bIdx = NetworkState.blocks.length + 1;
            var newBlkId = 'B' + bIdx;
            NetworkState.blocks.push({
                id: newBlkId, name: 'Branch ' + bIdx, fromNode: nodeId, toNode: newNodeId,
                occupied: false, trainIds: [], trackType: 'branch'
            });

            if (connected.length >= 2 && !this.getSwitchAtNode(nodeId)) {
                var swId = 'SW' + (NetworkState.switches.length + 1);
                NetworkState.switches.push({
                    id: swId, name: swId, nodeId: nodeId,
                    entryBlock: connected[0].id, normalBlock: connected[1].id, reverseBlock: newBlkId,
                    position: 'NORMAL', locked: false
                });
            }
            NetworkState.log('Added branch ' + newBlkId + ' from node ' + nodeId);
            SignalEvents.emit('network:map:updated');
            return newBlkId;
        },

        removeSignal: function(sigId) {
            if (NetworkState.signals.length <= 1) {
                NetworkState.log('Network must retain at least 1 signal', 'warn');
                return false;
            }
            NetworkState.signals = NetworkState.signals.filter(function(s) { return s.id !== sigId; });
            if (NetworkState.activeSignalId === sigId) {
                NetworkState.setActiveSignal(NetworkState.signals[0].id);
            }
            NetworkState.log('Removed signal ' + sigId);
            SignalEvents.emit('network:updated');
            return true;
        }
    };

    window.NetworkTopology = NetworkTopology;
})(window);