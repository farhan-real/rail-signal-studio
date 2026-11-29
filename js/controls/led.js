(function(window) {
    'use strict';

    var LedPalette = {
        red: { hex: '#ef4444', glow: 'none', off: '#2b1214' },
        yellow: { hex: '#f59e0b', glow: 'none', off: '#2d210b' },
        green: { hex: '#22c55e', glow: 'none', off: '#0f2918' },
        white: { hex: '#f1f5f9', glow: 'none', off: '#21252e' },
        blue: { hex: '#3b82f6', glow: 'none', off: '#112036' }
    };

    var LedControl = {
        palette: LedPalette,
        colorKeys: ['red', 'yellow', 'green', 'white', 'blue'],

        render: function(ctrl) {
            var id = ctrl.id;
            var label = ctrl.label || id;
            var cKey = (ctrl.colorKey || 'red').toLowerCase();
            var pal = this.palette[cKey] || this.palette.red;
            var isLit = SignalState.getLamp(id);
            var isBlinking = window.SignalRuntime && window.SignalRuntime.activeBlinks && !!window.SignalRuntime.activeBlinks[id];
            var stateText = isBlinking ? 'BLINK' : (isLit ? 'ON' : 'OFF');

            var litClass = isLit ? 'is-lit' : 'is-off';
            var inlineStyle = '--led-on: ' + pal.hex + '; --led-glow: ' + pal.glow + '; --led-off: ' + pal.off + ';';

            return [
                '<div class="console-item led-item" data-control-id="' + id + '" style="' + inlineStyle + '">',
                '  <div class="panel-led">',
                '    <div class="led-bezel">',
                '      <div class="led-lens ' + litClass + '">',
                '        <div class="led-reflection"></div>',
                '      </div>',
                '    </div>',
                '  </div>',
                '  <div class="led-meta">',
                '    <span class="led-label" data-edit-label="' + id + '">' + label + '</span>',
                '    <span class="led-state-text">' + stateText + '</span>',
                '  </div>',
                '</div>'
            ].join('');
        },

        bindEvents: function() {
            // Panel indicator LEDs are output displays driven by interlocking simulation
        }
    };

    window.LedControl = LedControl;
})(window);