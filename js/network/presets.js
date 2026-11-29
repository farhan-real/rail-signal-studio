(function(window) {
    'use strict';

    var STD_CONTROLS = [
        { id: 'ModeLever', type: 'lever', label: 'Auto / Man', color: '#2e68f8', states: ['AUTO', 'MANUAL'], positions: 2, defaultValue: 0, x: 20, y: 20 },
        { id: 'SignalLever', type: 'lever', label: 'Aspect', color: '#d92525', states: ['STOP', 'CAUT', 'ATTN', 'PROC'], positions: 4, defaultValue: 0, x: 160, y: 20 }
    ];

    var CASCADE_SCRIPT = [
        '%% Signal Aspects',
        'group CautionLamps { YELLOW1, YELLOW2 };',
        'aspect DANGER { unset ALL; set RED; train stop; train maxspeed 0; }',
        'aspect CAUTION { unset ALL; set YELLOW1; train move; train maxspeed 45; }',
        'aspect ATTENTION { unset ALL; set CautionLamps; train move; train maxspeed 75; }',
        'aspect PROCEED { unset ALL; set GREEN; train move; train maxspeed 130; }',
        '',
        '%% Manual / Automatic Control',
        'mainloop {',
        '    if EmergencyStop is 1 {',
        '        aspect DANGER;',
        '    } elif ModeLever is MANUAL {',
        '        if SignalLever is 0 { aspect DANGER; }',
        '        elif SignalLever is 1 { aspect CAUTION; }',
        '        elif SignalLever is 2 { aspect ATTENTION; }',
        '        else { aspect PROCEED; }',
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
        '%% Junction Home Signal',
        'group CautionLamps { YELLOW1, YELLOW2 };',
        'aspect DANGER { unset ALL; set RED; train stop; train maxspeed 0; }',
        'aspect CAUTION { unset ALL; set YELLOW1; train move; train maxspeed 40; }',
        'aspect ATTENTION { unset ALL; set CautionLamps; train move; train maxspeed 60; }',
        'aspect PROCEED { unset ALL; set GREEN; train move; train maxspeed 110; }',
        '',
        'mainloop {',
        '    if EmergencyStop is 1 {',
        '        aspect DANGER; unset FEATHERS;',
        '    } elif ModeLever is MANUAL {',
        '        if SignalLever is 0 { aspect DANGER; unset FEATHERS; }',
        '        elif SignalLever is 1 { aspect CAUTION; }',
        '        elif SignalLever is 2 { aspect ATTENTION; }',
        '        else { aspect PROCEED; }',
        '    } elif block next occupied {',
        '        aspect DANGER; unset FEATHERS;',
        '    } elif switch SW1 is REVERSE {',
        '        if next.aspect is DANGER { aspect CAUTION; } else { aspect ATTENTION; }',
        '        set FEATHER_L1; train maxspeed 35;',
        '    } else {',
        '        unset FEATHERS;',
        '        if next.aspect is DANGER { aspect CAUTION; }',
        '        elif next.aspect is CAUTION { aspect ATTENTION; }',
        '        else { aspect PROCEED; }',
        '    }',
        '}'
    ].join('\n');

    var NetworkPresets = {
        templates: [
            {
                id: 'active',
                name: 'Active (Autosaved Layout)',
                mode: 'network',
                description: 'Restores your current autosaved network layout.'
            },
            {
                id: 'simple_signal',
                name: 'Classic Signal Mode',
                mode: 'signal',
                description: 'Single-signal designer, editor, and control desk.'
            },
            {
                id: 'abs_corridor',
                name: 'ABS 4-Block Corridor',
                mode: 'network',
                description: '4-block automatic mainline with per-signal Auto/Manual levers.',
                build: function() {
                    NetworkState.initTemplates();
                    NetworkState.registerTemplateFromPreset('abs_macls', 'ABS 4-Aspect Auto', Object.assign({}, window.PresetIndian, {
                        feathers: [], featherBase: { enabled: false }, controls: STD_CONTROLS, script: CASCADE_SCRIPT
                    }));
                    return {
                        networkName: 'ABS 4-Block Corridor',
                        mapOrientation: 'horizontal',
                        nodes: [
                            { id: 'N1', x: 60, y: 120 }, { id: 'N2', x: 240, y: 120 },
                            { id: 'N3', x: 420, y: 120 }, { id: 'N4', x: 600, y: 120 }, { id: 'N5', x: 780, y: 120 }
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
                            { id: 'EXP_101', name: 'EXP 101', blockId: 'B4', offset: 0.45, direction: 1, maxSpeed: 120, color: '#38bdf8' },
                            { id: 'FRT_204', name: 'FRT 204', blockId: 'B1', offset: 0.25, direction: 1, maxSpeed: 75, color: '#f59e0b' }
                        ],
                        signals: [
                            NetworkState.createSignalFromTemplate({ id: 'S1', name: 'S1 Outer', templateId: 'abs_macls', blockId: 'B1', direction: 1, pos: 0.85 }),
                            NetworkState.createSignalFromTemplate({ id: 'S2', name: 'S2 Home', templateId: 'abs_macls', blockId: 'B2', direction: 1, pos: 0.85 }),
                            NetworkState.createSignalFromTemplate({ id: 'S3', name: 'S3 Starter', templateId: 'abs_macls', blockId: 'B3', direction: 1, pos: 0.85 }),
                            NetworkState.createSignalFromTemplate({ id: 'S4', name: 'S4 Advance', templateId: 'abs_macls', blockId: 'B4', direction: 1, pos: 0.85 })
                        ],
                        globalControls: [
                            { id: 'EmergencyStop', type: 'switch', label: 'All Stop', states: ['RUN', 'STOP'], defaultValue: 0, x: 20, y: 20 }
                        ],
                        interlockScript: '%% Common Interlock\nmainloop {\n    if EmergencyStop is 1 {\n        S1.aspect DANGER; S2.aspect DANGER; S3.aspect DANGER; S4.aspect DANGER;\n    }\n}',
                        workspaces: [
                            {
                                id: 'ws_1', name: 'Dispatch',
                                windows: [
                                    { id: 'win_map', type: 'trackmap', title: 'Track Layout Map', x: 0, y: 0, w: 64, h: 56 },
                                    { id: 'win_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 64, y: 0, w: 36, h: 56 },
                                    { id: 'win_desk_g', type: 'controldesk', title: 'Global Interlock Desk', target: 'global', x: 0, y: 56, w: 34, h: 44 },
                                    { id: 'win_desk_s', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 34, y: 56, w: 66, h: 44 }
                                ]
                            },
                            {
                                id: 'ws_2', name: 'Network',
                                windows: [
                                    { id: 'win_net_map', type: 'trackmap', title: 'Track Layout Map', x: 0, y: 0, w: 56, h: 100 },
                                    { id: 'win_net', type: 'networkmanager', title: 'Network & Signals', x: 56, y: 0, w: 44, h: 100 }
                                ]
                            },
                            {
                                id: 'ws_3', name: 'Logic',
                                windows: [
                                    { id: 'win_c_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 0, y: 0, w: 30, h: 56 },
                                    { id: 'win_c_desk', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 0, y: 56, w: 30, h: 44 },
                                    { id: 'win_c_ed', type: 'scripteditor', title: 'Signal Script Editor', x: 30, y: 0, w: 40, h: 100 },
                                    { id: 'win_c_int', type: 'interlockeditor', title: 'Interlock Script Editor', x: 70, y: 0, w: 30, h: 100 }
                                ]
                            },
                            {
                                id: 'ws_4', name: 'Designer',
                                windows: [
                                    { id: 'win_b_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 0, y: 0, w: 36, h: 56 },
                                    { id: 'win_b_desk', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 0, y: 56, w: 36, h: 44 },
                                    { id: 'win_b_cr', type: 'creator', title: 'Signal Creator', x: 36, y: 0, w: 64, h: 100 }
                                ]
                            }
                        ]
                    };
                }
            },
            {
                id: 'station_junction',
                name: 'Station Junction & Loop',
                mode: 'network',
                description: 'Mainline + straight loop platform with 45-deg turnouts and interlock.',
                build: function() {
                    NetworkState.initTemplates();
                    NetworkState.registerTemplateFromPreset('abs_macls', 'ABS 4-Aspect Auto', Object.assign({}, window.PresetIndian, {
                        feathers: [], featherBase: { enabled: false }, controls: STD_CONTROLS, script: CASCADE_SCRIPT
                    }));
                    return {
                        networkName: 'Central Station Junction',
                        mapOrientation: 'horizontal',
                        nodes: [
                            { id: 'N1', x: 60, y: 110 }, { id: 'N2', x: 240, y: 110 },
                            { id: 'N3', x: 520, y: 110 }, { id: 'N4', x: 740, y: 110 }
                        ],
                        blocks: [
                            { id: 'B1', name: 'Approach', fromNode: 'N1', toNode: 'N2', trackType: 'main' },
                            { id: 'B2', name: 'Plat 1 (Main)', fromNode: 'N2', toNode: 'N3', trackType: 'platform' },
                            { id: 'B3', name: 'Plat 2 (Loop)', fromNode: 'N2', toNode: 'N3', trackType: 'branch', laneOffset: 72 },
                            { id: 'B4', name: 'Exit Line', fromNode: 'N3', toNode: 'N4', trackType: 'main' }
                        ],
                        switches: [
                            { id: 'SW1', name: 'Facing SW1', nodeId: 'N2', entryBlock: 'B1', normalBlock: 'B2', reverseBlock: 'B3', position: 'NORMAL' },
                            { id: 'SW2', name: 'Trailing SW2', nodeId: 'N3', entryBlock: 'B4', normalBlock: 'B2', reverseBlock: 'B3', position: 'NORMAL' }
                        ],
                        routes: [
                            { id: 'MAIN_ROUTE', name: 'Main Through', switches: { SW1: 'NORMAL', SW2: 'NORMAL' }, blocks: ['B2', 'B4'], active: false },
                            { id: 'LOOP_ROUTE', name: 'Loop Platform 2', switches: { SW1: 'REVERSE', SW2: 'REVERSE' }, blocks: ['B3', 'B4'], active: false }
                        ],
                        trains: [
                            { id: 'PASS_12', name: 'PASS 12', blockId: 'B1', offset: 0.30, direction: 1, maxSpeed: 80, color: '#38bdf8' }
                        ],
                        signals: [
                            NetworkState.createSignalFromTemplate({ id: 'HOME_1', name: 'Home Junction', templateId: 'indian', useTemplateCode: false, blockId: 'B1', direction: 1, pos: 0.85, controls: STD_CONTROLS, script: JUNCTION_HOME_SCRIPT }),
                            NetworkState.createSignalFromTemplate({ id: 'MAIN_ST', name: 'Main Starter', templateId: 'abs_macls', blockId: 'B2', direction: 1, pos: 0.85 }),
                            NetworkState.createSignalFromTemplate({ id: 'LOOP_ST', name: 'Loop Starter', templateId: 'abs_macls', blockId: 'B3', direction: 1, pos: 0.85 }),
                            NetworkState.createSignalFromTemplate({ id: 'ADV_1', name: 'Advance Starter', templateId: 'abs_macls', blockId: 'B4', direction: 1, pos: 0.85 })
                        ],
                        globalControls: [
                            { id: 'SW1', type: 'lever', label: 'SW1 Facing', color: '#f0a316', states: ['NORM', 'REV'], positions: 2, defaultValue: 0, x: 20, y: 20 },
                            { id: 'SW2', type: 'lever', label: 'SW2 Trailing', color: '#f0a316', states: ['NORM', 'REV'], positions: 2, defaultValue: 0, x: 160, y: 20 },
                            { id: 'EmergencyStop', type: 'switch', label: 'Station Stop', states: ['RUN', 'STOP'], defaultValue: 0, x: 20, y: 180 },
                            { id: 'MainHoldLed', type: 'led', label: 'Main Lined', colorKey: 'green', x: 140, y: 180 },
                            { id: 'LoopLed', type: 'led', label: 'Loop Lined', colorKey: 'yellow', x: 260, y: 180 }
                        ],
                        interlockScript: '%% Individual Switch & Safety Interlocking\nmainloop {\n    if switch SW1 is NORMAL AND switch SW2 is NORMAL {\n        set MainHoldLed; unset LoopLed;\n    } elif switch SW1 is REVERSE AND switch SW2 is REVERSE {\n        set LoopLed; unset MainHoldLed;\n    } else {\n        unset MainHoldLed; unset LoopLed;\n    }\n    if EmergencyStop is 1 {\n        HOME_1.aspect DANGER; MAIN_ST.aspect DANGER; LOOP_ST.aspect DANGER; ADV_1.aspect DANGER;\n    }\n}',
                        workspaces: [
                            {
                                id: 'ws_1', name: 'Dispatch',
                                windows: [
                                    { id: 'win_map', type: 'trackmap', title: 'Station VDU Map', x: 0, y: 0, w: 64, h: 54 },
                                    { id: 'win_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 64, y: 0, w: 36, h: 54 },
                                    { id: 'win_desk_g', type: 'controldesk', title: 'Station Control Desk', target: 'global', x: 0, y: 54, w: 46, h: 46 },
                                    { id: 'win_desk_a', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 46, y: 54, w: 54, h: 46 }
                                ]
                            },
                            {
                                id: 'ws_2', name: 'Network',
                                windows: [
                                    { id: 'win_net_map', type: 'trackmap', title: 'Station VDU Map', x: 0, y: 0, w: 56, h: 100 },
                                    { id: 'win_net', type: 'networkmanager', title: 'Network & Signals', x: 56, y: 0, w: 44, h: 100 }
                                ]
                            },
                            {
                                id: 'ws_3', name: 'Logic',
                                windows: [
                                    { id: 'win_c_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 0, y: 0, w: 30, h: 56 },
                                    { id: 'win_c_desk', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 0, y: 56, w: 30, h: 44 },
                                    { id: 'win_c_ed', type: 'scripteditor', title: 'Signal Script Editor', x: 30, y: 0, w: 40, h: 100 },
                                    { id: 'win_c_int', type: 'interlockeditor', title: 'Interlock Script Editor', x: 70, y: 0, w: 30, h: 100 }
                                ]
                            },
                            {
                                id: 'ws_4', name: 'Designer',
                                windows: [
                                    { id: 'win_b_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 0, y: 0, w: 36, h: 56 },
                                    { id: 'win_b_desk', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 0, y: 56, w: 36, h: 44 },
                                    { id: 'win_b_cr', type: 'creator', title: 'Signal Creator', x: 36, y: 0, w: 64, h: 100 }
                                ]
                            }
                        ]
                    };
                }
            },
            {
                id: 'german_ks_mainline',
                name: 'German DB Ks & H/V Junction',
                mode: 'network',
                description: 'German Ks multi-section + H/V multi-lamp junction with siding & speed control.',
                build: function() {
                    NetworkState.initTemplates();
                    var ksAuto = Object.assign({}, window.PresetGermanKs);
                    ksAuto.controls = JSON.parse(JSON.stringify(window.PresetGermanKs.controls));
                    ksAuto.controls[0].defaultValue = 0;
                    NetworkState.registerTemplateFromPreset('german_ks_auto', 'German Ks (Auto)', ksAuto);
                    var hvAuto = Object.assign({}, window.PresetGermanHV);
                    hvAuto.controls = JSON.parse(JSON.stringify(window.PresetGermanHV.controls));
                    hvAuto.controls[0].defaultValue = 0;
                    NetworkState.registerTemplateFromPreset('german_hv_auto', 'German H/V (Auto)', hvAuto);
                    return {
                        networkName: 'Bahnhof Nord (DB Ks / H/V)',
                        mapOrientation: 'horizontal',
                        nodes: [
                            { id: 'N1', x: 60, y: 120 }, { id: 'N2', x: 250, y: 120 },
                            { id: 'N3', x: 540, y: 120 }, { id: 'N4', x: 750, y: 120 }
                        ],
                        blocks: [
                            { id: 'B1', name: 'Einfahrt', fromNode: 'N1', toNode: 'N2', trackType: 'main' },
                            { id: 'B2', name: 'Gleis 1 (Haupt)', fromNode: 'N2', toNode: 'N3', trackType: 'platform' },
                            { id: 'B3', name: 'Gleis 2 (Nebengleis)', fromNode: 'N2', toNode: 'N3', trackType: 'branch', laneOffset: 76 },
                            { id: 'B4', name: 'Ausfahrt', fromNode: 'N3', toNode: 'N4', trackType: 'main' }
                        ],
                        switches: [
                            { id: 'W1', name: 'Weiche 1', nodeId: 'N2', entryBlock: 'B1', normalBlock: 'B2', reverseBlock: 'B3', position: 'NORMAL' },
                            { id: 'W2', name: 'Weiche 2', nodeId: 'N3', entryBlock: 'B4', normalBlock: 'B2', reverseBlock: 'B3', position: 'NORMAL' }
                        ],
                        routes: [],
                        trains: [
                            { id: 'ICE_502', name: 'ICE 502', blockId: 'B1', offset: 0.28, direction: 1, maxSpeed: 160, color: '#e2e8f0' }
                        ],
                        signals: [
                            NetworkState.createSignalFromTemplate({ id: 'ESIG_A', name: 'Esig A (Ks)', templateId: 'german_ks_auto', blockId: 'B1', direction: 1, pos: 0.85 }),
                            NetworkState.createSignalFromTemplate({ id: 'ASIG_N1', name: 'Asig N1 (H/V)', templateId: 'german_hv_auto', blockId: 'B2', direction: 1, pos: 0.85 }),
                            NetworkState.createSignalFromTemplate({ id: 'ASIG_N2', name: 'Asig N2 (H/V)', templateId: 'german_hv_auto', blockId: 'B3', direction: 1, pos: 0.85 }),
                            NetworkState.createSignalFromTemplate({ id: 'BKSIG_4', name: 'Bksig 4 (Ks)', templateId: 'german_ks_auto', blockId: 'B4', direction: 1, pos: 0.85 })
                        ],
                        globalControls: [
                            { id: 'W1', type: 'lever', label: 'Weiche W1', color: '#f0a316', states: ['GL 1', 'GL 2'], positions: 2, defaultValue: 0, x: 20, y: 20 },
                            { id: 'W2', type: 'lever', label: 'Weiche W2', color: '#f0a316', states: ['GL 1', 'GL 2'], positions: 2, defaultValue: 0, x: 160, y: 20 },
                            { id: 'EmergencyStop', type: 'switch', label: 'Nothalt', states: ['FREI', 'HALT'], defaultValue: 0, x: 20, y: 180 }
                        ],
                        interlockScript: '%% Stellwerk (Individual Weichen Interlock)\nmainloop {\n    if EmergencyStop is 1 {\n        ESIG_A.aspect DANGER; ASIG_N1.aspect DANGER; ASIG_N2.aspect DANGER; BKSIG_4.aspect DANGER;\n    }\n}',
                        workspaces: [
                            {
                                id: 'ws_1', name: 'Dispatch',
                                windows: [
                                    { id: 'win_map', type: 'trackmap', title: 'ESTW Track Map', x: 0, y: 0, w: 64, h: 54 },
                                    { id: 'win_sig', type: 'signalview', title: 'Signal Preview', target: 'active', x: 64, y: 0, w: 36, h: 54 },
                                    { id: 'win_desk_g', type: 'controldesk', title: 'Stellwerk Desk', target: 'global', x: 0, y: 54, w: 46, h: 46 },
                                    { id: 'win_desk_a', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 46, y: 54, w: 54, h: 46 }
                                ]
                            },
                            {
                                id: 'ws_2', name: 'Network',
                                windows: [
                                    { id: 'win_net_map', type: 'trackmap', title: 'ESTW Track Map', x: 0, y: 0, w: 56, h: 100 },
                                    { id: 'win_net', type: 'networkmanager', title: 'Network & Signals', x: 56, y: 0, w: 44, h: 100 }
                                ]
                            },
                            {
                                id: 'ws_3', name: 'Logic',
                                windows: [
                                    { id: 'win_c_sig', type: 'signalview', title: 'Signal Preview', target: 'active', x: 0, y: 0, w: 30, h: 56 },
                                    { id: 'win_c_desk', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 0, y: 56, w: 30, h: 44 },
                                    { id: 'win_c_ed', type: 'scripteditor', title: 'Signal Script Editor', x: 30, y: 0, w: 40, h: 100 },
                                    { id: 'win_c_int', type: 'interlockeditor', title: 'Interlock Script Editor', x: 70, y: 0, w: 30, h: 100 }
                                ]
                            },
                            {
                                id: 'ws_4', name: 'Designer',
                                windows: [
                                    { id: 'win_b_sig', type: 'signalview', title: 'Signal Preview', target: 'active', x: 0, y: 0, w: 36, h: 56 },
                                    { id: 'win_b_desk', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 0, y: 56, w: 36, h: 44 },
                                    { id: 'win_b_cr', type: 'creator', title: 'Signal Creator', x: 36, y: 0, w: 64, h: 100 }
                                ]
                            }
                        ]
                    };
                }
            },
            {
                id: 'terminal_station',
                name: 'Terminal Station (3 Platforms)',
                mode: 'network',
                description: 'Approach splitting into 3 straight terminal platforms with shunt dwarf.',
                build: function() {
                    NetworkState.initTemplates();
                    NetworkState.registerTemplateFromPreset('abs_macls', 'ABS 4-Aspect Auto', Object.assign({}, window.PresetIndian, {
                        feathers: [], featherBase: { enabled: false }, controls: STD_CONTROLS, script: CASCADE_SCRIPT
                    }));
                    var autoDwarfScript = [
                        'group ShuntClear { PROCEED_W1, PROCEED_W2 };',
                        'aspect DANGER { unset ALL; set STOP_RED; set STOP_WHITE; train stop; train maxspeed 0; }',
                        'aspect PROCEED { unset ALL; set ShuntClear; train move; train maxspeed 25; }',
                        'mainloop {',
                        '    if EmergencyStop is 1 { aspect DANGER; }',
                        '    elif ModeLever is MANUAL {',
                        '        if SignalLever is 0 { aspect DANGER; } else { aspect PROCEED; }',
                        '    } elif block next occupied { aspect DANGER; }',
                        '    else { aspect PROCEED; }',
                        '}'
                    ].join('\n');
                    NetworkState.registerTemplateFromPreset('dwarf_auto', 'Shunt Dwarf (Auto)', Object.assign({}, window.PresetDwarf, {
                        controls: [
                            { id: 'ModeLever', type: 'lever', label: 'Auto / Man', color: '#2e68f8', states: ['AUTO', 'MANUAL'], positions: 2, defaultValue: 0, x: 20, y: 20 },
                            { id: 'SignalLever', type: 'lever', label: 'Shunt', color: '#d92525', states: ['STOP', 'SHUNT'], positions: 2, defaultValue: 0, x: 160, y: 20 }
                        ],
                        script: autoDwarfScript
                    }));
                    return {
                        networkName: 'Grand Terminal Station',
                        mapOrientation: 'horizontal',
                        nodes: [
                            { id: 'N1', x: 60, y: 120 }, { id: 'N2', x: 240, y: 120 },
                            { id: 'N3', x: 420, y: 120 }, { id: 'N4', x: 680, y: 120 },
                            { id: 'N5', x: 680, y: 190 }, { id: 'N6', x: 680, y: 260 }
                        ],
                        blocks: [
                            { id: 'B_APP', name: 'Approach', fromNode: 'N1', toNode: 'N2', trackType: 'main' },
                            { id: 'B_THROAT', name: 'Throat', fromNode: 'N2', toNode: 'N3', trackType: 'main' },
                            { id: 'P1', name: 'Platform 1', fromNode: 'N3', toNode: 'N4', trackType: 'platform' },
                            { id: 'P2', name: 'Platform 2', fromNode: 'N3', toNode: 'N5', trackType: 'branch' },
                            { id: 'P3', name: 'Platform 3', fromNode: 'N2', toNode: 'N6', trackType: 'branch' }
                        ],
                        switches: [
                            { id: 'SW1', name: 'Outer Split', nodeId: 'N2', entryBlock: 'B_APP', normalBlock: 'B_THROAT', reverseBlock: 'P3', position: 'NORMAL' },
                            { id: 'SW2', name: 'Inner Split', nodeId: 'N3', entryBlock: 'B_THROAT', normalBlock: 'P1', reverseBlock: 'P2', position: 'NORMAL' }
                        ],
                        routes: [],
                        trains: [
                            { id: 'IC_88', name: 'IC 88', blockId: 'B_APP', offset: 0.3, direction: 1, maxSpeed: 60, color: '#38bdf8' }
                        ],
                        signals: [
                            NetworkState.createSignalFromTemplate({ id: 'TERM_IN', name: 'Terminal Home', templateId: 'indian', useTemplateCode: false, blockId: 'B_APP', direction: 1, pos: 0.85, controls: STD_CONTROLS, script: JUNCTION_HOME_SCRIPT }),
                            NetworkState.createSignalFromTemplate({ id: 'SHUNT_T', name: 'Throat Shunt', templateId: 'dwarf_auto', blockId: 'B_THROAT', direction: 1, pos: 0.78 }),
                            NetworkState.createSignalFromTemplate({ id: 'P1_BUF', name: 'Plat 1 Stop', templateId: 'dwarf_auto', blockId: 'P1', direction: 1, pos: 0.88 }),
                            NetworkState.createSignalFromTemplate({ id: 'P2_BUF', name: 'Plat 2 Stop', templateId: 'dwarf_auto', blockId: 'P2', direction: 1, pos: 0.88 })
                        ],
                        globalControls: [
                            { id: 'SW1', type: 'lever', label: 'SW1 Outer', color: '#f0a316', states: ['THROAT', 'PLAT 3'], positions: 2, defaultValue: 0, x: 20, y: 20 },
                            { id: 'SW2', type: 'lever', label: 'SW2 Inner', color: '#f0a316', states: ['PLAT 1', 'PLAT 2'], positions: 2, defaultValue: 0, x: 160, y: 20 },
                            { id: 'EmergencyStop', type: 'switch', label: 'All Stop', states: ['RUN', 'STOP'], defaultValue: 0, x: 20, y: 180 }
                        ],
                        interlockScript: '%% Terminal Throat Interlock\nmainloop {\n    if switch SW1 is REVERSE { SHUNT_T.aspect DANGER; P1_BUF.aspect DANGER; P2_BUF.aspect DANGER; }\n    if EmergencyStop is 1 { TERM_IN.aspect DANGER; SHUNT_T.aspect DANGER; }\n}',
                        workspaces: [
                            {
                                id: 'ws_1', name: 'Dispatch',
                                windows: [
                                    { id: 'win_map', type: 'trackmap', title: 'Terminal VDU Map', x: 0, y: 0, w: 64, h: 56 },
                                    { id: 'win_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 64, y: 0, w: 36, h: 56 },
                                    { id: 'win_desk_g', type: 'controldesk', title: 'Station Panel', target: 'global', x: 0, y: 56, w: 46, h: 44 },
                                    { id: 'win_desk_a', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 46, y: 56, w: 54, h: 44 }
                                ]
                            },
                            {
                                id: 'ws_2', name: 'Network',
                                windows: [
                                    { id: 'win_net_map', type: 'trackmap', title: 'Terminal VDU Map', x: 0, y: 0, w: 56, h: 100 },
                                    { id: 'win_net', type: 'networkmanager', title: 'Network & Signals', x: 56, y: 0, w: 44, h: 100 }
                                ]
                            },
                            {
                                id: 'ws_3', name: 'Logic',
                                windows: [
                                    { id: 'win_c_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 0, y: 0, w: 30, h: 56 },
                                    { id: 'win_c_desk', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 0, y: 56, w: 30, h: 44 },
                                    { id: 'win_c_ed', type: 'scripteditor', title: 'Signal Script Editor', x: 30, y: 0, w: 40, h: 100 },
                                    { id: 'win_c_int', type: 'interlockeditor', title: 'Interlock Script Editor', x: 70, y: 0, w: 30, h: 100 }
                                ]
                            },
                            {
                                id: 'ws_4', name: 'Designer',
                                windows: [
                                    { id: 'win_b_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 0, y: 0, w: 36, h: 56 },
                                    { id: 'win_b_desk', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 0, y: 56, w: 36, h: 44 },
                                    { id: 'win_b_cr', type: 'creator', title: 'Signal Creator', x: 36, y: 0, w: 64, h: 100 }
                                ]
                            }
                        ]
                    };
                }
            },
            {
                id: 'double_crossover',
                name: 'Double-Track Crossover',
                mode: 'network',
                description: 'Parallel Up and Down lines linked by angled crossover switches.',
                build: function() {
                    NetworkState.initTemplates();
                    NetworkState.registerTemplateFromPreset('abs_macls', 'ABS 4-Aspect Auto', Object.assign({}, window.PresetIndian, {
                        feathers: [], featherBase: { enabled: false }, controls: STD_CONTROLS, script: CASCADE_SCRIPT
                    }));
                    return {
                        networkName: 'Double-Track Block Post',
                        mapOrientation: 'horizontal',
                        nodes: [
                            { id: 'U1', x: 60, y: 100 }, { id: 'U2', x: 300, y: 100 }, { id: 'U3', x: 560, y: 100 }, { id: 'U4', x: 760, y: 100 },
                            { id: 'D1', x: 60, y: 185 }, { id: 'D2', x: 300, y: 185 }, { id: 'D3', x: 560, y: 185 }, { id: 'D4', x: 760, y: 185 }
                        ],
                        blocks: [
                            { id: 'UP_1', name: 'Up West', fromNode: 'U1', toNode: 'U2', trackType: 'main' },
                            { id: 'UP_2', name: 'Up East', fromNode: 'U2', toNode: 'U3', trackType: 'main' },
                            { id: 'UP_3', name: 'Up Exit', fromNode: 'U3', toNode: 'U4', trackType: 'main' },
                            { id: 'DN_1', name: 'Down West', fromNode: 'D1', toNode: 'D2', trackType: 'main' },
                            { id: 'DN_2', name: 'Down East', fromNode: 'D2', toNode: 'D3', trackType: 'main' },
                            { id: 'DN_3', name: 'Down Exit', fromNode: 'D3', toNode: 'D4', trackType: 'main' },
                            { id: 'XOVER', name: 'Crossover', fromNode: 'U2', toNode: 'D3', trackType: 'branch' }
                        ],
                        switches: [
                            { id: 'SW1', name: 'Up Xover', nodeId: 'U2', entryBlock: 'UP_1', normalBlock: 'UP_2', reverseBlock: 'XOVER', position: 'NORMAL' },
                            { id: 'SW2', name: 'Down Xover', nodeId: 'D3', entryBlock: 'DN_3', normalBlock: 'DN_2', reverseBlock: 'XOVER', position: 'NORMAL' }
                        ],
                        routes: [],
                        trains: [
                            { id: 'UP_11', name: 'UP 11', blockId: 'UP_1', offset: 0.3, direction: 1, maxSpeed: 100, color: '#38bdf8' },
                            { id: 'DN_22', name: 'DN 22', blockId: 'DN_3', offset: 0.7, direction: -1, maxSpeed: 90, color: '#f59e0b' }
                        ],
                        signals: [
                            NetworkState.createSignalFromTemplate({ id: 'UP_H', name: 'Up Home', templateId: 'abs_macls', blockId: 'UP_1', direction: 1, pos: 0.85 }),
                            NetworkState.createSignalFromTemplate({ id: 'UP_S', name: 'Up Starter', templateId: 'abs_macls', blockId: 'UP_2', direction: 1, pos: 0.85 }),
                            NetworkState.createSignalFromTemplate({ id: 'DN_H', name: 'Down Home', templateId: 'abs_macls', blockId: 'DN_3', direction: -1, pos: 0.15 }),
                            NetworkState.createSignalFromTemplate({ id: 'DN_S', name: 'Down Starter', templateId: 'abs_macls', blockId: 'DN_2', direction: -1, pos: 0.15 })
                        ],
                        globalControls: [
                            { id: 'SW1', type: 'lever', label: 'SW1 Up Xover', color: '#f0a316', states: ['MAIN', 'CROSS'], positions: 2, defaultValue: 0, x: 20, y: 20 },
                            { id: 'SW2', type: 'lever', label: 'SW2 Dn Xover', color: '#f0a316', states: ['MAIN', 'CROSS'], positions: 2, defaultValue: 0, x: 160, y: 20 },
                            { id: 'EmergencyStop', type: 'switch', label: 'All Stop', states: ['RUN', 'STOP'], defaultValue: 0, x: 20, y: 180 }
                        ],
                        interlockScript: '%% Individual Crossover Switch Protection\nmainloop {\n    if switch SW1 is REVERSE AND switch SW2 is NORMAL { UP_H.aspect DANGER; }\n    if switch SW2 is REVERSE AND switch SW1 is NORMAL { DN_H.aspect DANGER; }\n    if EmergencyStop is 1 { UP_H.aspect DANGER; UP_S.aspect DANGER; DN_H.aspect DANGER; DN_S.aspect DANGER; }\n}',
                        workspaces: [
                            {
                                id: 'ws_1', name: 'Dispatch',
                                windows: [
                                    { id: 'win_map', type: 'trackmap', title: 'Crossover Map', x: 0, y: 0, w: 64, h: 56 },
                                    { id: 'win_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 64, y: 0, w: 36, h: 56 },
                                    { id: 'win_desk_g', type: 'controldesk', title: 'Block Post Desk', target: 'global', x: 0, y: 56, w: 46, h: 44 },
                                    { id: 'win_desk_a', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 46, y: 56, w: 54, h: 44 }
                                ]
                            },
                            {
                                id: 'ws_2', name: 'Network',
                                windows: [
                                    { id: 'win_net_map', type: 'trackmap', title: 'Crossover Map', x: 0, y: 0, w: 56, h: 100 },
                                    { id: 'win_net', type: 'networkmanager', title: 'Network & Signals', x: 56, y: 0, w: 44, h: 100 }
                                ]
                            },
                            {
                                id: 'ws_3', name: 'Logic',
                                windows: [
                                    { id: 'win_c_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 0, y: 0, w: 30, h: 56 },
                                    { id: 'win_c_desk', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 0, y: 56, w: 30, h: 44 },
                                    { id: 'win_c_ed', type: 'scripteditor', title: 'Signal Script Editor', x: 30, y: 0, w: 40, h: 100 },
                                    { id: 'win_c_int', type: 'interlockeditor', title: 'Interlock Script Editor', x: 70, y: 0, w: 30, h: 100 }
                                ]
                            },
                            {
                                id: 'ws_4', name: 'Designer',
                                windows: [
                                    { id: 'win_b_sig', type: 'signalview', title: 'Signal View', target: 'active', x: 0, y: 0, w: 36, h: 56 },
                                    { id: 'win_b_desk', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 0, y: 56, w: 36, h: 44 },
                                    { id: 'win_b_cr', type: 'creator', title: 'Signal Creator', x: 36, y: 0, w: 64, h: 100 }
                                ]
                            }
                        ]
                    };
                }
            },
            {
                id: 'vertical_metro',
                name: 'Vertical Metro Corridor',
                mode: 'network',
                description: 'Vertical track map with British 4-Aspect signals and active signal desk.',
                build: function() {
                    NetworkState.initTemplates();
                    var uk = Object.assign({}, window.PresetBritish, { controls: STD_CONTROLS, script: CASCADE_SCRIPT });
                    NetworkState.registerTemplateFromPreset('metro_uk', 'UK 4-Aspect Auto', uk);
                    return {
                        networkName: 'Metro Vertical Line',
                        mapOrientation: 'vertical',
                        nodes: [
                            { id: 'N1', x: 60, y: 120 }, { id: 'N2', x: 240, y: 120 },
                            { id: 'N3', x: 420, y: 120 }, { id: 'N4', x: 600, y: 120 }
                        ],
                        blocks: [
                            { id: 'B1', name: 'North Sec', fromNode: 'N1', toNode: 'N2', trackType: 'main' },
                            { id: 'B2', name: 'Central Sec', fromNode: 'N2', toNode: 'N3', trackType: 'platform' },
                            { id: 'B3', name: 'South Sec', fromNode: 'N3', toNode: 'N4', trackType: 'main' }
                        ],
                        switches: [],
                        routes: [],
                        trains: [
                            { id: 'MTR_01', name: 'METRO 01', blockId: 'B1', offset: 0.35, direction: 1, maxSpeed: 80, color: '#10b981' }
                        ],
                        signals: [
                            NetworkState.createSignalFromTemplate({ id: 'M1', name: 'M1 North', templateId: 'metro_uk', blockId: 'B1', direction: 1, pos: 0.85 }),
                            NetworkState.createSignalFromTemplate({ id: 'M2', name: 'M2 Central', templateId: 'metro_uk', blockId: 'B2', direction: 1, pos: 0.85 }),
                            NetworkState.createSignalFromTemplate({ id: 'M3', name: 'M3 South', templateId: 'metro_uk', blockId: 'B3', direction: 1, pos: 0.85 })
                        ],
                        globalControls: [
                            { id: 'EmergencyStop', type: 'switch', label: 'Line Hold', states: ['RUN', 'HOLD'], defaultValue: 0, x: 20, y: 20 }
                        ],
                        interlockScript: '%% Metro Interlock\nmainloop {\n    if EmergencyStop is 1 { M1.aspect DANGER; M2.aspect DANGER; M3.aspect DANGER; }\n}',
                        workspaces: [
                            {
                                id: 'ws_1', name: 'Dispatch',
                                windows: [
                                    { id: 'win_map', type: 'trackmap', title: 'Vertical Line Map', x: 0, y: 0, w: 42, h: 100 },
                                    { id: 'win_sig', type: 'signalview', title: 'Active Signal', target: 'active', x: 42, y: 0, w: 58, h: 52 },
                                    { id: 'win_desk_a', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 42, y: 52, w: 34, h: 48 },
                                    { id: 'win_desk_g', type: 'controldesk', title: 'Line Desk', target: 'global', x: 76, y: 52, w: 24, h: 48 }
                                ]
                            },
                            {
                                id: 'ws_2', name: 'Network',
                                windows: [
                                    { id: 'win_net_map', type: 'trackmap', title: 'Vertical Line Map', x: 0, y: 0, w: 48, h: 100 },
                                    { id: 'win_net', type: 'networkmanager', title: 'Network & Trains', x: 48, y: 0, w: 52, h: 100 }
                                ]
                            },
                            {
                                id: 'ws_3', name: 'Logic',
                                windows: [
                                    { id: 'win_c_sig', type: 'signalview', title: 'Active Signal', target: 'active', x: 0, y: 0, w: 30, h: 56 },
                                    { id: 'win_c_desk', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 0, y: 56, w: 30, h: 44 },
                                    { id: 'win_c_ed', type: 'scripteditor', title: 'Signal Script Editor', x: 30, y: 0, w: 40, h: 100 },
                                    { id: 'win_c_int', type: 'interlockeditor', title: 'Interlock Script Editor', x: 70, y: 0, w: 30, h: 100 }
                                ]
                            },
                            {
                                id: 'ws_4', name: 'Designer',
                                windows: [
                                    { id: 'win_b_sig', type: 'signalview', title: 'Active Signal', target: 'active', x: 0, y: 0, w: 36, h: 56 },
                                    { id: 'win_b_desk', type: 'controldesk', title: 'Active Signal Desk', target: 'active', x: 0, y: 56, w: 36, h: 44 },
                                    { id: 'win_b_cr', type: 'creator', title: 'Signal Creator', x: 36, y: 0, w: 64, h: 100 }
                                ]
                            }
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
            if (id === 'active') {
                var draft = window.SignalStorage ? SignalStorage.loadNetworkDraft() : null;
                NetworkState.activeLayoutTemplate = 'active';
                NetworkState.mode = 'network';
                if (draft) {
                    NetworkState.loadNetwork(draft);
                    if (window.NetworkRuntime) NetworkRuntime.compileAll();
                } else if (NetworkState.signals.length === 0) {
                    return this.applyLayoutTemplate('abs_corridor');
                }
                SignalEvents.emit('network:modeChanged', 'network');
                return true;
            }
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