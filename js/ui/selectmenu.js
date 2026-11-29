(function(window) {
    'use strict';

    var SelectMenu = {
        menuEl: null,
        activeSelect: null,
        suppressNextOpen: null,

        init: function() {
            if (this._initialized) return;
            this._initialized = true;
            var self = this;

            document.addEventListener('pointerdown', function(e) {
                if (self.menuEl && self.menuEl.contains(e.target)) return;
                if (self.activeSelect && (e.target === self.activeSelect || self.activeSelect.contains(e.target))) {
                    self.suppressNextOpen = self.activeSelect;
                    self.close();
                    return;
                }
                self.suppressNextOpen = null;
                if (self.menuEl) self.close();
            }, true);

            document.addEventListener('mousedown', function(e) {
                var sel = e.target && e.target.closest ? e.target.closest('select') : null;
                if (!sel || sel.multiple || sel.disabled) return;
                if (e.button !== undefined && e.button !== 0) return;
                e.preventDefault();

                if (self.suppressNextOpen === sel) {
                    self.suppressNextOpen = null;
                    return;
                }
                self.suppressNextOpen = null;
                self.openFor(sel);
            }, true);

            document.addEventListener('keydown', function(e) {
                if (self.menuEl && self.activeSelect) {
                    if (e.key === 'Escape') {
                        e.preventDefault();
                        var prev = self.activeSelect;
                        self.close();
                        if (prev) prev.focus();
                        return;
                    }
                    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        self.moveFocus(e.key === 'ArrowDown' ? 1 : -1);
                        return;
                    }
                    if (e.key === 'Enter') {
                        var focused = self.menuEl.querySelector('.m3-select-option.is-focused');
                        if (focused) {
                            e.preventDefault();
                            focused.click();
                        }
                        return;
                    }
                }

                var act = document.activeElement;
                if (act && act.tagName === 'SELECT' && !act.multiple && !act.disabled) {
                    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        self.openFor(act);
                    }
                }
            }, true);

            window.addEventListener('resize', function() { self.close(); });
            window.addEventListener('blur', function() { self.close(); });
            document.addEventListener('scroll', function(e) {
                if (self.menuEl && e.target !== self.menuEl && !self.menuEl.contains(e.target)) {
                    self.close();
                }
            }, true);
        },

        openFor: function(selectEl) {
            this.close();
            if (!selectEl || !document.body.contains(selectEl)) return;

            this.activeSelect = selectEl;
            selectEl.classList.add('is-menu-open');

            var menu = document.createElement('div');
            menu.className = 'm3-select-menu';
            menu.setAttribute('role', 'listbox');

            var self = this;
            var currentVal = selectEl.value;

            var appendOption = function(opt, parent) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'm3-select-option';
                if (opt.value === currentVal) btn.classList.add('is-selected');
                if (opt.disabled) {
                    btn.classList.add('is-disabled');
                    btn.disabled = true;
                }
                btn.setAttribute('data-value', opt.value);

                var lbl = document.createElement('span');
                lbl.className = 'm3-select-option-label';
                lbl.textContent = opt.textContent;
                btn.appendChild(lbl);

                if (opt.value === currentVal) {
                    var chk = document.createElement('span');
                    chk.className = 'm3-select-check';
                    chk.innerHTML = '&#10003;';
                    btn.appendChild(chk);
                }

                btn.addEventListener('click', function(ev) {
                    ev.stopPropagation();
                    if (opt.disabled) return;
                    if (selectEl.value !== opt.value) {
                        selectEl.value = opt.value;
                        selectEl.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                    self.close();
                });

                parent.appendChild(btn);
            };

            var children = selectEl.children;
            for (var i = 0; i < children.length; i++) {
                var child = children[i];
                if (child.tagName === 'OPTGROUP') {
                    var grpLbl = document.createElement('div');
                    grpLbl.className = 'm3-select-group-label';
                    grpLbl.textContent = child.label || '';
                    menu.appendChild(grpLbl);

                    var subOpts = child.children;
                    for (var j = 0; j < subOpts.length; j++) {
                        if (subOpts[j].tagName === 'OPTION') appendOption(subOpts[j], menu);
                    }
                } else if (child.tagName === 'OPTION') {
                    appendOption(child, menu);
                }
            }

            document.body.appendChild(menu);
            this.menuEl = menu;

            var rect = selectEl.getBoundingClientRect();
            var minW = Math.max(rect.width, 176);
            var maxW = Math.min(window.innerWidth - 16, 330);
            menu.style.minWidth = Math.min(minW, maxW) + 'px';
            menu.style.maxWidth = maxW + 'px';

            var spaceBelow = window.innerHeight - rect.bottom - 10;
            var spaceAbove = rect.top - 10;
            var openAbove = (spaceBelow < 180 && spaceAbove > spaceBelow);
            var availH = Math.max(120, Math.min(340, openAbove ? spaceAbove : spaceBelow));
            menu.style.maxHeight = availH + 'px';

            var menuRect = menu.getBoundingClientRect();
            var left = Math.max(8, Math.min(window.innerWidth - menuRect.width - 8, rect.left));
            var top = openAbove ? Math.max(8, rect.top - menuRect.height - 6) : (rect.bottom + 6);

            menu.style.left = Math.round(left) + 'px';
            menu.style.top = Math.round(top) + 'px';
            menu.classList.toggle('is-above', openAbove);

            requestAnimationFrame(function() {
                if (self.menuEl === menu) menu.classList.add('is-open');
            });

            var selItem = menu.querySelector('.m3-select-option.is-selected');
            if (selItem && selItem.scrollIntoView) {
                selItem.scrollIntoView({ block: 'nearest' });
            }
        },

        moveFocus: function(dir) {
            if (!this.menuEl) return;
            var opts = Array.prototype.slice.call(this.menuEl.querySelectorAll('.m3-select-option:not(.is-disabled)'));
            if (!opts.length) return;
            var curIdx = -1;
            for (var i = 0; i < opts.length; i++) {
                if (opts[i].classList.contains('is-focused')) { curIdx = i; break; }
            }
            if (curIdx === -1) {
                for (var j = 0; j < opts.length; j++) {
                    if (opts[j].classList.contains('is-selected')) { curIdx = j; break; }
                }
            }
            var nextIdx = (curIdx + dir + opts.length) % opts.length;
            opts.forEach(function(o) { o.classList.remove('is-focused'); });
            opts[nextIdx].classList.add('is-focused');
            opts[nextIdx].scrollIntoView({ block: 'nearest' });
        },

        close: function() {
            if (this.activeSelect) {
                this.activeSelect.classList.remove('is-menu-open');
                this.activeSelect = null;
            }
            if (this.menuEl && this.menuEl.parentNode) {
                this.menuEl.parentNode.removeChild(this.menuEl);
            }
            this.menuEl = null;
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() { SelectMenu.init(); });
    } else {
        SelectMenu.init();
    }

    window.SelectMenu = SelectMenu;
})(window);