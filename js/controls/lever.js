(function(window) {
    'use strict';

    var LeverControl = {
        render: function(ctrl) {
            var id = ctrl.id;
            var label = ctrl.label || id;
            var color = ctrl.color || '#d92525';
            var positions = Math.max(2, (ctrl.states && ctrl.states.length) ? ctrl.states.length : (ctrl.positions || 2));
            var currentVal = SignalState.getControlValue(id) || 0;
            var minAngle = -22, maxAngle = 22;
            var stepAngle = (maxAngle - minAngle) / (positions - 1);
            var angle = minAngle + currentVal * stepAngle;
            var stateLabel = (ctrl.states && ctrl.states[currentVal]) ? ctrl.states[currentVal] : ('POS ' + currentVal);

            var notchesHtml = '';
            for (var p = 0; p < positions; p++) {
                var nAngle = minAngle + p * stepAngle;
                var isActive = (p === currentVal) ? 'active' : '';
                notchesHtml += '<div class="lever-notch ' + isActive + '" style="transform: rotate(' + nAngle.toFixed(1) + 'deg)" data-pos-val="' + p + '"></div>';
            }

            var html = [
                '<div class="console-item lever-item" data-control-id="' + id + '">',
                '  <div class="lever-frame">',
                '    <div class="lever-quadrant">',
                notchesHtml,
                '    </div>',
                '    <div class="lever-handle" style="transform: rotate(' + angle.toFixed(1) + 'deg);">',
                '      <div class="lever-grip" style="background-color: ' + color + ';"></div>',
                '      <div class="lever-latch-trigger"></div>',
                '      <div class="lever-rod"></div>',
                '    </div>',
                '    <div class="lever-pivot-bolt"></div>',
                '  </div>',
                '  <div class="lever-meta">',
                '    <span class="lever-label">' + label + '</span>',
                '    <span class="lever-val">' + stateLabel + '</span>',
                '  </div>',
                '</div>'
            ].join('');

            return html;
        },

        bindEvents: function(container) {
            var deskEl = container && container.closest ? container.closest('.console-desk') : null;
            var runInDesk = function(fn) {
                if (deskEl && deskEl._withCtx) return deskEl._withCtx(fn);
                return fn();
            };
            var items = container.querySelectorAll('.lever-item');
            for (var i = 0; i < items.length; i++) {
                (function(item) {
                    var id = item.getAttribute('data-control-id');
                    var frame = item.querySelector('.lever-frame');
                    if (!frame) return;

                    var isPointerDown = false, hasDragged = false;
                    var startX = 0, startY = 0;

                    var advanceNext = function() {
                        runInDesk(function() {
                            var ctrl = SignalState.controls.filter(function(c) { return c.id === id; })[0];
                            if (!ctrl) return;
                            var positions = Math.max(2, (ctrl.states && ctrl.states.length) ? ctrl.states.length : (ctrl.positions || 2));
                            var cur = SignalState.getControlValue(id) || 0;
                            var nextVal = (cur + 1) % positions;
                            SignalState.setControlValue(id, nextVal);
                        });
                    };

                    var selectNotchPosition = function(e) {
                        runInDesk(function() {
                            var ctrl = SignalState.controls.filter(function(c) { return c.id === id; })[0];
                            if (!ctrl) return;
                            var positions = Math.max(2, (ctrl.states && ctrl.states.length) ? ctrl.states.length : (ctrl.positions || 2));
                            var minAngle = -22, maxAngle = 22;
                            var stepAngle = (maxAngle - minAngle) / (positions - 1);

                            var rect = frame.getBoundingClientRect();
                            var pivotX = rect.left + rect.width / 2;
                            var pivotY = rect.top + 78;
                            var dx = e.clientX - pivotX;
                            var dy = pivotY - e.clientY;

                            var angleDeg = Math.atan2(dx, dy) * 180 / Math.PI;
                            var clamped = Math.max(minAngle, Math.min(maxAngle, angleDeg));
                            var closest = Math.round((clamped - minAngle) / stepAngle);
                            closest = Math.max(0, Math.min(positions - 1, closest));
                            SignalState.setControlValue(id, closest);
                        });
                    };

                    var onPointerDown = function(e) {
                        if (e.target.closest('.control-dot') || e.target.closest('.control-dot-menu')) return;
                        e.stopPropagation();
                        isPointerDown = true; hasDragged = false;
                        startX = e.clientX; startY = e.clientY;
                        try { item.setPointerCapture(e.pointerId); } catch (err) {}
                    };

                    var onPointerMove = function(e) {
                        if (!isPointerDown) return;
                        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 8) {
                            hasDragged = true;
                            selectNotchPosition(e);
                        }
                    };

                    var onPointerUp = function(e) {
                        if (!isPointerDown) return;
                        isPointerDown = false;
                        try { item.releasePointerCapture(e.pointerId); } catch (err) {}
                        if (hasDragged) return;

                        if (e.target.closest('.lever-notch')) {
                            var pVal = parseInt(e.target.closest('.lever-notch').getAttribute('data-pos-val'), 10);
                            if (!isNaN(pVal)) { runInDesk(function() { SignalState.setControlValue(id, pVal); }); return; }
                        }
                        if (e.target.closest('.lever-meta')) { advanceNext(); return; }

                        var rect = frame.getBoundingClientRect();
                        if (rect.top + 78 - e.clientY > 18) selectNotchPosition(e);
                        else advanceNext();
                    };

                    item.addEventListener('pointerdown', onPointerDown);
                    item.addEventListener('pointermove', onPointerMove);
                    item.addEventListener('pointerup', onPointerUp);
                    item.addEventListener('pointercancel', onPointerUp);
                })(items[i]);
            }
        }
    };

    window.LeverControl = LeverControl;
})(window);