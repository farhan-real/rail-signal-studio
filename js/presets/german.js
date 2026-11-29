(function(window) {
    'use strict';

    var PresetGermanHV = {
        name: 'German DB H/V Main Signal (Hp0/Hp1/Hp2/Sh1)',
        mast: { type: 'lattice', height: 470, x: 0, y: -30, platform: true, platformY: -10, ladder: true },
        shapes: [
            { id: 'plate_main', name: 'H/V Head Screen', isMain: true, type: 'rounded-rect', x: -45, y: -202, width: 90, height: 186, corners: [12, 12, 8, 8], fill: '#0a0d16', stroke: '#334155', strokeWidth: 2.5 },
            { type: 'rounded-rect', x: -10, y: 12, width: 20, height: 64, corners: [2, 2, 2, 2], fill: '#ffffff', stroke: '#dc2626', strokeWidth: 2.5, text: 'M', fontSize: 10, textColor: '#dc2626' }
        ],
        lamps: [
            { id: 'GREEN', color: 'green', diameter: 28, x: -21, y: -170, hood: 'round', brightness: 1.0 },
            { id: 'RED1', color: 'red', diameter: 28, x: -21, y: -122, hood: 'round', brightness: 1.0 },
            { id: 'RED2', color: 'red', diameter: 28, x: 21, y: -122, hood: 'round', brightness: 1.0 },
            { id: 'SHUNT_W2', color: 'white', diameter: 14, x: 22, y: -86, hood: 'round', brightness: 0.95 },
            { id: 'SHUNT_W1', color: 'white', diameter: 14, x: 3, y: -67, hood: 'round', brightness: 0.95 },
            { id: 'YELLOW', color: 'yellow', diameter: 28, x: -21, y: -42, hood: 'round', brightness: 1.0 }
        ],
        groups: {
            ShuntWhite: ['SHUNT_W1', 'SHUNT_W2'],
            Hp2Lamps: ['GREEN', 'YELLOW']
        },
        feathers: [],
        featherBase: { enabled: false },
        matrix: { enabled: false, size: '1x', showBase: true },
        controls: [
            { id: 'ModeLever', type: 'lever', label: 'Mode', color: '#2e68f8', states: ['AUTO', 'MANUAL'], positions: 2, defaultValue: 1, x: 20, y: 20 },
            { id: 'SignalLever', type: 'knob', label: 'H/V Aspect', states: ['Hp0', 'Hp1', 'Hp2', 'Sh1'], mode: 'half', defaultValue: 0, x: 140, y: 20 }
        ],
        script: [
            '%% German H/V Lamp Groups',
            'group ShuntWhite { SHUNT_W1, SHUNT_W2 };',
            'group Hp2Lamps { GREEN, YELLOW };',
            '',
            '%% Aspect Definitions',
            'aspect DANGER {',
            '    unset ALL;',
            '    set RED1;',
            '    set RED2;',
            '    train stop;',
            '    train maxspeed 0;',
            '}',
            '',
            'aspect SLOW_40 {',
            '    unset ALL;',
            '    set Hp2Lamps;',
            '    train move;',
            '    train maxspeed 40;',
            '}',
            '',
            'aspect SHUNT {',
            '    unset ALL;',
            '    set RED1;',
            '    set ShuntWhite;',
            '    train move;',
            '    train maxspeed 25;',
            '}',
            '',
            'aspect PROCEED {',
            '    unset ALL;',
            '    set GREEN;',
            '    train move;',
            '    train maxspeed 160;',
            '}',
            '',
            '%% H/V Signal Logic',
            'mainloop {',
            '    if ModeLever is MANUAL {',
            '        if SignalLever is Hp0 { aspect DANGER; }',
            '        elif SignalLever is Hp2 { aspect SLOW_40; }',
            '        elif SignalLever is Sh1 { aspect SHUNT; }',
            '        else { aspect PROCEED; }',
            '    } else {',
            '        if block next occupied { aspect DANGER; }',
            '        elif next.aspect is DANGER { aspect SLOW_40; }',
            '        else { aspect PROCEED; }',
            '    }',
            '}'
        ].join('\n')
    };

    var PresetGermanKs = {
        name: 'German DB Ks Signal (Hp0/Ks1/Ks2 + Zs3)',
        mast: { type: 'tubular', height: 450, x: 0, y: -35, platform: true, platformY: -19, ladder: true },
        shapes: [
            { id: 'plate_main', name: 'Ks Main Screen', isMain: true, type: 'rounded-rect', x: -45, y: -175, width: 90, height: 150, corners: [10, 10, 8, 8], fill: '#0a0d16', stroke: '#334155', strokeWidth: 2.5 },
            { type: 'rounded-rect', x: -10, y: 4, width: 20, height: 54, corners: [2, 2, 2, 2], fill: '#ffffff', stroke: '#dc2626', strokeWidth: 2.5, text: 'Ks', fontSize: 9, textColor: '#dc2626' }
        ],
        lamps: [
            { id: 'YELLOW', color: 'yellow', diameter: 28, x: -21, y: -142, hood: 'round', brightness: 1.0 },
            { id: 'GREEN', color: 'green', diameter: 28, x: 21, y: -142, hood: 'round', brightness: 1.0 },
            { id: 'RED', color: 'red', diameter: 30, x: 0, y: -96, hood: 'round', brightness: 1.0 },
            { id: 'MARKER_W', color: 'white', diameter: 14, x: 0, y: -52, hood: 'round', brightness: 0.95 }
        ],
        groups: {},
        feathers: [],
        featherBase: { enabled: false },
        matrix: { enabled: true, id: 'ZS3', size: '1x', x: 0, yOffset: 0, posMode: 'relative', showBase: true, connectorHeight: 8, text: '4', lit: false },
        controls: [
            { id: 'ModeLever', type: 'lever', label: 'Mode', color: '#2e68f8', states: ['AUTO', 'MANUAL'], positions: 2, defaultValue: 1, x: 20, y: 20 },
            { id: 'SignalLever', type: 'knob', label: 'Ks Aspect', states: ['Hp0', 'Ks2', 'Ks1_40', 'Ks1'], mode: 'half', defaultValue: 0, x: 140, y: 20 }
        ],
        script: [
            '%% German Ks Aspects + Zs3 Speed Indicator',
            'aspect DANGER {',
            '    unset ALL;',
            '    set RED;',
            '    unset matrix;',
            '    train stop;',
            '    train maxspeed 0;',
            '}',
            '',
            'aspect CAUTION {',
            '    unset ALL;',
            '    set YELLOW;',
            '    unset matrix;',
            '    train move;',
            '    train maxspeed 60;',
            '}',
            '',
            'aspect SLOW_40 {',
            '    unset ALL;',
            '    set GREEN;',
            '    set matrix "4";',
            '    train move;',
            '    train maxspeed 40;',
            '}',
            '',
            'aspect PROCEED {',
            '    unset ALL;',
            '    set GREEN;',
            '    unset matrix;',
            '    train move;',
            '    train maxspeed 160;',
            '}',
            '',
            '%% Ks Interlocking',
            'mainloop {',
            '    if ModeLever is MANUAL {',
            '        if SignalLever is Hp0 { aspect DANGER; }',
            '        elif SignalLever is Ks2 { aspect CAUTION; }',
            '        elif SignalLever is Ks1_40 { aspect SLOW_40; }',
            '        else { aspect PROCEED; }',
            '    } else {',
            '        if block next occupied { aspect DANGER; }',
            '        elif next.aspect is DANGER { aspect CAUTION; }',
            '        elif next.aspect is CAUTION { aspect SLOW_40; }',
            '        else { aspect PROCEED; }',
            '    }',
            '}'
        ].join('\n')
    };

    window.PresetGermanHV = PresetGermanHV;
    window.PresetGermanKs = PresetGermanKs;
})(window);