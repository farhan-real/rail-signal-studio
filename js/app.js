(function(window) {
    'use strict';

    var App = {
        presetsMap: {
            indian: { data: window.PresetIndian, key: 'indian' },
            french: { data: window.PresetFrench, key: 'french' },
            british: { data: window.PresetBritish, key: 'british' },
            dwarf: { data: window.PresetDwarf, key: 'dwarf' },
            german_hv: { data: window.PresetGermanHV, key: 'german_hv' },
            german_ks: { data: window.PresetGermanKs, key: 'german_ks' },
            examplecascade: { data: window.ExampleCascade, key: 'examplecascade' },
            examplesections: { data: window.ExampleSections, key: 'examplesections' },
            examplegroup: { data: window.ExampleGroup, key: 'examplegroup' },
            exampledelay: { data: window.ExampleDelay, key: 'exampledelay' },
            exampleif: { data: window.ExampleIf, key: 'exampleif' },
            exampleknob: { data: window.ExampleKnob, key: 'exampleknob' },
            examplebutton: { data: window.ExampleButton, key: 'examplebutton' },
            examplematrix: { data: window.ExampleMatrix, key: 'examplematrix' },
            examplejump: { data: window.ExampleJump, key: 'examplejump' }
        },

        init: function() {
            this.bindPresets();
            if (window.NetworkState) NetworkState.initTemplates();
            if (window.WindowManager) WindowManager.init();
            ViewportUI.init();
            CreatorUI.init();
            ConsoleUI.init();
            EditorUI.init();

            this.bindHeader();
            this.bindNetworkUI();
            this.bindLibraryModal();
            this.bindPersistence();
            this.loadInitial();
        },

        syncLayoutBadge: function() {
            var laySel = document.getElementById('layoutSelector');
            if (laySel && NetworkState.activeLayoutTemplate) {
                laySel.value = NetworkState.activeLayoutTemplate;
            }
            if (NetworkState.mode === 'network') {
                var meta = NetworkPresets.getTemplateMeta(NetworkState.activeLayoutTemplate);
                var layName = meta ? meta.name : (NetworkState.networkName || 'Network');
                this.updateHeaderTitle(NetworkState.networkName || layName);
            }
        },

        setMode: function(mode) {
            var isNet = (mode === 'network');
            NetworkState.mode = isNet ? 'network' : 'signal';
            try { localStorage.setItem('rail_signal_studio_mode', NetworkState.mode); } catch (e) {}
            document.body.classList.toggle('mode-network', isNet);
            document.body.classList.toggle('mode-signal', !isNet);
            var bSig = document.getElementById('btnModeSignal');
            var bNet = document.getElementById('btnModeNetwork');
            if (bSig) bSig.classList.toggle('active', !isNet);
            if (bNet) bNet.classList.toggle('active', isNet);

            if (isNet) {
                SignalRuntime.stop();
                var cc = document.getElementById('creatorContent');
                if (cc) cc.innerHTML = '';
                if (!this._skipAutoNetLoad && NetworkState.signals.length === 0) {
                    var netDraft = SignalStorage.loadNetworkDraft();
                    if (netDraft) {
                        NetworkState.activeLayoutTemplate = netDraft.activeLayoutTemplate || 'active';
                        NetworkState.loadNetwork(netDraft);
                    } else {
                        NetworkPresets.applyLayoutTemplate('abs_corridor');
                    }
                }
                if (!NetworkState.activeLayoutTemplate || NetworkState.activeLayoutTemplate === 'simple_signal') {
                    NetworkState.activeLayoutTemplate = 'active';
                }
                NetworkRuntime.compileAll();
                WindowManager.loadWorkspace(NetworkState.activeWorkspaceId);
                this.syncLayoutBadge();
            } else {
                SignalStorage.saveNetworkDraft();
                NetworkRuntime.stopClock();
                WindowManager.clear();
                var sigDraft = SignalStorage.loadDraft();
                if (sigDraft) SignalState.load(sigDraft);
                this.updateHeaderTitle(SignalState.name || 'Signal');
                if (EditorUI && EditorUI.compile) EditorUI.compile();
                ViewportUI.centerView();
            }
            SignalEvents.emit('state:persist');
        },

        bindNetworkUI: function() {
            var self = this;
            var bSig = document.getElementById('btnModeSignal');
            var bNet = document.getElementById('btnModeNetwork');
            if (bSig) bSig.addEventListener('click', function() { self.setMode('signal'); });
            if (bNet) bNet.addEventListener('click', function() { self.setMode('network'); });

            var laySel = document.getElementById('layoutSelector');
            if (laySel) {
                laySel.addEventListener('change', function() {
                    if (!this.value) return;
                    NetworkPresets.applyLayoutTemplate(this.value);
                    self.setMode(NetworkState.mode);
                    self.syncLayoutBadge();
                });
            }

            var winBtn = document.getElementById('btnWindowMenu');
            var winDrop = document.getElementById('windowMenuDropdown');
            if (winBtn && winDrop) {
                winBtn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    var r = winBtn.getBoundingClientRect();
                    winDrop.style.top = (r.bottom + 4) + 'px';
                    winDrop.style.left = Math.max(8, Math.min(window.innerWidth - 190, r.left)) + 'px';
                    winDrop.classList.toggle('open');
                });
                window.addEventListener('pointerdown', function(e) {
                    if (!winDrop.contains(e.target) && e.target !== winBtn) winDrop.classList.remove('open');
                });
                winDrop.querySelectorAll('.wm-dropdown-item').forEach(function(item) {
                    item.addEventListener('click', function() {
                        winDrop.classList.remove('open');
                        var act = this.getAttribute('data-wm-action');
                        if (act === 'autotile') { WindowManager.autoTile(); return; }
                        if (act === 'addws') { WindowManager.addWorkspace(); return; }
                        if (act === 'delws') { WindowManager.removeWorkspace(); return; }
                        var tp = this.getAttribute('data-wm-add');
                        if (tp) WindowManager.openWindow({ type: tp, title: this.textContent.replace('+ ', ''), target: tp === 'controldesk' ? 'global' : 'active' });
                    });
                });
            }
        },

        bindPresets: function() {
            this.presetsMap.indian.data = window.PresetIndian;
            this.presetsMap.french.data = window.PresetFrench;
            this.presetsMap.british.data = window.PresetBritish;
            this.presetsMap.dwarf.data = window.PresetDwarf;
            this.presetsMap.german_hv.data = window.PresetGermanHV;
            this.presetsMap.german_ks.data = window.PresetGermanKs;
            this.presetsMap.examplecascade.data = window.ExampleCascade;
            this.presetsMap.examplesections.data = window.ExampleSections;
            this.presetsMap.examplegroup.data = window.ExampleGroup;
            this.presetsMap.exampledelay.data = window.ExampleDelay;
            this.presetsMap.exampleif.data = window.ExampleIf;
            this.presetsMap.exampleknob.data = window.ExampleKnob;
            this.presetsMap.examplebutton.data = window.ExampleButton;
            this.presetsMap.examplematrix.data = window.ExampleMatrix;
            this.presetsMap.examplejump.data = window.ExampleJump;
        },

        updateHeaderTitle: function(name) {
            var titleEl = document.getElementById('signalTitleBadge');
            if (titleEl && name) titleEl.textContent = name;
        },

        bindHeader: function() {
            var self = this;
            var presetSelect = document.getElementById('presetSelector');

            var btnNew = document.getElementById('btnNewSignal');
            if (btnNew) {
                btnNew.addEventListener('click', function() {
                    var n = prompt('Enter a name for the new signal:', 'New Signal');
                    if (n !== null) {
                        SignalState.newBlankSignal(n.trim() || 'New Signal');
                        self.updateHeaderTitle(SignalState.name);
                        presetSelect.value = '';
                        if (EditorUI && EditorUI.compile) EditorUI.compile();
                    }
                });
            }

            presetSelect.addEventListener('change', function() {
                var val = this.value;
                if (!val || !self.presetsMap[val]) return;

                var entry = self.presetsMap[val];
                if (entry && entry.data) {
                    SignalState.load(entry.data);
                    self.updateHeaderTitle(entry.data.name || 'Railway Signal');
                    if (EditorUI && EditorUI.compile) EditorUI.compile();
                    if (SignalRuntime.ast && SignalRuntime.ast.aspectList && SignalRuntime.ast.aspectList.length > 0) {
                        SignalRuntime.setAspect(SignalRuntime.ast.aspectList[0]);
                    }
                    SignalRuntime.resume();
                }
            });

            document.getElementById('btnQuickSave').addEventListener('click', function() {
                if (NetworkState.mode === 'network') {
                    SignalStorage.saveNetworkNamed(NetworkState.networkName || 'Rail Network');
                    alert('Saved network ' + NetworkState.networkName + ' successfully.');
                } else {
                    SignalStorage.saveNamed(SignalState.name || 'Custom Signal');
                    alert('Saved ' + SignalState.name + ' successfully.');
                }
            });

            document.getElementById('btnExport').addEventListener('click', function() {
                if (NetworkState.mode === 'network') SignalStorage.exportNetworkJson();
                else SignalStorage.exportJson();
            });

            var fileIn = document.getElementById('fileImporter');
            document.getElementById('btnTriggerImport').addEventListener('click', function() {
                fileIn.click();
            });

            fileIn.addEventListener('change', function(e) {
                if (e.target.files && e.target.files[0]) {
                    SignalStorage.importFile(e.target.files[0], function(err, data, isNet) {
                        if (err) {
                            alert('Import error: ' + err.message);
                        } else if (isNet) {
                            data.activeLayoutTemplate = data.activeLayoutTemplate || 'active';
                            NetworkState.activeLayoutTemplate = data.activeLayoutTemplate;
                            NetworkState.loadNetwork(data);
                            self._skipAutoNetLoad = true;
                            try { self.setMode('network'); } finally { self._skipAutoNetLoad = false; }
                            SignalStorage.saveNetworkDraft();
                        } else {
                            self.setMode('signal');
                            SignalState.load(data);
                            presetSelect.value = '';
                        }
                        fileIn.value = '';
                    });
                }
            });
        },

        bindLibraryModal: function() {
            var modal = document.getElementById('libraryModal');
            var btnOpen = document.getElementById('btnOpenLibrary');
            var btnClose = document.getElementById('btnCloseLibrary');
            var btnSaveAs = document.getElementById('btnSaveAs');
            var nameInput = document.getElementById('signalNameInput');
            var titleEl = document.getElementById('libraryModalTitle');
            var secTitleEl = document.getElementById('librarySectionTitle');
            var self = this;

            btnOpen.addEventListener('click', function() {
                var isNet = (window.NetworkState && NetworkState.mode === 'network');
                if (titleEl) titleEl.textContent = isNet ? 'Network Library' : 'Signal Library';
                if (secTitleEl) secTitleEl.textContent = isNet ? 'Saved Networks' : 'Saved Signals';
                nameInput.placeholder = isNet ? 'Network Name' : 'Signal Name';
                nameInput.value = isNet ? (NetworkState.networkName || 'Rail Network') : (SignalState.name || '');
                self.renderLibraryList();
                modal.classList.add('open');
            });

            btnClose.addEventListener('click', function() {
                modal.classList.remove('open');
            });

            btnSaveAs.addEventListener('click', function() {
                var isNet = (window.NetworkState && NetworkState.mode === 'network');
                if (isNet) {
                    var netName = nameInput.value.trim() || 'Rail Network';
                    SignalStorage.saveNetworkNamed(netName);
                    self.renderLibraryList();
                } else {
                    var n = nameInput.value.trim() || 'Custom Signal';
                    SignalStorage.saveNamed(n);
                    self.renderLibraryList();
                }
            });
        },

        renderLibraryList: function() {
            var listEl = document.getElementById('savedSignalsList');
            var isNet = (window.NetworkState && NetworkState.mode === 'network');
            var catalog = isNet ? SignalStorage.getNetworkCatalog() : SignalStorage.getCatalog();
            var self = this;

            if (catalog.length === 0) {
                listEl.innerHTML = '<div style="color:var(--text-secondary);font-size:12px;">' + (isNet ? 'No networks saved yet.' : 'No signals saved yet.') + '</div>';
                return;
            }

            var html = '';
            for (var i = 0; i < catalog.length; i++) {
                var item = catalog[i];
                var dateStr = new Date(item.updatedAt).toLocaleString();
                html += '<div class="saved-item">';
                html += '  <div class="saved-meta"><span class="saved-name">' + item.name + '</span><span class="saved-date">' + dateStr + '</span></div>';
                html += '  <div class="saved-actions">';
                html += '    <button class="tool-btn btn-load-sig" data-id="' + item.id + '">Load</button>';
                html += '    <button class="tool-btn btn-del-sig" data-id="' + item.id + '">&times;</button>';
                html += '  </div>';
                html += '</div>';
            }

            listEl.innerHTML = html;

            var loads = listEl.querySelectorAll('.btn-load-sig');
            for (var j = 0; j < loads.length; j++) {
                loads[j].addEventListener('click', function() {
                    var id = this.getAttribute('data-id');
                    if (isNet) {
                        var nData = SignalStorage.loadNetworkById(id);
                        if (nData) {
                            nData.activeLayoutTemplate = nData.activeLayoutTemplate || 'active';
                            NetworkState.activeLayoutTemplate = nData.activeLayoutTemplate;
                            NetworkState.loadNetwork(nData);
                            self._skipAutoNetLoad = true;
                            try { self.setMode('network'); } finally { self._skipAutoNetLoad = false; }
                            SignalStorage.saveNetworkDraft();
                            document.getElementById('libraryModal').classList.remove('open');
                        }
                    } else {
                        var sData = SignalStorage.loadById(id);
                        if (sData) {
                            SignalState.load(sData);
                            document.getElementById('presetSelector').value = '';
                            document.getElementById('libraryModal').classList.remove('open');
                        }
                    }
                });
            }

            var dels = listEl.querySelectorAll('.btn-del-sig');
            for (var k = 0; k < dels.length; k++) {
                dels[k].addEventListener('click', function() {
                    var id = this.getAttribute('data-id');
                    if (isNet) SignalStorage.deleteNetworkById(id);
                    else SignalStorage.deleteById(id);
                    self.renderLibraryList();
                });
            }
        },

        bindPersistence: function() {
            SignalEvents.on('state:persist', function() {
                if (window.NetworkState && NetworkState.mode === 'network') SignalStorage.saveNetworkDraft();
                else SignalStorage.saveDraft();
            });
            window.addEventListener('beforeunload', function() {
                if (window.NetworkState && NetworkState.mode === 'network') SignalStorage.saveNetworkDraft();
                else SignalStorage.saveDraft();
            });
        },

        loadInitial: function() {
            this.bindPresets();
            var presetSelect = document.getElementById('presetSelector');
            var draft = SignalStorage.loadDraft();

            if (draft) {
                SignalState.load(draft);
                this.updateHeaderTitle(draft.name || 'Saved Signal');
                if (presetSelect) presetSelect.value = '';
            } else {
                SignalState.load(window.PresetIndian);
                this.updateHeaderTitle((window.PresetIndian && window.PresetIndian.name) || 'Indian MACLS');
                if (presetSelect) presetSelect.value = 'indian';
            }

            if (EditorUI && EditorUI.compile) EditorUI.compile();
            if (SignalRuntime.ast && SignalRuntime.ast.aspectList && SignalRuntime.ast.aspectList.length > 0) {
                var dAsp = SignalRuntime.ast.aspects.DANGER ? 'DANGER' : SignalRuntime.ast.aspectList[0];
                SignalRuntime.setAspect(dAsp);
            }
            SignalRuntime.resume();

            try {
                if (localStorage.getItem('rail_signal_studio_mode') === 'network') {
                    this.setMode('network');
                }
            } catch (e) {}
        }
    };

    if (document.readyState === 'loading') {
        window.addEventListener('DOMContentLoaded', function() { App.init(); });
    } else {
        App.init();
    }

    window.App = App;
})(window);