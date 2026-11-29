(function(window) {
    'use strict';

    var SIGNAL_FIELDS = [
        'id', 'name', 'mast', 'shapes', 'lamps', 'feathers', 'featherBase',
        'matrix', 'controls', 'texts', 'groups', 'variables', 'enums',
        'script', 'currentAspect', 'lampStates', 'controlValues'
    ];

    function deepClone(obj) {
        return obj ? JSON.parse(JSON.stringify(obj)) : obj;
    }

    var NetworkState = {
        mode: 'signal',
        activeLayoutTemplate: 'simple_signal',
        networkName: 'Rail Network',
        mapOrientation: 'horizontal',
        autoRunTrains: false,
        respectSignals: true,

        interlockScript: '',
        interlockVariables: {},
        interlockEnums: {},
        interlockGroups: {},

        templates: {},
        signals: [],
        nodes: [],
        blocks: [],
        switches: [],
        routes: [],
        trains: [],

        globalControls: [],
        globalTexts: [],
        globalControlValues: {},
        globalLampStates: {},
        activeSignalId: null,
        windowLayout: [],
        workspaces: [],
        activeWorkspaceId: 'ws_1',
        eventLog: [],

        getDefaultWorkspaces: function(opsLayout) {
            var ops = (opsLayout && opsLayout.length) ? deepClone(opsLayout) : [
                { id: 'win_map', type: 'trackmap', title: 'Track Layout Map', x: 0, y: 0, w: 64, h: 56 },
                { id: 'win_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 64, y: 0, w: 36, h: 56 },
                { id: 'win_desk_g', type: 'controldesk', title: 'Global Interlock Desk', target: 'global', x: 0, y: 56, w: 38, h: 44 },
                { id: 'win_desk_a', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 38, y: 56, w: 62, h: 44 }
            ];
            return [
                { id: 'ws_1', name: 'Dispatch', windows: ops },
                {
                    id: 'ws_2',
                    name: 'Network',
                    windows: [
                        { id: 'win_net_map', type: 'trackmap', title: 'Track Layout Map', x: 0, y: 0, w: 56, h: 100 },
                        { id: 'win_net_mgr', type: 'networkmanager', title: 'Network & Signals', x: 56, y: 0, w: 44, h: 100 }
                    ]
                },
                {
                    id: 'ws_3',
                    name: 'Logic',
                    windows: [
                        { id: 'win_code_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 0, y: 0, w: 30, h: 56 },
                        { id: 'win_code_desk', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 0, y: 56, w: 30, h: 44 },
                        { id: 'win_code_ed', type: 'scripteditor', title: 'Signal Script Editor', x: 30, y: 0, w: 40, h: 100 },
                        { id: 'win_code_int', type: 'interlockeditor', title: 'Interlock Script Editor', x: 70, y: 0, w: 30, h: 100 }
                    ]
                },
                {
                    id: 'ws_4',
                    name: 'Designer',
                    windows: [
                        { id: 'win_bld_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 0, y: 0, w: 36, h: 56 },
                        { id: 'win_bld_desk', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 0, y: 56, w: 36, h: 44 },
                        { id: 'win_bld_cr', type: 'creator', title: 'Signal Creator', x: 36, y: 0, w: 64, h: 100 }
                    ]
                }
            ];
        },

        getActiveWorkspace: function() {
            if (!this.workspaces || !this.workspaces.length) {
                this.workspaces = this.getDefaultWorkspaces(this.windowLayout);
                this.activeWorkspaceId = this.workspaces[0].id;
            }
            for (var i = 0; i < this.workspaces.length; i++) {
                if (this.workspaces[i].id === this.activeWorkspaceId) return this.workspaces[i];
            }
            this.activeWorkspaceId = this.workspaces[0].id;
            return this.workspaces[0];
        },

        initTemplates: function() {
            if (Object.keys(this.templates).length > 0) return;
            var map = [
                { id: 'indian', name: 'Indian 4-Aspect MACLS', src: window.PresetIndian },
                { id: 'german_hv', name: 'German DB H/V Main', src: window.PresetGermanHV },
                { id: 'german_ks', name: 'German DB Ks + Zs3', src: window.PresetGermanKs },
                { id: 'british', name: 'British 4-Aspect + Matrix', src: window.PresetBritish },
                { id: 'french', name: 'French SNCF Combined', src: window.PresetFrench },
                { id: 'dwarf', name: 'Ground Dwarf Shunt', src: window.PresetDwarf }
            ];
            for (var i = 0; i < map.length; i++) {
                if (map[i].src) this.registerTemplateFromPreset(map[i].id, map[i].name, map[i].src);
            }
        },

        registerTemplateFromPreset: function(id, name, preset) {
            var p = deepClone(preset || {});
            this.templates[id] = {
                id: id,
                name: name || p.name || id,
                mast: p.mast || { type: 'tubular', height: 380, x: 0, y: -20, platform: true, ladder: true },
                shapes: p.shapes || [],
                lamps: p.lamps || [],
                feathers: p.feathers || [],
                featherBase: p.featherBase || { enabled: false },
                matrix: p.matrix || { enabled: false, size: '1x', showBase: true },
                controls: p.controls || [],
                texts: p.texts || [],
                script: p.script || ''
            };
        },

        createSignalFromTemplate: function(opts) {
            this.initTemplates();
            opts = opts || {};
            var tplId = opts.templateId || 'indian';
            var tpl = this.templates[tplId] || this.templates.indian || {};
            var sigId = opts.id || ('SIG_' + (this.signals.length + 1));

            var sig = {
                id: sigId,
                name: opts.name || sigId,
                templateId: tplId,
                useTemplateCode: opts.useTemplateCode !== undefined ? !!opts.useTemplateCode : true,
                blockId: opts.blockId || null,
                direction: opts.direction !== undefined ? opts.direction : 1,
                pos: opts.pos !== undefined ? opts.pos : 0.85,
                mast: deepClone(tpl.mast || { type: 'tubular', height: 380, x: 0, y: -20, platform: true, ladder: true }),
                shapes: deepClone(tpl.shapes || []),
                lamps: deepClone(tpl.lamps || []),
                feathers: deepClone(tpl.feathers || []),
                featherBase: deepClone(tpl.featherBase || { enabled: false }),
                matrix: deepClone(tpl.matrix || { enabled: false, size: '1x', showBase: true }),
                controls: opts.controls ? deepClone(opts.controls) : deepClone(tpl.controls || []),
                texts: opts.texts ? deepClone(opts.texts) : deepClone(tpl.texts || []),
                groups: {},
                variables: {},
                enums: {},
                script: opts.script !== undefined ? opts.script : (tpl.script || ''),
                currentAspect: 'DANGER',
                trainCommand: { action: 'STOP', maxSpeed: 0 },
                lampStates: {},
                controlValues: {}
            };

            var litRed = false;
            for (var i = 0; i < sig.lamps.length; i++) {
                var lp = sig.lamps[i];
                var isRed = !litRed && ((lp.color || '').toLowerCase() === 'red' || lp.id.toUpperCase().indexOf('RED') === 0);
                sig.lampStates[lp.id] = isRed;
                if (isRed) litRed = true;
            }
            for (var f = 0; f < sig.feathers.length; f++) sig.lampStates[sig.feathers[f].id] = false;
            for (var c = 0; c < sig.controls.length; c++) {
                var ctrl = sig.controls[c];
                if (ctrl.id === 'ModeLever') ctrl.defaultValue = 0;
                sig.controlValues[ctrl.id] = ctrl.defaultValue !== undefined ? ctrl.defaultValue : 0;
            }
            return sig;
        },

        getEffectiveScript: function(sig) {
            if (!sig) return '';
            if (sig.useTemplateCode && sig.templateId && this.templates[sig.templateId]) {
                return this.templates[sig.templateId].script || '';
            }
            return sig.script || '';
        },

        applyTemplateToSignal: function(sigId, tplId, syncScript) {
            var sig = this.getSignal(sigId);
            var tpl = this.templates[tplId];
            if (!sig || !tpl) return;
            sig.templateId = tplId;
            sig.mast = deepClone(tpl.mast);
            sig.shapes = deepClone(tpl.shapes);
            sig.lamps = deepClone(tpl.lamps);
            sig.feathers = deepClone(tpl.feathers);
            sig.featherBase = deepClone(tpl.featherBase);
            sig.matrix = deepClone(tpl.matrix);
            if (syncScript) {
                sig.script = tpl.script || '';
                sig.useTemplateCode = true;
            }
            sig.lampStates = {};
            for (var i = 0; i < sig.lamps.length; i++) sig.lampStates[sig.lamps[i].id] = false;
            for (var f = 0; f < sig.feathers.length; f++) sig.lampStates[sig.feathers[f].id] = false;
            if (this.activeSignalId === sig.id) this.loadSignalIntoGlobalState(sig);
            SignalEvents.emit('network:updated');
        },

        getSignal: function(idOrName) {
            if (!idOrName) return null;
            var u = String(idOrName).toUpperCase();
            for (var i = 0; i < this.signals.length; i++) {
                var s = this.signals[i];
                if (s.id.toUpperCase() === u || (s.name && s.name.toUpperCase() === u)) return s;
            }
            return null;
        },

        getActiveSignal: function() {
            return this.getSignal(this.activeSignalId) || this.signals[0] || null;
        },

        setActiveSignal: function(sigId) {
            var prev = this.getSignal(this.activeSignalId);
            if (prev && this.mode === 'network') this.saveGlobalStateToSignal(prev);
            var next = this.getSignal(sigId);
            if (!next) return;
            this.activeSignalId = next.id;
            this.loadSignalIntoGlobalState(next);
            SignalEvents.emit('network:activeSignalChanged', next.id);
        },

        loadSignalIntoGlobalState: function(sig) {
            if (!sig || !window.SignalState) return;
            var copy = deepClone(sig);
            copy.script = this.getEffectiveScript(sig);
            SignalState.load(copy);
        },

        saveGlobalStateToSignal: function(sig) {
            if (!sig || !window.SignalState) return;
            var prevLamps = sig.lampStates || {};
            var prevMatrixLit = (sig.matrix && sig.matrix.lit !== undefined) ? sig.matrix.lit : undefined;
            var runtimeOwned = { currentAspect: true, lampStates: true, controlValues: true, groups: true, variables: true, enums: true };
            for (var i = 0; i < SIGNAL_FIELDS.length; i++) {
                var k = SIGNAL_FIELDS[i];
                if (k === 'id' || k === 'name' || runtimeOwned[k]) continue;
                if (k === 'script' && sig.useTemplateCode) continue;
                sig[k] = deepClone(SignalState[k]);
            }
            if (sig.matrix && prevMatrixLit !== undefined) {
                sig.matrix.lit = prevMatrixLit;
            }
            var nextLamps = {};
            var units = (sig.lamps || []).concat(sig.feathers || []);
            for (var u = 0; u < units.length; u++) {
                var uid = units[u].id;
                nextLamps[uid] = (prevLamps[uid] !== undefined) ? !!prevLamps[uid] : !!SignalState.lampStates[uid];
            }
            sig.lampStates = nextLamps;
        },

        withSignalContext: function(sig, fn) {
            if (!sig || !window.SignalState) return fn();
            var backup = {};
            for (var i = 0; i < SIGNAL_FIELDS.length; i++) {
                var k = SIGNAL_FIELDS[i];
                backup[k] = SignalState[k];
                SignalState[k] = sig[k];
            }
            try {
                return fn();
            } finally {
                for (var j = 0; j < SIGNAL_FIELDS.length; j++) {
                    var k2 = SIGNAL_FIELDS[j];
                    SignalState[k2] = backup[k2];
                }
            }
        },

        setGlobalControlValue: function(id, val) {
            this.globalControlValues[id] = val;
            if (window.NetworkTopology) {
                var sw = NetworkTopology.getSwitch(id);
                if (sw) {
                    var wantPos = (val === 1 || String(val).toUpperCase() === 'REVERSE') ? 'REVERSE' : 'NORMAL';
                    if (sw.position !== wantPos) NetworkTopology.setSwitch(sw.id, wantPos);
                }
            }
            SignalEvents.emit('network:globalControlChanged', { id: id, value: val });
        },

        setGlobalLamp: function(id, lit) {
            var b = !!lit;
            if (this.globalLampStates[id] === b) return;
            this.globalLampStates[id] = b;
            SignalEvents.emit('network:globalLampUpdated', { id: id, lit: b });
        },

        log: function(msg, level) {
            this.eventLog.unshift({
                time: new Date().toLocaleTimeString(),
                level: level || 'info',
                message: msg
            });
            if (this.eventLog.length > 60) this.eventLog.length = 60;
            SignalEvents.emit('network:log', this.eventLog[0]);
        },

        loadNetwork: function(data) {
            this.initTemplates();
            if (!data) return;
            if (data.activeLayoutTemplate) this.activeLayoutTemplate = data.activeLayoutTemplate;
            this.networkName = data.networkName || 'Rail Network';
            this.mapOrientation = data.mapOrientation || 'horizontal';
            this.interlockScript = data.interlockScript || '';
            this.interlockVariables = deepClone(data.interlockVariables || {});
            this.interlockEnums = deepClone(data.interlockEnums || {});
            this.interlockGroups = deepClone(data.interlockGroups || {});
            if (data.templates) {
                for (var tk in data.templates) this.templates[tk] = deepClone(data.templates[tk]);
            }
            this.nodes = deepClone(data.nodes || []);
            this.blocks = deepClone(data.blocks || []);
            this.switches = deepClone(data.switches || []);
            this.routes = deepClone(data.routes || []);
            this.trains = deepClone(data.trains || []);
            this.signals = deepClone(data.signals || []);
            this.globalControls = deepClone(data.globalControls || []);
            this.globalTexts = deepClone(data.globalTexts || []);
            this.globalControlValues = deepClone(data.globalControlValues || {});
            this.globalLampStates = deepClone(data.globalLampStates || {});
            for (var g = 0; g < this.globalControls.length; g++) {
                var gc = this.globalControls[g];
                if (this.globalControlValues[gc.id] === undefined) {
                    this.globalControlValues[gc.id] = gc.defaultValue !== undefined ? gc.defaultValue : 0;
                }
            }
            this.windowLayout = deepClone(data.windowLayout || []);
            if (data.workspaces && data.workspaces.length > 0) {
                this.workspaces = deepClone(data.workspaces);
                this.activeWorkspaceId = data.activeWorkspaceId || this.workspaces[0].id;
            } else {
                this.workspaces = this.getDefaultWorkspaces(this.windowLayout);
                this.activeWorkspaceId = this.workspaces[0].id;
            }
            var actWs = this.getActiveWorkspace();
            this.windowLayout = deepClone(actWs.windows || []);
            this.autoRunTrains = !!data.autoRunTrains;
            this.respectSignals = data.respectSignals !== undefined ? !!data.respectSignals : true;
            this.activeSignalId = data.activeSignalId || (this.signals[0] ? this.signals[0].id : null);

            if (window.TrainSimulator) TrainSimulator.recomputeOccupancy();
            var act = this.getActiveSignal();
            if (act && this.mode === 'network') this.loadSignalIntoGlobalState(act);
            SignalEvents.emit('network:loaded');
        },

        packNetwork: function() {
            var act = this.getActiveSignal();
            if (act && this.mode === 'network') this.saveGlobalStateToSignal(act);
            return {
                version: 2,
                schemaVersion: 9,
                mode: this.mode,
                activeLayoutTemplate: this.activeLayoutTemplate,
                networkName: this.networkName,
                mapOrientation: this.mapOrientation,
                autoRunTrains: this.autoRunTrains,
                respectSignals: this.respectSignals,
                interlockScript: this.interlockScript,
                templates: deepClone(this.templates),
                nodes: deepClone(this.nodes),
                blocks: deepClone(this.blocks),
                switches: deepClone(this.switches),
                routes: deepClone(this.routes),
                trains: deepClone(this.trains),
                signals: deepClone(this.signals),
                globalControls: deepClone(this.globalControls),
                globalTexts: deepClone(this.globalTexts),
                globalControlValues: deepClone(this.globalControlValues),
                windowLayout: deepClone(this.windowLayout),
                workspaces: deepClone(this.workspaces),
                activeWorkspaceId: this.activeWorkspaceId,
                activeSignalId: this.activeSignalId
            };
        }
    };

    window.NetworkState = NetworkState;
})(window);