(function(window) {
    'use strict';

    var GRID = 20;

    var SignalState = {
        id: null,
        name: 'New Signal',
        mast: {
            type: 'tubular', height: 380, x: 0, y: 0,
            platform: true, platformX: null, platformY: 45, platformWidth: 54, platformHeight: 6,
            ladder: true, showFoot: true, footType: 'plate', footWidth: 64, footHeight: 14, footYOffset: 0
        },
        shapes: [],
        lamps: [],
        feathers: [],
        featherBase: {
            enabled: false, x: 0, y: undefined, yOffset: 0, posMode: 'relative', anchorShapeId: null,
            sides: 8, baseAngle: 0, radius: 35.5, showConnector: true, collarWidth: 32, collarHeight: null, autoConnect: true
        },
        matrix: { enabled: false, id: 'ROUTE_BOX', size: '1x', x: 0, y: undefined, yOffset: 0, posMode: 'relative', showBase: true, connectorHeight: null, text: '', lit: false },
        controls: [],
        texts: [],
        groups: {},
        variables: {},
        enums: {},
        script: '',
        currentAspect: 'DANGER',
        lampStates: {},
        controlValues: {},

        reset: function() {
            this.id = null;
            this.name = 'New Signal';
            this.shapes = [];
            this.lamps = [];
            this.feathers = [];
            this.featherBase = {
                enabled: false, x: 0, y: undefined, yOffset: 0, posMode: 'relative', anchorShapeId: null,
                sides: 8, baseAngle: 0, radius: 35.5, showConnector: true, collarWidth: 32, collarHeight: null, autoConnect: true
            };
            this.matrix = { enabled: false, id: 'ROUTE_BOX', size: '1x', x: 0, y: undefined, yOffset: 0, posMode: 'relative', showBase: true, connectorHeight: null, text: '', lit: false };
            this.controls = [];
            this.texts = [];
            this.groups = {};
            this.variables = {};
            this.enums = {};
            this.script = '';
            this.currentAspect = 'UNSET';
            this.lampStates = {};
            this.controlValues = {};
            SignalEvents.emit('state:changed');
        },

        newBlankSignal: function(name) {
            var n = name || 'Custom Signal';
            this.id = 'sig_' + Date.now();
            this.name = n;
            this.mast = {
                type: 'tubular', height: 380, x: 0, y: -20,
                platform: true, platformX: null, platformY: null, platformWidth: 54, platformHeight: 6,
                ladder: true, showFoot: true, footType: 'plate', footWidth: 64, footHeight: 14, footYOffset: 0
            };
            this.shapes = [
                { id: 'plate_main', name: 'Main Head Plate', isMain: true, type: 'rounded-rect', x: -26, y: -130, width: 52, height: 110, corners: [26, 26, 26, 26], fill: '#0a0d16', stroke: '#262d3e', strokeWidth: 2.5 }
            ];
            this.lamps = [
                { id: 'RED', color: 'red', diameter: 34, x: 0, y: -95, hood: 'round', brightness: 1.0 },
                { id: 'GREEN', color: 'green', diameter: 34, x: 0, y: -45, hood: 'round', brightness: 1.0 }
            ];
            this.feathers = [];
            this.featherBase = {
                enabled: false, x: 0, y: undefined, yOffset: 0, posMode: 'relative', anchorShapeId: 'plate_main',
                sides: 8, baseAngle: 0, radius: 35.5, showConnector: true, collarWidth: 32, collarHeight: null, autoConnect: true
            };
            this.matrix = { enabled: false, id: 'ROUTE_BOX', size: '1x', x: 0, y: undefined, yOffset: 0, posMode: 'relative', showBase: true, connectorHeight: null, text: '', lit: false };
            this.controls = [
                { id: 'SignalLever', type: 'lever', label: 'Signal', color: '#d92525', positions: 2, defaultValue: 0, x: 20, y: 20 }
            ];
            this.texts = [];
            this.groups = {};
            this.variables = {};
            this.enums = {};
            this.script = [
                '%% Aspect Definitions',
                'aspect DANGER {',
                '    unset ALL;',
                '    set RED;',
                '}',
                '',
                'aspect PROCEED {',
                '    unset ALL;',
                '    set GREEN;',
                '}',
                '',
                '%% Interlocking Logic',
                'mainloop {',
                '    if SignalLever is 0 {',
                '        aspect DANGER;',
                '    } else {',
                '        aspect PROCEED;',
                '    }',
                '}'
            ].join('\n');
            this.currentAspect = 'DANGER';
            this.lampStates = { RED: true, GREEN: false };
            this.controlValues = { SignalLever: 0 };
            SignalEvents.emit('state:loaded');
            SignalEvents.emit('state:persist');
        },

        getControlWidth: function(c) {
            if (!c) return 110;
            if (c.type === 'knob') {
                var states = (c.enumType && this.enums[c.enumType]) || c.states || [];
                var maxLen = 0;
                for (var m = 0; m < states.length; m++) {
                    if (states[m] && states[m].length > maxLen) maxLen = states[m].length;
                }
                return (maxLen >= 9 || states.length >= 4) ? 215 : 165;
            }
            var lblLen = c.label ? c.label.length : 0;
            if (c.type === 'led') return Math.max(92, lblLen * 7 + 30);
            if (c.type === 'lever') return Math.max(104, lblLen * 7 + 34);
            return Math.max(98, lblLen * 7 + 32);
        },

        getControlHeight: function(c) {
            if (!c) return 120;
            if (c.type === 'lever') return 152;
            if (c.type === 'knob') return 134;
            return 112;
        },

        load: function(data) {
            if (!data) return;
            this.id = data.id || null;
            this.name = data.name || 'Railway Signal';
            this.mast = data.mast || {
                type: 'tubular', height: 380, x: 0, y: 0, platform: true, ladder: true,
                showFoot: true, footType: 'plate', footWidth: 64, footHeight: 14, footYOffset: 0
            };
            if (this.mast.showFoot === undefined) this.mast.showFoot = true;
            if (this.mast.footType === undefined) this.mast.footType = 'plate';
            if (this.mast.footWidth === undefined) this.mast.footWidth = (this.mast.type === 'tubular' ? 64 : 110);
            if (this.mast.footHeight === undefined) this.mast.footHeight = 14;
            if (this.mast.footYOffset === undefined) this.mast.footYOffset = 0;

            this.shapes = data.shapes || [];
            this.lamps = data.lamps || [];
            this.feathers = data.feathers || [];

            var fb = data.featherBase || {};
            var hasFeathers = !!(data.feathers && data.feathers.length > 0);
            this.featherBase = {
                enabled: fb.enabled !== undefined ? fb.enabled : hasFeathers,
                x: fb.x !== undefined ? fb.x : 0,
                y: fb.y !== undefined ? fb.y : undefined,
                yOffset: fb.yOffset !== undefined ? fb.yOffset : 0,
                posMode: fb.posMode || (fb.y !== undefined && fb.yOffset === undefined ? 'direct' : 'relative'),
                anchorShapeId: fb.anchorShapeId !== undefined ? fb.anchorShapeId : null,
                sides: (fb.sides && fb.sides >= 3 && fb.sides <= 16) ? parseInt(fb.sides, 10) : 8,
                baseAngle: fb.baseAngle !== undefined ? parseFloat(fb.baseAngle) || 0 : 0,
                radius: fb.radius !== undefined ? parseFloat(fb.radius) || 35.5 : 35.5,
                showConnector: fb.showConnector !== undefined ? fb.showConnector : true,
                collarWidth: fb.collarWidth !== undefined ? fb.collarWidth : 32,
                collarHeight: fb.collarHeight !== undefined ? fb.collarHeight : null,
                autoConnect: fb.autoConnect !== undefined ? fb.autoConnect : true
            };

            var mat = data.matrix || {};
            this.matrix = {
                enabled: mat.enabled !== undefined ? mat.enabled : false,
                id: mat.id || 'ROUTE_BOX',
                size: (mat.size === '2x' || mat.mode === '2x' || (mat.text && mat.text.trim().length > 1)) ? '2x' : '1x',
                x: mat.x !== undefined ? mat.x : 0,
                y: mat.y !== undefined ? mat.y : undefined,
                yOffset: mat.yOffset !== undefined ? mat.yOffset : 0,
                posMode: mat.posMode || (mat.y !== undefined && mat.yOffset === undefined ? 'direct' : 'relative'),
                showBase: mat.showBase !== undefined ? mat.showBase : true,
                connectorHeight: mat.connectorHeight !== undefined ? mat.connectorHeight : null,
                text: mat.text || '',
                lit: mat.lit !== undefined ? mat.lit : !!(mat.text)
            };

            this.controls = data.controls || [];
            this.texts = data.texts || [];
            this.groups = data.groups || {};
            this.variables = data.variables || {};
            this.enums = data.enums || {};
            this.script = data.script || '';
            this.currentAspect = data.currentAspect || 'DANGER';
            this.lampStates = {};
            this.controlValues = {};

            var hasLampStates = !!(data.lampStates && Object.keys(data.lampStates).length > 0);
            if (hasLampStates) {
                for (var lk in data.lampStates) {
                    this.lampStates[lk] = !!data.lampStates[lk];
                }
                for (var li = 0; li < this.lamps.length; li++) {
                    if (this.lampStates[this.lamps[li].id] === undefined) this.lampStates[this.lamps[li].id] = false;
                }
                for (var fi = 0; fi < this.feathers.length; fi++) {
                    if (this.lampStates[this.feathers[fi].id] === undefined) this.lampStates[this.feathers[fi].id] = false;
                }
            } else {
                var litDefaultRed = false;
                for (var i = 0; i < this.lamps.length; i++) {
                    var l = this.lamps[i];
                    var isRed = !litDefaultRed && ((l.color || '').toLowerCase() === 'red' || l.id.toUpperCase().indexOf('RED') === 0);
                    this.lampStates[l.id] = isRed;
                    if (isRed) litDefaultRed = true;
                }
                for (var f = 0; f < this.feathers.length; f++) this.lampStates[this.feathers[f].id] = false;
            }

            var placedBoxes = [];
            for (var j = 0; j < this.controls.length; j++) {
                var ctrl = this.controls[j];
                if (data.controlValues && data.controlValues[ctrl.id] !== undefined) {
                    this.controlValues[ctrl.id] = data.controlValues[ctrl.id];
                } else {
                    this.controlValues[ctrl.id] = ctrl.defaultValue !== undefined ? ctrl.defaultValue : 0;
                }
                var cx = ctrl.x !== undefined ? ctrl.x : (20 + j * 120);
                var cy = ctrl.y !== undefined ? ctrl.y : 20;
                cx = Math.round(cx / GRID) * GRID;
                cy = Math.round(cy / GRID) * GRID;
                var cw = this.getControlWidth(ctrl);
                var ch = this.getControlHeight(ctrl);

                for (var p = 0; p < placedBoxes.length; p++) {
                    var b = placedBoxes[p];
                    if (cx < b.right && (cx + cw) > b.x && cy < b.bottom && (cy + ch) > b.y) {
                        cx = Math.ceil((b.right + 16) / GRID) * GRID;
                        p = -1;
                    }
                }
                ctrl.x = cx;
                ctrl.y = cy;
                placedBoxes.push({ x: cx, y: cy, right: cx + cw, bottom: cy + ch });
            }
            SignalEvents.emit('state:loaded');
        },

        setLamp: function(lampId, isLit) {
            if (!lampId) return;
            if (lampId.toUpperCase() === 'MATRIX' && this.matrix) {
                var bVal = !!isLit;
                this.matrix.enabled = true;
                if (this.matrix.lit === bVal) return;
                this.matrix.lit = bVal;
                SignalEvents.emit('matrix:updated', bVal ? this.matrix.text : '');
                return;
            }
            var boolVal = !!isLit;
            var targetId = lampId;
            var uId = String(lampId).toUpperCase();
            for (var i = 0; i < this.lamps.length; i++) {
                if (this.lamps[i].id.toUpperCase() === uId) { targetId = this.lamps[i].id; break; }
            }
            for (var f = 0; f < this.feathers.length; f++) {
                if (this.feathers[f].id.toUpperCase() === uId) { targetId = this.feathers[f].id; break; }
            }
            for (var c = 0; c < this.controls.length; c++) {
                if (this.controls[c].id.toUpperCase() === uId) { targetId = this.controls[c].id; break; }
            }

            if (this.lampStates[targetId] === boolVal) return;
            this.lampStates[targetId] = boolVal;
            SignalEvents.emit('lamp:updated', { id: targetId, lit: boolVal });
        },

        getLamp: function(lampId) {
            if (!lampId) return false;
            if (lampId.toUpperCase() === 'MATRIX' && this.matrix) return !!this.matrix.lit;
            var uId = String(lampId).toUpperCase();
            if (this.lampStates[lampId] !== undefined) return !!this.lampStates[lampId];
            for (var k in this.lampStates) {
                if (k.toUpperCase() === uId) return !!this.lampStates[k];
            }
            return false;
        },

        __deskTarget: null,

        setControlValue: function(controlId, value) {
            if (window.NetworkState && NetworkState.mode === 'network' && this.__deskTarget) {
                if (this.__deskTarget === 'global') {
                    NetworkState.setGlobalControlValue(controlId, value);
                    return;
                }
                var tSig = NetworkState.getSignal(this.__deskTarget);
                if (tSig) {
                    tSig.controlValues[controlId] = value;
                    if (tSig.id === NetworkState.activeSignalId) this.controlValues[controlId] = value;
                    SignalEvents.emit('control:changed', { id: controlId, value: value, signalId: tSig.id });
                    return;
                }
            }
            this.controlValues[controlId] = value;
            SignalEvents.emit('control:changed', { id: controlId, value: value });
        },

        getControlValue: function(controlId) {
            if (window.NetworkState && NetworkState.mode === 'network' && this.__deskTarget) {
                if (this.__deskTarget === 'global') return NetworkState.globalControlValues[controlId];
                var tSig = NetworkState.getSignal(this.__deskTarget);
                if (tSig) return tSig.controlValues[controlId];
            }
            return this.controlValues[controlId];
        },
        getVar: function(name) { return this.variables[name]; },
        setVar: function(name, val) { this.variables[name] = val; },

        getDeskStore: function() {
            if (window.NetworkState && NetworkState.mode === 'network' && this.__deskTarget) {
                if (this.__deskTarget === 'global') {
                    return { controls: NetworkState.globalControls, texts: NetworkState.globalTexts, values: NetworkState.globalControlValues, isGlobal: true };
                }
                var tSig = NetworkState.getSignal(this.__deskTarget);
                if (tSig) return { controls: tSig.controls, texts: tSig.texts, values: tSig.controlValues, sig: tSig };
            }
            return { controls: this.controls, texts: this.texts, values: this.controlValues };
        },

        updateControlPos: function(id, x, y) {
            var st = this.getDeskStore();
            for (var i = 0; i < st.controls.length; i++) {
                if (st.controls[i].id === id) {
                    st.controls[i].x = x;
                    st.controls[i].y = y;
                    SignalEvents.emit('state:persist');
                    break;
                }
            }
        },

        updateTextPos: function(id, x, y) {
            var st = this.getDeskStore();
            for (var i = 0; i < st.texts.length; i++) {
                if (st.texts[i].id === id) {
                    st.texts[i].x = x;
                    st.texts[i].y = y;
                    SignalEvents.emit('state:persist');
                    break;
                }
            }
        },

        removeControl: function(id) {
            var st = this.getDeskStore();
            var filtered = st.controls.filter(function(c) { return c.id !== id; });
            st.controls.length = 0;
            for (var i = 0; i < filtered.length; i++) st.controls.push(filtered[i]);
            delete st.values[id];
            if (st.sig && st.sig.id === NetworkState.activeSignalId) {
                this.controls = st.controls;
                delete this.controlValues[id];
            }
            SignalEvents.emit('control:removed', id);
            SignalEvents.emit('state:persist');
            if (!window.NetworkState || NetworkState.mode !== 'network') SignalEvents.emit('state:changed');
        },

        removeText: function(id) {
            var st = this.getDeskStore();
            var filtered = st.texts.filter(function(t) { return t.id !== id; });
            st.texts.length = 0;
            for (var i = 0; i < filtered.length; i++) st.texts.push(filtered[i]);
            SignalEvents.emit('text:removed', id);
            SignalEvents.emit('state:persist');
            if (!window.NetworkState || NetworkState.mode !== 'network') SignalEvents.emit('state:changed');
        }
    };

    window.SignalState = SignalState;
})(window);