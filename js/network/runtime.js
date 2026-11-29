(function(window) {
    'use strict';

    var NetworkRuntime = {
        clockId: null,
        TICK_MS: 50,
        isPaused: false,
        interlockRt: null,
        signalRts: {},

        init: function() {
            var self = this;
            SignalEvents.on('network:globalControlChanged', function() {
                if (NetworkState.mode === 'network' && !self.isPaused) self.onTick();
            });
            SignalEvents.on('control:changed', function(payload) {
                if (NetworkState.mode === 'network' && !self.isPaused) {
                    var act = (payload && payload.signalId)
                        ? NetworkState.getSignal(payload.signalId)
                        : NetworkState.getActiveSignal();
                    if (act) {
                        act.controlValues[payload.id] = payload.value;
                        var rt = self.signalRts[act.id];
                        if (rt && rt.holdOnNext && payload.value !== 0) {
                            rt.holdOnNext = false;
                            rt.holdBlinks = {};
                            act.currentAspect = '';
                        }
                    }
                    self.onTick();
                }
            });
        },

        createRtState: function(ast) {
            return {
                ast: ast || null,
                activeBlinks: {},
                blinkState: {},
                holdUntil: 0,
                holdOnNext: false,
                holdBlinks: {},
                delayedQueues: {},
                overridden: false,
                activeLine: 1
            };
        },

        compileScript: function(source) {
            if (!source || !source.trim()) return null;
            try {
                var tokens = SignalLexer.tokenize(source);
                return SignalParser.parse(tokens);
            } catch (err) {
                NetworkState.log('Compile error: ' + err.message, 'error');
                return null;
            }
        },

        compileAll: function() {
            this.stopClock();
            var iAst = this.compileScript(NetworkState.interlockScript);
            this.interlockRt = this.createRtState(iAst);
            NetworkState.interlockGroups = (iAst && iAst.groups) || {};
            NetworkState.interlockEnums = (iAst && iAst.enums) || {};
            NetworkState.interlockVariables = iAst && iAst.variables ? JSON.parse(JSON.stringify(iAst.variables)) : {};

            this.signalRts = {};
            for (var i = 0; i < NetworkState.signals.length; i++) {
                var sig = NetworkState.signals[i];
                this.compileSignal(sig);
            }
            this.startClock();
            this.onTick();
        },

        compileSignal: function(sig) {
            if (!sig) return;
            var src = NetworkState.getEffectiveScript(sig);
            var ast = this.compileScript(src);
            var rt = this.createRtState(ast);
            sig.groups = (ast && ast.groups) || {};
            sig.enums = (ast && ast.enums) || {};
            sig.variables = ast && ast.variables ? JSON.parse(JSON.stringify(ast.variables)) : {};
            this.signalRts[sig.id] = rt;
            if (ast && ast.aspectList && ast.aspectList.length > 0) {
                var defAsp = ast.aspects.DANGER ? 'DANGER' : (ast.aspects.STOP ? 'STOP' : ast.aspectList[0]);
                this.setSignalAspect(sig, defAsp);
            }
        },

        startClock: function() {
            this.stopClock();
            if (NetworkState.mode !== 'network') return;
            var self = this, last = Date.now();
            this.clockId = setInterval(function() {
                var now = Date.now();
                if (now - last >= self.TICK_MS - 4) {
                    last = now;
                    self.onTick();
                }
            }, this.TICK_MS);
        },

        stopClock: function() {
            if (this.clockId) { clearInterval(this.clockId); this.clockId = null; }
        },

        resolveTargetSignal: function(refName, currentSig) {
            if (!refName) return null;
            var u = String(refName).toUpperCase();
            if (u === 'NEXT') return currentSig ? NetworkTopology.getNeighborSignal(currentSig.id, 1) : null;
            if (u === 'PREV') return currentSig ? NetworkTopology.getNeighborSignal(currentSig.id, -1) : null;
            if (u === 'NEXT2' || u === 'NEXTNEXT' || u === 'NEXT_NEXT') return currentSig ? NetworkTopology.getNeighborSignal(currentSig.id, 2) : null;
            if (u === 'PREV2' || u === 'PREVPREV' || u === 'PREV_PREV') return currentSig ? NetworkTopology.getNeighborSignal(currentSig.id, -2) : null;
            return NetworkState.getSignal(refName);
        },

        resolveTargetBlock: function(refName, currentSig) {
            if (!refName) return null;
            var u = String(refName).toUpperCase();
            if (u === 'CURRENT' || u === 'SELF') return currentSig ? NetworkTopology.getNeighborBlock(currentSig.id, 0) : null;
            if (u === 'NEXT') return currentSig ? NetworkTopology.getNeighborBlock(currentSig.id, 1) : null;
            if (u === 'PREV') return currentSig ? NetworkTopology.getNeighborBlock(currentSig.id, -1) : null;
            if (u === 'NEXT2' || u === 'NEXTNEXT' || u === 'NEXT_NEXT') return currentSig ? NetworkTopology.getNeighborBlock(currentSig.id, 2) : null;
            if (u === 'PREV2' || u === 'PREVPREV' || u === 'PREV_PREV') return currentSig ? NetworkTopology.getNeighborBlock(currentSig.id, -2) : null;
            return NetworkTopology.getBlock(refName);
        },

        hasTrainAheadOnBlock: function(sig) {
            if (!sig || !sig.blockId || !NetworkState.trains) return false;
            var sPos = sig.pos !== undefined ? sig.pos : (sig.direction === 1 ? 0.85 : 0.15);
            for (var i = 0; i < NetworkState.trains.length; i++) {
                var tr = NetworkState.trains[i];
                if (tr.blockId !== sig.blockId) continue;
                if (tr.direction !== sig.direction) return true;
                if (sig.direction === 1 && tr.offset >= sPos - 0.02) return true;
                if (sig.direction === -1 && tr.offset <= sPos + 0.02) return true;
            }
            return false;
        },

        evalExpr: function(node, ctxSig) {
            if (!node) return false;
            switch (node.type) {
                case 'OR': return this.evalExpr(node.left, ctxSig) || this.evalExpr(node.right, ctxSig);
                case 'AND': return this.evalExpr(node.left, ctxSig) && this.evalExpr(node.right, ctxSig);
                case 'NOT': return !this.evalExpr(node.expr, ctxSig);
                case 'BLOCK_STATE':
                    var blk = this.resolveTargetBlock(node.target, ctxSig);
                    var wantOcc = String(node.state || 'OCCUPIED').toUpperCase() === 'OCCUPIED';
                    var occ = blk ? !!blk.occupied : false;
                    if (!occ && ctxSig && String(node.target || '').toUpperCase() === 'NEXT') {
                        occ = this.hasTrainAheadOnBlock(ctxSig);
                    }
                    return blk ? (occ === wantOcc) : false;
                case 'SWITCH_STATE':
                    var sw = NetworkTopology.getSwitch(node.target);
                    return sw ? (String(sw.position).toUpperCase() === String(node.state).toUpperCase()) : false;
                case 'ROUTE_STATE':
                    var rt = NetworkTopology.getRoute(node.target);
                    var wantAct = String(node.state || 'ACTIVE').toUpperCase() === 'ACTIVE';
                    return rt ? (!!rt.active === wantAct) : false;
                case 'GT':
                    return Number(this.resolveValue(node.left, ctxSig)) > Number(node.right);
                case 'LT':
                    return Number(this.resolveValue(node.left, ctxSig)) < Number(node.right);
                case 'IS':
                    return this.checkIs(node.left, node.right, ctxSig);
                case 'ASPECT_IS':
                    return this.checkSignalAspect(ctxSig, node.target);
                case 'LAMP_SET':
                    return this.checkLampOrGroup(node.lamp, ctxSig);
                default: return false;
            }
        },

        checkSignalAspect: function(sig, target) {
            if (!sig) return false;
            var cur = String(sig.currentAspect || '').replace(/[\s_"'`]/g, '').toUpperCase();
            var req = String(target || '').replace(/[\s_"'`]/g, '').toUpperCase();
            return cur !== '' && cur === req;
        },

        checkLampOrGroup: function(expr, ctxSig) {
            if (!expr) return false;
            if (expr.indexOf('.') !== -1) {
                var parts = expr.split('.');
                var tSig = this.resolveTargetSignal(parts[0], ctxSig);
                if (!tSig) return false;
                return NetworkState.withSignalContext(tSig, function() {
                    return SignalRuntime.isItemOrGroupSet(parts[1]);
                });
            }
            if (ctxSig) {
                return NetworkState.withSignalContext(ctxSig, function() {
                    return SignalRuntime.isItemOrGroupSet(expr);
                });
            }
            return !!NetworkState.globalLampStates[expr];
        },

        checkIs: function(leftId, rightVal, ctxSig) {
            if (!leftId) return false;
            var cleanLeft = String(leftId).toUpperCase();
            if (leftId.indexOf('.') !== -1) {
                var parts = leftId.split('.');
                var tSig = this.resolveTargetSignal(parts[0], ctxSig);
                if (!tSig) return false;
                var prop = parts[1].toUpperCase();
                if (prop === 'ASPECT') return this.checkSignalAspect(tSig, rightVal);
                return NetworkState.withSignalContext(tSig, function() {
                    return SignalRuntime.checkIs(parts[1], rightVal);
                });
            }

            var sw = NetworkTopology.getSwitch(leftId);
            if (sw) return String(sw.position).toUpperCase() === String(rightVal).toUpperCase();

            var gc = this.findGlobalControl(leftId);
            if (gc) {
                var val = NetworkState.globalControlValues[gc.id];
                if (val === undefined) val = 0;
                var rawClean = String(rightVal).replace(/[\s_"'`]/g, '').toUpperCase();
                if (String(val).toUpperCase() === rawClean) return true;
                if (gc.states && gc.states[val]) {
                    if (String(gc.states[val]).replace(/[\s_"'`]/g, '').toUpperCase() === rawClean) return true;
                }
                return false;
            }

            if (ctxSig) {
                var self = this;
                return NetworkState.withSignalContext(ctxSig, function() {
                    if (SignalState.variables[leftId] === undefined && NetworkState.interlockVariables[leftId] !== undefined) {
                        return String(NetworkState.interlockVariables[leftId]).toUpperCase() === String(rightVal).toUpperCase();
                    }
                    return SignalRuntime.checkIs(leftId, rightVal);
                });
            }

            var iv = NetworkState.interlockVariables[leftId];
            return String(iv !== undefined ? iv : leftId).toUpperCase() === String(rightVal).toUpperCase();
        },

        resolveValue: function(name, ctxSig) {
            if (!name) return '';
            if (NetworkState.interlockVariables[name] !== undefined) return NetworkState.interlockVariables[name];
            var gc = this.findGlobalControl(name);
            if (gc) return NetworkState.globalControlValues[gc.id] || 0;
            if (ctxSig) {
                return NetworkState.withSignalContext(ctxSig, function() {
                    return SignalRuntime.resolveValue(name);
                });
            }
            return name;
        },

        findGlobalControl: function(idOrLabel) {
            var clean = String(idOrLabel).replace(/[\s_\-]/g, '').toUpperCase();
            for (var i = 0; i < NetworkState.globalControls.length; i++) {
                var c = NetworkState.globalControls[i];
                var cid = String(c.id).replace(/[\s_\-]/g, '').toUpperCase();
                var clbl = c.label ? String(c.label).replace(/[\s_\-]/g, '').toUpperCase() : '';
                if (cid === clean || clbl === clean) return c;
            }
            return null;
        },

        setSignalAspect: function(sig, aspectName) {
            var rt = this.signalRts[sig.id];
            if (!rt || !rt.ast || !rt.ast.aspects[aspectName]) return;
            var asp = rt.ast.aspects[aspectName];
            var prevAsp = sig.currentAspect;
            var prevLampsStr = JSON.stringify(sig.lampStates || {});
            NetworkState.withSignalContext(sig, function() {
                SignalRuntime.ast = rt.ast;
                SignalRuntime.activeBlinks = rt.activeBlinks;
                for (var i = 0; i < asp.unsets.length; i++) SignalRuntime.applySetAction(asp.unsets[i], false);
                for (var j = 0; j < asp.sets.length; j++) SignalRuntime.applySetAction(asp.sets[j], true);
                if (asp.matrixLit !== undefined && SignalState.matrix) {
                    SignalState.matrix.enabled = true;
                    if (asp.matrixText) SignalState.matrix.text = asp.matrixText;
                    SignalState.matrix.lit = asp.matrixLit;
                }
                sig.lampStates = Object.assign({}, SignalState.lampStates);
                sig.matrix = SignalState.matrix;
            });
            var aspUp = aspectName.toUpperCase();
            var defAct = (aspUp === 'DANGER' || aspUp === 'STOP' || aspUp === 'HP0') ? 'STOP' : 'MOVE';
            var defSpd = (defAct === 'STOP') ? 0 : (aspUp === 'CAUTION' ? 45 : (aspUp === 'ATTENTION' ? 75 : 120));
            sig.trainCommand = {
                action: asp.trainAction || defAct,
                maxSpeed: asp.trainMaxSpeed !== undefined ? asp.trainMaxSpeed : defSpd
            };
            sig.currentAspect = aspectName;
            if (prevAsp !== aspectName || JSON.stringify(sig.lampStates || {}) !== prevLampsStr) {
                SignalEvents.emit('network:aspect:changed', { signalId: sig.id, aspect: aspectName });
            }
        },

        execSingleAction: function(act, rt, ctxSig) {
            if (!act) return null;
            if (act.op === 'train_action' && ctxSig) {
                ctxSig.trainCommand = ctxSig.trainCommand || { action: 'STOP', maxSpeed: 0 };
                ctxSig.trainCommand.action = act.action;
                if (act.action === 'STOP') ctxSig.trainCommand.maxSpeed = 0;
                return null;
            }
            if (act.op === 'train_speed' && ctxSig) {
                ctxSig.trainCommand = ctxSig.trainCommand || { action: 'MOVE', maxSpeed: act.speed };
                ctxSig.trainCommand.maxSpeed = act.speed;
                if (act.speed <= 0) ctxSig.trainCommand.action = 'STOP';
                return null;
            }
            if (act.op === 'switch_set') {
                NetworkTopology.setSwitch(act.target, act.value);
                return null;
            }
            if (act.op === 'route_set') {
                NetworkTopology.setRouteActive(act.target, String(act.value).toUpperCase() === 'ACTIVE');
                return null;
            }
            if (act.op === 'net_aspect') {
                var tSig = this.resolveTargetSignal(act.signal, ctxSig);
                if (tSig) {
                    var tRt = this.signalRts[tSig.id];
                    if (tRt) tRt.overridden = true;
                    var tApplied = NetworkState.withSignalContext(tSig, function() {
                        SignalRuntime.ast = tRt ? tRt.ast : null;
                        SignalRuntime.activeBlinks = tRt ? tRt.activeBlinks : {};
                        return SignalRuntime.isAspectApplied(act.target);
                    });
                    if (!tApplied) this.setSignalAspect(tSig, act.target);
                }
                return null;
            }
            if (act.op === 'net_set' || act.op === 'net_unset') {
                var tSig2 = this.resolveTargetSignal(act.signal, ctxSig);
                var lit = (act.op === 'net_set');
                if (tSig2) {
                    NetworkState.withSignalContext(tSig2, function() {
                        SignalRuntime.applySetAction(act.target, lit);
                        tSig2.lampStates = Object.assign({}, SignalState.lampStates);
                    });
                    SignalEvents.emit('network:lamp:updated', { signalId: tSig2.id, id: act.target, lit: lit });
                }
                return null;
            }
            if (act.op === 'assign') {
                var sw = NetworkTopology.getSwitch(act.target);
                if (sw) { NetworkTopology.setSwitch(sw.id, act.value); return null; }
                var gc = this.findGlobalControl(act.target);
                if (gc) { NetworkState.setGlobalControlValue(gc.id, parseInt(act.value, 10) || 0); return null; }
                if (!ctxSig) { NetworkState.interlockVariables[act.target] = act.value; return null; }
            }
            if ((act.op === 'set' || act.op === 'unset') && !ctxSig) {
                var isLit = (act.op === 'set');
                NetworkState.setGlobalLamp(act.target, isLit);
                return null;
            }

            if (ctxSig) {
                var self = this;
                if (act.op === 'aspect') {
                    if (rt.overridden) return null;
                    var applied = NetworkState.withSignalContext(ctxSig, function() {
                        SignalRuntime.ast = rt.ast;
                        SignalRuntime.activeBlinks = rt.activeBlinks;
                        return SignalRuntime.isAspectApplied(act.target);
                    });
                    if (!applied) this.setSignalAspect(ctxSig, act.target);
                    return null;
                }
                return NetworkState.withSignalContext(ctxSig, function() {
                    SignalRuntime.ast = rt.ast;
                    SignalRuntime.activeBlinks = rt.activeBlinks;
                    SignalRuntime.holdUntil = rt.holdUntil;
                    SignalRuntime.holdOnNext = rt.holdOnNext;
                    var res = SignalRuntime.executeAction(act);
                    ctxSig.lampStates = Object.assign({}, SignalState.lampStates);
                    ctxSig.variables = Object.assign({}, SignalState.variables);
                    rt.holdUntil = SignalRuntime.holdUntil;
                    rt.holdOnNext = SignalRuntime.holdOnNext;
                    if (res === 'end') rt.holdBlinks = Object.assign({}, rt.activeBlinks);
                    return res;
                });
            }
            return null;
        },

        runBlockList: function(actions, rt, ctxSig, ruleKey, now) {
            if (!actions) return 'done';
            for (var i = 0; i < actions.length; i++) {
                var act = actions[i];
                if (act.op === 'if') {
                    var branch = this.matchBranch(act, ctxSig);
                    if (branch) {
                        var sub = this.runBlockList(branch.actions, rt, ctxSig, ruleKey + '_s' + i + branch.key, now);
                        if (sub === 'end' || (sub && sub.op === 'jump')) return sub;
                    }
                    continue;
                }
                if (act.op === 'jump' || act.op === 'goto') return { op: 'jump', target: act.target };
                if (act.op === 'delay') {
                    rt.delayedQueues[ruleKey] = { nextTime: now + (act.duration || 1000), remaining: actions.slice(i + 1) };
                    return 'delay';
                }
                if (act.op === 'end') return 'end';
                var r = this.execSingleAction(act, rt, ctxSig);
                if (r === 'end') return 'end';
            }
            if (rt.delayedQueues[ruleKey]) rt.delayedQueues[ruleKey] = { completed: true };
            return 'done';
        },

        matchBranch: function(node, ctxSig) {
            if (this.evalExpr(node.expr, ctxSig)) return { actions: node.actions, key: '_if' };
            if (node.elifs) {
                for (var i = 0; i < node.elifs.length; i++) {
                    if (this.evalExpr(node.elifs[i].expr, ctxSig)) return { actions: node.elifs[i].actions, key: '_e' + i };
                }
            }
            if (node.elseActions) return { actions: node.elseActions, key: '_else' };
            return null;
        },

        runAst: function(rt, ctxSig, now) {
            if (!rt || !rt.ast) return;
            if (rt.holdUntil) {
                if (now < rt.holdUntil) { rt.activeBlinks = Object.assign({}, rt.holdBlinks); return; }
                rt.holdUntil = 0; rt.holdBlinks = {};
                if (ctxSig) ctxSig.currentAspect = '';
            }
            if (rt.holdOnNext) { rt.activeBlinks = Object.assign({}, rt.holdBlinks); return; }

            rt.activeBlinks = {};
            var loops = rt.ast.mainloops || [];
            for (var m = 0; m < loops.length; m++) {
                var stmts = loops[m].statements || [];
                var lMap = {};
                for (var s = 0; s < stmts.length; s++) {
                    if (stmts[s].op === 'label' && stmts[s].name) lMap[stmts[s].name.toUpperCase()] = s;
                }
                var idx = 0, guard = 0;
                while (idx < stmts.length && guard < 100) {
                    guard++;
                    var st = stmts[idx], rKey = 'm' + m + '_s' + idx;
                    if (st.op === 'label') { idx++; continue; }
                    if (st.op === 'end') break;
                    if (st.op === 'jump' || st.op === 'goto') {
                        var ji = lMap[String(st.target).toUpperCase()];
                        if (ji !== undefined) { idx = ji; continue; }
                    }
                    if (st.op === 'if') {
                        var br = this.matchBranch(st, ctxSig);
                        if (br) {
                            var bk = rKey + br.key;
                            if (rt.delayedQueues[rKey] && rt.delayedQueues[rKey].bk !== bk) delete rt.delayedQueues[rKey];
                            var out;
                            if (rt.delayedQueues[rKey]) {
                                var q = rt.delayedQueues[rKey];
                                if (!q.completed && now >= q.nextTime) out = this.runBlockList(q.remaining, rt, ctxSig, rKey, now);
                            } else {
                                out = this.runBlockList(br.actions, rt, ctxSig, rKey, now);
                            }
                            if (rt.delayedQueues[rKey]) rt.delayedQueues[rKey].bk = bk;
                            if (out === 'end') break;
                            if (out && out.op === 'jump') {
                                var tj = lMap[String(out.target).toUpperCase()];
                                if (tj !== undefined) { idx = tj; continue; }
                            }
                        } else if (rt.delayedQueues[rKey]) delete rt.delayedQueues[rKey];
                    } else {
                        if (this.execSingleAction(st, rt, ctxSig) === 'end') break;
                    }
                    idx++;
                }
            }
        },

        onTick: function() {
            if (NetworkState.mode !== 'network' || this.isPaused) return;
            var now = Date.now();

            for (var s = 0; s < NetworkState.signals.length; s++) {
                var rt = this.signalRts[NetworkState.signals[s].id];
                if (rt) rt.overridden = false;
            }

            if (this.interlockRt && this.interlockRt.ast) {
                this.runAst(this.interlockRt, null, now);
            }

            for (var pass = 0; pass < 4; pass++) {
                var anyChanged = false;
                for (var i = 0; i < NetworkState.signals.length; i++) {
                    var sig = NetworkState.signals[i];
                    var sRt = this.signalRts[sig.id];
                    var prevAsp = sig.currentAspect;
                    if (!NetworkTopology.isSignalPathConnected(sig.id)) {
                        if (sRt) sRt.overridden = true;
                        var dName = (sRt && sRt.ast && sRt.ast.aspects.DANGER) ? 'DANGER' : ((sRt && sRt.ast && sRt.ast.aspects.STOP) ? 'STOP' : null);
                        if (dName) {
                            var dApplied = NetworkState.withSignalContext(sig, function() {
                                SignalRuntime.ast = sRt ? sRt.ast : null;
                                SignalRuntime.activeBlinks = sRt ? sRt.activeBlinks : {};
                                return SignalRuntime.isAspectApplied(dName);
                            });
                            if (!dApplied) this.setSignalAspect(sig, dName);
                        } else {
                            sig.trainCommand = { action: 'STOP', maxSpeed: 0 };
                        }
                    }
                    if (pass === 0 || (sRt && !sRt.holdUntil && !sRt.holdOnNext && Object.keys(sRt.delayedQueues).length === 0)) {
                        if (sRt && sRt.ast) this.runAst(sRt, sig, now);
                    }
                    if (sig.currentAspect !== prevAsp) anyChanged = true;
                }
                if (!anyChanged) break;
            }
            for (var j = 0; j < NetworkState.signals.length; j++) {
                var bSig = NetworkState.signals[j];
                this.processSignalBlinks(bSig, this.signalRts[bSig.id], now);
            }

            SignalEvents.emit('network:tick');
        },

        processSignalBlinks: function(sig, rt, now) {
            if (!rt) return;
            var units = sig.lamps.concat(sig.feathers);
            for (var i = 0; i < units.length; i++) {
                var lid = units[i].id;
                var rate = rt.activeBlinks[lid];
                var vis = rate ? ((now % (rate * 2)) < rate) : !!sig.lampStates[lid];
                if (rt.blinkState[lid] !== vis) {
                    rt.blinkState[lid] = vis;
                    SignalEvents.emit('network:lamp:blink', { signalId: sig.id, id: lid, visible: vis });
                }
            }
        }
    };

    NetworkRuntime.init();
    window.NetworkRuntime = NetworkRuntime;
})(window);