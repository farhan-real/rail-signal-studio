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
            var trn = {
                id: id,
                name: opts.name || id,
                blockId: blk.id,
                offset: opts.offset !== undefined ? opts.offset : 0.45,
                direction: opts.direction !== undefined ? opts.direction : 1,
                speed: opts.speed !== undefined ? opts.speed : 0.008,
                color: opts.color || COLORS[(idx - 1) % COLORS.length],
                heldBySignal: null
            };
            NetworkState.trains.push(trn);
            this.recomputeOccupancy();
            NetworkState.log('Placed train ' + trn.id + ' on ' + blk.id);
            SignalEvents.emit('network:map:updated');
            return trn;
        },

        removeTrain: function(trainId) {
            var before = NetworkState.trains.length;
            NetworkState.trains = NetworkState.trains.filter(function(t) { return t.id !== trainId; });
            if (NetworkState.trains.length !== before) {
                this.recomputeOccupancy();
                NetworkState.log('Removed train ' + trainId);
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

        reverseTrain: function(trainId) {
            var trn = this.getTrain(trainId);
            if (!trn) return;
            trn.direction = trn.direction === 1 ? -1 : 1;
            trn.heldBySignal = null;
            SignalEvents.emit('network:map:updated');
        },

        isSignalDanger: function(sig) {
            if (!sig) return false;
            var asp = String(sig.currentAspect || '').toUpperCase();
            if (asp === 'DANGER' || asp === 'STOP' || asp === 'CARRE' || asp === 'SHUNT_STOP') return true;
            if (sig.lampStates && sig.lampStates.RED && !sig.lampStates.GREEN && !sig.lampStates.YELLOW1 && !sig.lampStates.YELLOW) {
                return true;
            }
            return false;
        },

        stepTrain: function(trn, delta) {
            var blk = NetworkTopology.getBlock(trn.blockId);
            if (!blk) return;
            var step = (delta !== undefined ? delta : trn.speed) * trn.direction;
            var nextOff = trn.offset + step;

            if (NetworkState.respectSignals) {
                var sigs = NetworkTopology.getSignalsOnBlock(blk.id, trn.direction);
                for (var i = 0; i < sigs.length; i++) {
                    var s = sigs[i];
                    var stopDist = 0.06;
                    if (trn.direction === 1 && trn.offset <= s.pos && nextOff >= s.pos - stopDist && this.isSignalDanger(s)) {
                        trn.offset = Math.max(trn.offset, s.pos - stopDist);
                        trn.heldBySignal = s.id;
                        return;
                    }
                    if (trn.direction === -1 && trn.offset >= s.pos && nextOff <= s.pos + stopDist && this.isSignalDanger(s)) {
                        trn.offset = Math.min(trn.offset, s.pos + stopDist);
                        trn.heldBySignal = s.id;
                        return;
                    }
                }
            }
            trn.heldBySignal = null;

            if (nextOff > 1.0 || nextOff < 0.0) {
                var exitNode = nextOff > 1.0 ? blk.toNode : blk.fromNode;
                var nextBlk = NetworkTopology.getNextBlockFromNode(exitNode, blk.id);
                if (nextBlk) {
                    var overflow = nextOff > 1.0 ? (nextOff - 1.0) : (-nextOff);
                    var enterFromStart = (nextBlk.fromNode === exitNode);
                    trn.blockId = nextBlk.id;
                    trn.direction = enterFromStart ? 1 : -1;
                    trn.offset = enterFromStart ? Math.min(0.95, overflow) : Math.max(0.05, 1.0 - overflow);
                } else {
                    trn.direction = trn.direction === 1 ? -1 : 1;
                    trn.offset = Math.max(0.05, Math.min(0.95, nextOff));
                }
            } else {
                trn.offset = nextOff;
            }
        },

        stepTrainManual: function(trainId, forward) {
            var trn = this.getTrain(trainId);
            if (!trn) return;
            var prevDir = trn.direction;
            if (forward === false) trn.direction = -prevDir;
            this.stepTrain(trn, 0.35);
            if (forward === false) trn.direction = prevDir;
            this.recomputeOccupancy();
            SignalEvents.emit('network:map:updated');
        },

        tick: function() {
            if (!NetworkState.autoRunTrains || NetworkState.trains.length === 0) return;
            var changed = false;
            for (var i = 0; i < NetworkState.trains.length; i++) {
                var t = NetworkState.trains[i];
                var oldBlk = t.blockId, oldOff = t.offset, oldHold = t.heldBySignal;
                this.stepTrain(t);
                if (t.blockId !== oldBlk || Math.abs(t.offset - oldOff) > 0.0001 || t.heldBySignal !== oldHold) {
                    changed = true;
                }
            }
            if (changed) {
                this.recomputeOccupancy();
                SignalEvents.emit('network:trains:moved');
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