(function(window) {
    'use strict';

    var CASCADE_SCRIPT = [
        '%% Signal Aspects',
        'group CautionLamps { YELLOW1, YELLOW2 };',
        'aspect DANGER { unset ALL; set RED; }',
        'aspect CAUTION { unset ALL; set YELLOW1; }',
        'aspect ATTENTION { unset ALL; set CautionLamps; }',
        'aspect PROCEED { unset ALL; set GREEN; }',
        '',
        '%% Automatic Block Cascade',
        'mainloop {',
        '    if EmergencyStop is 1 {',
        '        aspect DANGER;',
        '    } elif block next occupied {',
        '        aspect DANGER;',
        '    } elif next.aspect is DANGER {',
        '        aspect CAUTION;',
        '    } elif next.aspect is CAUTION {',
        '        aspect ATTENTION;',
        '    } else {',
        '        aspect PROCEED;',
        '    }',
        '}'
    ].join('\n');

    var JUNCTION_HOME_SCRIPT = [
        '%% Junction Home Signal (Custom Station Code)',
        'group CautionLamps { YELLOW1, YELLOW2 };',
        'aspect DANGER { unset ALL; set RED; }',
        'aspect CAUTION { unset ALL; set YELLOW1; }',
        'aspect ATTENTION { unset ALL; set CautionLamps; }',
        'aspect PROCEED { unset ALL; set GREEN; }',
        '',
        'mainloop {',
        '    if EmergencyStop is 1 OR block next occupied {',
        '        aspect DANGER;',
        '        unset FEATHERS;',
        '    } elif switch SW1 is REVERSE {',
        '        if next.aspect is DANGER {',
        '            aspect CAUTION;',
        '        } else {',
        '            aspect ATTENTION;',
        '        }',
        '        set FEATHER_L1;',
        '    } else {',
        '        unset FEATHERS;',
        '        if next.aspect is DANGER {',
        '            aspect CAUTION;',
        '        } elif next.aspect is CAUTION {',
        '            aspect ATTENTION;',
        '        } else {',
        '            aspect PROCEED;',
        '        }',
        '    }',
        '}'
    ].join('\n');

    var NetworkPresets = {
        templates: [
            {
                id: 'simple_signal',
                name: 'Signal Mode (Classic Studio)',
                mode: 'signal',
                description: 'Classic single-signal designer, editor, and control desk.'
            },
            {
                id: 'abs_corridor',
                name: 'Network: 4-Signal ABS Corridor',
                mode: 'network',
                description: 'Horizontal 4-block automatic corridor with train detection and cascade.',
                build: function() {
                    NetworkState.initTemplates();
                    NetworkState.registerTemplateFromPreset('abs_macls', 'ABS 4-Aspect Auto', Object.assign({}, window.PresetIndian, {
                        feathers: [], featherBase: { enabled: false }, controls: [], script: CASCADE_SCRIPT
                    }));
                    var s1 = NetworkState.createSignalFromTemplate({ id: 'S1', name: 'S1 Outer', templateId: 'abs_macls', useTemplateCode: true, blockId: 'B1', direction: 1, pos: 0.85 });
                    var s2 = NetworkState.createSignalFromTemplate({ id: 'S2', name: 'S2 Home', templateId: 'abs_macls', useTemplateCode: true, blockId: 'B2', direction: 1, pos: 0.85 });
                    var s3 = NetworkState.createSignalFromTemplate({ id: 'S3', name: 'S3 Starter', templateId: 'abs_macls', useTemplateCode: true, blockId: 'B3', direction: 1, pos: 0.85 });
                    var s4 = NetworkState.createSignalFromTemplate({ id: 'S4', name: 'S4 Advance', templateId: 'abs_macls', useTemplateCode: true, blockId: 'B4', direction: 1, pos: 0.85 });
                    return {
                        networkName: 'ABS 4-Block Corridor',
                        mapOrientation: 'horizontal',
                        autoRunTrains: true,
                        respectSignals: true,
                        nodes: [
                            { id: 'N1', x: 60, y: 120, label: 'West Entry' },
                            { id: 'N2', x: 240, y: 120, label: 'Jct 1' },
                            { id: 'N3', x: 420, y: 120, label: 'Jct 2' },
                            { id: 'N4', x: 600, y: 120, label: 'Jct 3' },
                            { id: 'N5', x: 780, y: 120, label: 'East Exit' }
                        ],
                        blocks: [
                            { id: 'B1', name: 'Block 1', fromNode: 'N1', toNode: 'N2', trackType: 'main' },
                            { id: 'B2', name: 'Block 2', fromNode: 'N2', toNode: 'N3', trackType: 'main' },
                            { id: 'B3', name: 'Block 3', fromNode: 'N3', toNode: 'N4', trackType: 'main' },
                            { id: 'B4', name: 'Block 4', fromNode: 'N4', toNode: 'N5', trackType: 'main' }
                        ],
                        switches: [],
                        routes: [],
                        trains: [
                            { id: 'EXP_101', name: 'EXP 101', blockId: 'B4', offset: 0.4, direction: 1, speed: 0.006, color: '#38bdf8' },
                            { id: 'FRT_204', name: 'FRT 204', blockId: 'B1', offset: 0.2, direction: 1, speed: 0.005, color: '#f59e0b' }
                        ],
                        signals: [s1, s2, s3, s4],
                        globalControls: [
                            { id: 'EmergencyStop', type: 'switch', label: 'All Stop', states: ['RUN', 'STOP'], defaultValue: 0, x: 20, y: 20 }
                        ],
                        interlockScript: [
                            '%% Common Network Interlock',
                            'mainloop {',
                            '    if EmergencyStop is 1 {',
                            '        S1.aspect DANGER;',
                            '        S2.aspect DANGER;',
                            '        S3.aspect DANGER;',
                            '        S4.aspect DANGER;',
                            '    }',
                            '}'
                        ].join('\n'),
                        windowLayout: [
                            { id: 'win_map', type: 'trackmap', title: 'Track Layout Map', x: 0, y: 0, w: 66, h: 48 },
                            { id: 'win_desk', type: 'controldesk', title: 'Station Control Desk', target: 'global', x: 0, y: 48, w: 66, h: 52 },
                            { id: 'win_sig_1', type: 'signalview', title: 'Signal View (Active)', target: 'active', x: 66, y: 0, w: 34, h: 52 },
                            { id: 'win_net', type: 'networkmanager', title: 'Network & Signals', x: 66, y: 52, w: 34, h: 48 }
                        ]
                    };
                }
            },
            {
                id: 'station_junction',
                name: 'Network: Station Junction & Loop',
                mode: 'network',
                description: 'Mainline + diverging platform loop with switches, feathers, and interlock.',
                build: function() {
                    NetworkState.initTemplates();
                    NetworkState.registerTemplateFromPreset('abs_macls', 'ABS 4-Aspect Auto', Object.assign({}, window.PresetIndian, {
                        feathers: [], featherBase: { enabled: false }, controls: [], script: CASCADE_SCRIPT
                    }));
                    var sHome = NetworkState.createSignalFromTemplate({
                        id: 'HOME_1', name: 'Home Junction', templateId: 'indian',
                        useTemplateCode: false, blockId: 'B1', direction: 1, pos: 0.85, controls: [], script: JUNCTION_HOME_SCRIPT
                    });
                    var sMain = NetworkState.createSignalFromTemplate({
                        id: 'MAIN_ST', name: 'Main Starter', templateId: 'abs_macls',
                        useTemplateCode: true, blockId: 'B2', direction: 1, pos: 0.85
                    });
                    var sLoop = NetworkState.createSignalFromTemplate({
                        id: 'LOOP_ST', name: 'Loop Starter', templateId: 'abs_macls',
                        useTemplateCode: true, blockId: 'B3', direction: 1, pos: 0.85
                    });
                    var sExit = NetworkState.createSignalFromTemplate({
                        id: 'ADV_1', name: 'Advance Starter', templateId: 'abs_macls',
                        useTemplateCode: true, blockId: 'B4', direction: 1, pos: 0.85
                    });
                    return {
                        networkName: 'Central Station Junction',
                        mapOrientation: 'horizontal',
                        autoRunTrains: false,
                        respectSignals: true,
                        nodes: [
                            { id: 'N1', x: 60, y: 110, label: 'Approach' },
                            { id: 'N2', x: 240, y: 110, label: 'Facing SW1' },
                            { id: 'N3', x: 520, y: 110, label: 'Trailing SW2' },
                            { id: 'N4', x: 740, y: 110, label: 'Departure' },
                            { id: 'N5', x: 310, y: 210, label: 'Plat 2 In' },
                            { id: 'N6', x: 460, y: 210, label: 'Plat 2 Out' }
                        ],
                        blocks: [
                            { id: 'B1', name: 'Approach', fromNode: 'N1', toNode: 'N2', trackType: 'main' },
                            { id: 'B2', name: 'Plat 1 (Main)', fromNode: 'N2', toNode: 'N3', trackType: 'platform' },
                            { id: 'B3', name: 'Plat 2 (Loop)', fromNode: 'N2', toNode: 'N3', trackType: 'branch' },
                            { id: 'B4', name: 'Exit Line', fromNode: 'N3', toNode: 'N4', trackType: 'main' }
                        ],
                        switches: [
                            { id: 'SW1', name: 'Facing SW1', nodeId: 'N2', entryBlock: 'B1', normalBlock: 'B2', reverseBlock: 'B3', position: 'NORMAL', locked: false },
                            { id: 'SW2', name: 'Trailing SW2', nodeId: 'N3', entryBlock: 'B4', normalBlock: 'B2', reverseBlock: 'B3', position: 'NORMAL', locked: false }
                        ],
                        routes: [
                            { id: 'MAIN_ROUTE', name: 'Main Through', switches: { SW1: 'NORMAL', SW2: 'NORMAL' }, blocks: ['B2', 'B4'], active: true },
                            { id: 'LOOP_ROUTE', name: 'Loop Platform 2', switches: { SW1: 'REVERSE', SW2: 'REVERSE' }, blocks: ['B3', 'B4'], active: false }
                        ],
                        trains: [
                            { id: 'PASS_12', name: 'PASS 12', blockId: 'B1', offset: 0.35, direction: 1, speed: 0.007, color: '#38bdf8' }
                        ],
                        signals: [sHome, sMain, sLoop, sExit],
                        globalControls: [
                            { id: 'RouteKnob', type: 'knob', label: 'Station Route', states: ['MAIN', 'LOOP'], mode: 'half', defaultValue: 0, x: 20, y: 20 },
                            { id: 'EmergencyStop', type: 'switch', label: 'Station Stop', states: ['RUN', 'STOP'], defaultValue: 0, x: 200, y: 20 },
                            { id: 'MainHoldLed', type: 'led', label: 'Main Clear', colorKey: 'green', x: 340, y: 20 },
                            { id: 'LoopLed', type: 'led', label: 'Loop Set', colorKey: 'yellow', x: 440, y: 20 }
                        ],
                        interlockScript: [
                            '%% Station Master Interlocking',
                            'mainloop {',
                            '    if RouteKnob is LOOP {',
                            '        SW1 = REVERSE;',
                            '        SW2 = REVERSE;',
                            '        set LoopLed;',
                            '        unset MainHoldLed;',
                            '        MAIN_ST.aspect DANGER;',
                            '    } else {',
                            '        SW1 = NORMAL;',
                            '        SW2 = NORMAL;',
                            '        set MainHoldLed;',
                            '        unset LoopLed;',
                            '        LOOP_ST.aspect DANGER;',
                            '    }',
                            '',
                            '    if EmergencyStop is 1 {',
                            '        HOME_1.aspect DANGER;',
                            '        MAIN_ST.aspect DANGER;',
                            '        LOOP_ST.aspect DANGER;',
                            '    }',
                            '}'
                        ].join('\n'),
                        windowLayout: [
                            { id: 'win_map', type: 'trackmap', title: 'Station VDU Map', x: 0, y: 0, w: 62, h: 46 },
                            { id: 'win_desk', type: 'controldesk', title: 'Station Control Desk', target: 'global', x: 0, y: 46, w: 62, h: 54 },
                            { id: 'win_sig_home', type: 'signalview', title: 'HOME_1 View', target: 'HOME_1', x: 62, y: 0, w: 19, h: 52 },
                            { id: 'win_sig_act', type: 'signalview', title: 'Active Signal', target: 'active', x: 81, y: 0, w: 19, h: 52 },
                            { id: 'win_interlock', type: 'interlockeditor', title: 'Interlock Code', x: 62, y: 52, w: 38, h: 48 }
                        ]
                    };
                }
            },
            {
                id: 'vertical_metro',
                name: 'Network: Vertical Metro Corridor',
                mode: 'network',
                description: 'Vertical track map layout with British 4-Aspect signals and dual desks.',
                build: function() {
                    NetworkState.initTemplates();
                    var base = this.buildVerticalData();
                    return base;
                },
                buildVerticalData: function() {
                    NetworkState.registerTemplateFromPreset('metro_uk', 'UK 4-Aspect Auto', Object.assign({}, window.PresetBritish, {
                        controls: [], script: CASCADE_SCRIPT
                    }));
                    var m1 = NetworkState.createSignalFromTemplate({ id: 'M1', name: 'M1 North', templateId: 'metro_uk', useTemplateCode: true, blockId: 'B1', direction: 1, pos: 0.85 });
                    var m2 = NetworkState.createSignalFromTemplate({ id: 'M2', name: 'M2 Central', templateId: 'metro_uk', useTemplateCode: true, blockId: 'B2', direction: 1, pos: 0.85 });
                    var m3 = NetworkState.createSignalFromTemplate({ id: 'M3', name: 'M3 South', templateId: 'metro_uk', useTemplateCode: true, blockId: 'B3', direction: 1, pos: 0.85 });
                    return {
                        networkName: 'Metro Vertical Line',
                        mapOrientation: 'vertical',
                        autoRunTrains: true,
                        respectSignals: true,
                        nodes: [
                            { id: 'N1', x: 60, y: 120, label: 'North' },
                            { id: 'N2', x: 240, y: 120, label: 'Mid' },
                            { id: 'N3', x: 420, y: 120, label: 'Hub' },
                            { id: 'N4', x: 600, y: 120, label: 'South' }
                        ],
                        blocks: [
                            { id: 'B1', name: 'North Sec', fromNode: 'N1', toNode: 'N2', trackType: 'main' },
                            { id: 'B2', name: 'Central Sec', fromNode: 'N2', toNode: 'N3', trackType: 'platform' },
                            { id: 'B3', name: 'South Sec', fromNode: 'N3', toNode: 'N4', trackType: 'main' }
                        ],
                        switches: [],
                        routes: [],
                        trains: [
                            { id: 'MTR_01', name: 'METRO 01', blockId: 'B2', offset: 0.5, direction: 1, speed: 0.007, color: '#10b981' }
                        ],
                        signals: [m1, m2, m3],
                        globalControls: [
                            { id: 'EmergencyStop', type: 'switch', label: 'Line Hold', states: ['RUN', 'HOLD'], defaultValue: 0, x: 20, y: 20 }
                        ],
                        interlockScript: '%% Metro Interlock\nmainloop {\n    if EmergencyStop is 1 {\n        M1.aspect DANGER;\n        M2.aspect DANGER;\n        M3.aspect DANGER;\n    }\n}',
                        windowLayout: [
                            { id: 'win_map', type: 'trackmap', title: 'Vertical Line Map', x: 0, y: 0, w: 34, h: 100 },
                            { id: 'win_sig', type: 'signalview', title: 'Active Signal', target: 'active', x: 34, y: 0, w: 33, h: 55 },
                            { id: 'win_desk', type: 'controldesk', title: 'Metro Desk', target: 'global', x: 34, y: 55, w: 66, h: 45 },
                            { id: 'win_net', type: 'networkmanager', title: 'Network & Trains', x: 67, y: 0, w: 33, h: 55 }
                        ]
                    };
                }
            }
        ],

        getTemplateMeta: function(id) {
            for (var i = 0; i < this.templates.length; i++) {
                if (this.templates[i].id === id) return this.templates[i];
            }
            return null;
        },

        applyLayoutTemplate: function(id) {
            var meta = this.getTemplateMeta(id);
            if (!meta) return false;
            NetworkState.activeLayoutTemplate = id;
            if (meta.mode === 'signal') {
                NetworkState.mode = 'signal';
                SignalEvents.emit('network:modeChanged', 'signal');
                return true;
            }
            NetworkState.mode = 'network';
            var netData = meta.build();
            NetworkState.loadNetwork(netData);
            if (window.NetworkRuntime) NetworkRuntime.compileAll();
            SignalEvents.emit('network:modeChanged', 'network');
            return true;
        }
    };

    window.NetworkPresets = NetworkPresets;
})(window);