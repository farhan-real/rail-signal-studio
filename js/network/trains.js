(function(window) {
    'use strict';

    var COLORS = ['#38bdf8', '#f59e0b', '#a855f7', '#ec4899', '#10b981'];

    var TrainSimulator = {
        getTrain: function(id) {
            for (var i = 0; i < NetworkState.trains.length; i++) {
                if (NetworkState.trains[i].id === id) return NetworkState.trains[i];
            }
            return null;
        },

        placeTrain: function(blockId, opts) {
            opts = opts || {};
            var blk = NetworkTopology.getBlock(blockId);
            if (!blk) return null;
            var idx = NetworkState.trains.length + 1;
            var id = opts.id || ('TRN_' + (100 + idx));
            while (this.getTrain(id)) { idx++; id = 'TRN_' + (100 + idx); }
            var defDir = 1;
            var blkSigs = NetworkTopology.getSignalsOnBlock(blk.id);
            if (blkSigs.length > 0) {
                defDir = blkSigs[0].direction;
            } else {
                var nPrev = NetworkTopology.getNextBlockFromNode(blk.fromNode, blk.id);
                var nNext = NetworkTopology.getNextBlockFromNode(blk.toNode, blk.id);
                var adjSigs = [];
                if (nPrev) adjSigs = adjSigs.concat(NetworkTopology.getSignalsOnBlock(nPrev.id));
                if (nNext) adjSigs = adjSigs.concat(NetworkTopology.getSignalsOnBlock(nNext.id));
                if (adjSigs.length > 0) defDir = adjSigs[0].direction;
            }
            var finalDir = opts.direction !== undefined ? opts.direction : defDir;
            var finalOff = opts.offset !== undefined ? opts.offset : (finalDir === -1 ? 0.75 : 0.25);

            var trn = {
                id: id,
                name: opts.name || id,
                blockId: blk.id,
                offset: finalOff,
                direction: finalDir,
                maxSpeed: opts.maxSpeed !== undefined ? opts.maxSpeed : 80,
                status: opts.status || 'READY',
                lastSignal: opts.lastSignal || null,
                color: opts.color || COLORS[(idx - 1) % COLORS.length],
                heldBySignal: null
            };
            NetworkState.trains.push(trn);
            this.recomputeOccupancy();
            NetworkState.log('Placed train ' + trn.id + ' on ' + blk.id);
            SignalEvents.emit('network:map:updated');
            return trn;
        },

        removeTrain: function(trainId, reason) {
            var before = NetworkState.trains.length;
            NetworkState.trains = NetworkState.trains.filter(function(t) { return t.id !== trainId; });
            if (NetworkState.trains.length !== before) {
                this.recomputeOccupancy();
                NetworkState.log(reason || ('Removed train ' + trainId));
                SignalEvents.emit('network:map:updated');
            }
        },

        moveTrainToBlock: function(trainId, blockId, offset) {
            var trn = this.getTrain(trainId);
            var blk = NetworkTopology.getBlock(blockId);
            if (!trn || !blk) return;
            trn.blockId = blk.id;
            trn.offset = offset !== undefined ? Math.max(0.08, Math.min(0.92, offset)) : 0.5;
            trn.heldBySignal = null;
            this.recomputeOccupancy();
            NetworkState.log('Moved ' + trn.id + ' to ' + blk.id);
            SignalEvents.emit('network:map:updated');
        },

        renameTrain: function(trainId, newName) {
            var trn = this.getTrain(trainId);
            if (!trn) return null;
            var clean = String(newName || '').trim().replace(/[^a-zA-Z0-9_\-\s]/g, '');
            if (!clean) return trn.id;
            var newId = clean.replace(/\s+/g, '_');
            if (newId.toUpperCase() !== trn.id.toUpperCase()) {
                var base = newId, n = 2;
                while (this.getTrain(newId)) { newId = base + '_' + n; n++; }
            }
            var oldId = trn.id;
            trn.id = newId;
            trn.name = clean;
            this.recomputeOccupancy();
            NetworkState.log('Renamed train ' + oldId + ' to ' + newId);
            SignalEvents.emit('network:map:updated');
            SignalEvents.emit('state:persist');
            return newId;
        },

        reverseTrain: function(trainId) {
            var trn = this.getTrain(trainId);
            if (!trn) return;
            trn.direction = trn.direction === 1 ? -1 : 1;
            trn.heldBySignal = null;
            trn.status = 'REVERSE';
            if (!trn.maxSpeed) trn.maxSpeed = 40;
            SignalEvents.emit('network:map:updated');
        },

        getSignalDirective: function(sig) {
            if (!sig) return { action: 'MOVE', maxSpeed: 80 };
            var cmd = sig.trainCommand || {};
            var asp = String(sig.currentAspect || '').toUpperCase();
            if (cmd.action === 'STOP' || asp === 'DANGER' || asp === 'STOP' || asp === 'HP0') {
                return { action: 'STOP', maxSpeed: 0 };
            }
            if (cmd.action === 'MOVE') {
                return { action: 'MOVE', maxSpeed: cmd.maxSpeed !== undefined ? cmd.maxSpeed : 80 };
            }
            var hasRedOnly = sig.lampStates && (sig.lampStates.RED || sig.lampStates.RED1) &&
                !sig.lampStates.GREEN && !sig.lampStates.YELLOW && !sig.lampStates.YELLOW1 && !sig.lampStates.SHUNT_W1;
            if (hasRedOnly) return { action: 'STOP', maxSpeed: 0 };
            return { action: 'MOVE', maxSpeed: cmd.maxSpeed !== undefined ? cmd.maxSpeed : 80 };
        },

        getSwitchStopMargin: function(blk) {
            var nFrom = blk ? NetworkTopology.getNode(blk.fromNode) : null;
            var nTo = blk ? NetworkTopology.getNode(blk.toNode) : null;
            var blkLen = (nFrom && nTo) ? Math.hypot(nTo.x - nFrom.x, nTo.y - nFrom.y) : 240;
            return Math.min(0.35, Math.max(0.12, 44 / Math.max(90, blkLen)));
        },

        getStopOffsetForSignal: function(sig) {
            return sig.direction === 1
                ? Math.max(0.08, (sig.pos || 0.85) - 0.11)
                : Math.min(0.92, (sig.pos || 0.15) + 0.11);
        },

        findNextStopOnBlock: function(blk, dir, fromOffset) {
            var sigs = NetworkTopology.getSignalsOnBlock(blk.id, dir);
            for (var i = 0; i < sigs.length; i++) {
                var s = sigs[i];
                var stopOff = this.getStopOffsetForSignal(s);
                if (dir === 1 && fromOffset <= stopOff + 0.03) return { type: 'signal', signal: s, offset: stopOff };
                if (dir === -1 && fromOffset >= stopOff - 0.03) return { type: 'signal', signal: s, offset: stopOff };
            }
            var exitNode = dir === 1 ? blk.toNode : blk.fromNode;
            var sw = NetworkTopology.getSwitchAtNode(exitNode);
            if (sw) {
                var margin = this.getSwitchStopMargin(blk);
                var swOff = dir === 1 ? (1 - margin) : margin;
                if ((dir === 1 && fromOffset < swOff - 0.02) || (dir === -1 && fromOffset > swOff + 0.02)) {
                    return { type: 'switch', sw: sw, offset: swOff };
                }
            }
            return null;
        },

        findPrevSignalStop: function(blk, faceDir, fromOffset) {
            var sigs = NetworkTopology.getSignalsOnBlock(blk.id, faceDir);
            for (var i = sigs.length - 1; i >= 0; i--) {
                var s = sigs[i];
                var stopOff = this.getStopOffsetForSignal(s);
                if (faceDir === 1 && stopOff < fromOffset - 0.04) return { signal: s, offset: stopOff };
                if (faceDir === -1 && stopOff > fromOffset + 0.04) return { signal: s, offset: stopOff };
            }
            return null;
        },

        isAtNodeEnd: function(offset, moveDir) {
            return moveDir === 1 ? (offset >= 0.88) : (offset <= 0.12);
        },

        getNodeEndOffset: function(moveDir) {
            return moveDir === 1 ? 0.92 : 0.08;
        },

        stepForward: function(trn) {
            var dir = trn.direction;
            var blk = NetworkTopology.getBlock(trn.blockId);
            if (!blk) return;

            var target = this.findNextStopOnBlock(blk, dir, trn.offset);
            if (target && target.type === 'signal') {
                var atSignal = Math.abs(trn.offset - target.offset) <= 0.04;
                if (!atSignal) {
                    trn.offset = target.offset;
                    trn.heldBySignal = null;
                    this.recomputeOccupancy();
                    NetworkState.log(trn.id + ' stepped to ' + target.signal.id + ' on ' + blk.id);
                    SignalEvents.emit('network:map:updated');
                    return;
                }
                var directive = this.getSignalDirective(target.signal);
                if (directive.action === 'STOP') {
                    trn.heldBySignal = target.signal.id;
                    trn.status = 'HOLD';
                    trn.maxSpeed = 0;
                    trn.lastSignal = target.signal.id;
                    NetworkState.log(trn.id + ' held at ' + target.signal.id + ' (STOP)', 'warn');
                    SignalEvents.emit('network:map:updated');
                    return;
                }
                trn.status = 'MOVE';
                trn.maxSpeed = directive.maxSpeed;
                trn.lastSignal = target.signal.id;
                trn.heldBySignal = null;
            } else if (target && target.type === 'switch') {
                var atSw = Math.abs(trn.offset - target.offset) <= 0.04;
                if (!atSw) {
                    trn.offset = target.offset;
                    this.recomputeOccupancy();
                    NetworkState.log(trn.id + ' stepped before switch ' + target.sw.id);
                    SignalEvents.emit('network:map:updated');
                    return;
                }
            }

            var exitNode = dir === 1 ? blk.toNode : blk.fromNode;
            var nextBlk = NetworkTopology.getNextBlockFromNode(exitNode, blk.id);
            if (!nextBlk) {
                if (NetworkTopology.isNodeEnd(exitNode)) {
                    if (!this.isAtNodeEnd(trn.offset, dir)) {
                        trn.offset = this.getNodeEndOffset(dir);
                        this.recomputeOccupancy();
                        NetworkState.log(trn.id + ' stepped to node end ' + exitNode);
                        SignalEvents.emit('network:map:updated');
                    } else {
                        this.removeTrain(trn.id, trn.id + ' exited network at ' + exitNode);
                    }
                    return;
                }
                NetworkState.log(trn.id + ' blocked by switch at ' + exitNode, 'warn');
                SignalEvents.emit('network:map:updated');
                return;
            }

            var enterFromStart = (nextBlk.fromNode === exitNode);
            var nextDir = enterFromStart ? 1 : -1;
            var entryOff = enterFromStart ? 0.14 : 0.86;
            trn.blockId = nextBlk.id;
            trn.direction = nextDir;

            var nextStop = this.findNextStopOnBlock(nextBlk, nextDir, entryOff);
            if (nextStop) {
                trn.offset = nextStop.offset;
            } else {
                var nextExit = nextDir === 1 ? nextBlk.toNode : nextBlk.fromNode;
                trn.offset = NetworkTopology.isNodeEnd(nextExit) ? this.getNodeEndOffset(nextDir) : (enterFromStart ? 0.55 : 0.45);
            }
            this.recomputeOccupancy();
            NetworkState.log(trn.id + ' entered ' + nextBlk.id + ' (Max ' + trn.maxSpeed + ' km/h)');
            SignalEvents.emit('network:map:updated');
        },

        stepBackward: function(trn) {
            var faceDir = trn.direction;
            var backMoveDir = -faceDir;
            var blk = NetworkTopology.getBlock(trn.blockId);
            if (!blk) return;

            trn.heldBySignal = null;
            trn.status = 'REVERSE';
            if (!trn.maxSpeed) trn.maxSpeed = 40;
            var prevLocal = this.findPrevSignalStop(blk, faceDir, trn.offset);
            if (prevLocal) {
                trn.offset = prevLocal.offset;
                this.recomputeOccupancy();
                NetworkState.log(trn.id + ' reversed to ' + prevLocal.signal.id + ' on ' + blk.id);
                SignalEvents.emit('network:map:updated');
                return;
            }

            var backNode = backMoveDir === 1 ? blk.toNode : blk.fromNode;
            var prevBlk = NetworkTopology.getNextBlockFromNode(backNode, blk.id);
            if (!prevBlk) {
                if (NetworkTopology.isNodeEnd(backNode)) {
                    if (!this.isAtNodeEnd(trn.offset, backMoveDir)) {
                        trn.offset = this.getNodeEndOffset(backMoveDir);
                        this.recomputeOccupancy();
                        NetworkState.log(trn.id + ' reversed to node end ' + backNode);
                        SignalEvents.emit('network:map:updated');
                    } else {
                        this.removeTrain(trn.id, trn.id + ' exited network at ' + backNode);
                    }
                    return;
                }
                NetworkState.log(trn.id + ' reverse blocked by switch at ' + backNode, 'warn');
                SignalEvents.emit('network:map:updated');
                return;
            }

            var prevFaceDir = (prevBlk.toNode === backNode) ? 1 : -1;
            trn.blockId = prevBlk.id;
            trn.direction = prevFaceDir;

            var fromEdge = (prevFaceDir === 1) ? 1.05 : -0.05;
            var prevSig = this.findPrevSignalStop(prevBlk, prevFaceDir, fromEdge);
            if (prevSig) {
                trn.offset = prevSig.offset;
                NetworkState.log(trn.id + ' reversed to ' + prevSig.signal.id + ' on ' + prevBlk.id);
            } else {
                var sw = NetworkTopology.getSwitchAtNode(backNode);
                var revMargin = sw ? this.getSwitchStopMargin(prevBlk) : 0.15;
                trn.offset = (prevFaceDir === 1) ? (1 - revMargin) : revMargin;
                NetworkState.log(trn.id + ' reversed into ' + prevBlk.id);
            }
            this.recomputeOccupancy();
            SignalEvents.emit('network:map:updated');
        },

        stepTrainManual: function(trainId, forward) {
            var trn = this.getTrain(trainId);
            if (!trn) return;
            if (forward === false) this.stepBackward(trn);
            else this.stepForward(trn);
        },

        stepAllTrains: function() {
            var list = NetworkState.trains.slice();
            for (var i = 0; i < list.length; i++) {
                this.stepTrainManual(list[i].id, true);
            }
        },

        recomputeOccupancy: function() {
            for (var i = 0; i < NetworkState.blocks.length; i++) {
                NetworkState.blocks[i].occupied = false;
                NetworkState.blocks[i].trainIds = [];
            }
            for (var j = 0; j < NetworkState.trains.length; j++) {
                var t = NetworkState.trains[j];
                var blk = NetworkTopology.getBlock(t.blockId);
                if (blk) {
                    blk.occupied = true;
                    blk.trainIds.push(t.id);
                }
            }
        }
    };

    window.TrainSimulator = TrainSimulator;
})(window);