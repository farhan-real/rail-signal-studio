(function(window) {
    'use strict';

    var SignalStorage = {
        CATALOG_KEY: 'rail_signal_studio_catalog',
        DRAFT_KEY: 'rail_signal_studio_draft',
        ITEM_PREFIX: 'rail_signal_studio_item_',
        NET_CATALOG_KEY: 'rail_signal_studio_network_catalog',
        NET_DRAFT_KEY: 'rail_signal_studio_network_draft',
        NET_PREFIX: 'rail_signal_studio_net_',

        getCatalog: function() {
            try {
                var raw = localStorage.getItem(this.CATALOG_KEY);
                return raw ? JSON.parse(raw) : [];
            } catch (e) {
                return [];
            }
        },

        saveCatalog: function(catalog) {
            try {
                localStorage.setItem(this.CATALOG_KEY, JSON.stringify(catalog));
            } catch (e) {}
        },

        packState: function(name) {
            return {
                id: SignalState.id || ('sig_' + Date.now()),
                name: name || SignalState.name,
                updatedAt: new Date().toISOString(),
                mast: SignalState.mast,
                shapes: SignalState.shapes,
                lamps: SignalState.lamps,
                feathers: SignalState.feathers,
                featherBase: SignalState.featherBase,
                matrix: SignalState.matrix,
                controls: SignalState.controls,
                texts: SignalState.texts,
                script: SignalState.script
            };
        },

        saveNamed: function(name) {
            var data = this.packState(name);
            SignalState.id = data.id;
            SignalState.name = data.name;

            try {
                localStorage.setItem(this.ITEM_PREFIX + data.id, JSON.stringify(data));
                var catalog = this.getCatalog();
                catalog = catalog.filter(function(c) { return c.id !== data.id; });
                catalog.unshift({ id: data.id, name: data.name, updatedAt: data.updatedAt });
                this.saveCatalog(catalog);
                this.saveDraft();
                return true;
            } catch (err) {
                console.error(err);
                return false;
            }
        },

        loadById: function(id) {
            try {
                var raw = localStorage.getItem(this.ITEM_PREFIX + id);
                if (raw) return JSON.parse(raw);
            } catch (e) {}
            return null;
        },

        deleteById: function(id) {
            try {
                localStorage.removeItem(this.ITEM_PREFIX + id);
                var catalog = this.getCatalog().filter(function(c) { return c.id !== id; });
                this.saveCatalog(catalog);
                return true;
            } catch (e) {
                return false;
            }
        },

        saveDraft: function() {
            try {
                var data = this.packState();
                localStorage.setItem(this.DRAFT_KEY, JSON.stringify(data));
            } catch (e) {}
        },

        loadDraft: function() {
            try {
                var raw = localStorage.getItem(this.DRAFT_KEY);
                if (raw) {
                    var data = JSON.parse(raw);
                    if (data && data.script && typeof data.script === 'string' && data.script.indexOf('aspect') !== -1) {
                        return data;
                    }
                }
            } catch (e) {}
            return null;
        },

        exportJson: function() {
            var data = this.packState();
            var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = (data.name.replace(/[^a-zA-Z0-9]/g, '') || 'Signal') + '.json';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        },

        getNetworkCatalog: function() {
            try {
                var raw = localStorage.getItem(this.NET_CATALOG_KEY);
                return raw ? JSON.parse(raw) : [];
            } catch (e) { return []; }
        },

        saveNetworkNamed: function(name) {
            if (!window.NetworkState) return false;
            var data = NetworkState.packNetwork();
            data.id = data.id || ('net_' + Date.now());
            data.networkName = name || data.networkName || 'Rail Network';
            data.updatedAt = new Date().toISOString();
            try {
                localStorage.setItem(this.NET_PREFIX + data.id, JSON.stringify(data));
                var cat = this.getNetworkCatalog().filter(function(c) { return c.id !== data.id; });
                cat.unshift({ id: data.id, name: data.networkName, updatedAt: data.updatedAt });
                localStorage.setItem(this.NET_CATALOG_KEY, JSON.stringify(cat));
                this.saveNetworkDraft();
                return true;
            } catch (e) { return false; }
        },

        loadNetworkById: function(id) {
            try {
                var raw = localStorage.getItem(this.NET_PREFIX + id);
                return raw ? JSON.parse(raw) : null;
            } catch (e) { return null; }
        },

        deleteNetworkById: function(id) {
            try {
                localStorage.removeItem(this.NET_PREFIX + id);
                var cat = this.getNetworkCatalog().filter(function(c) { return c.id !== id; });
                localStorage.setItem(this.NET_CATALOG_KEY, JSON.stringify(cat));
                return true;
            } catch (e) { return false; }
        },

        saveNetworkDraft: function() {
            if (!window.NetworkState) return;
            try {
                localStorage.setItem(this.NET_DRAFT_KEY, JSON.stringify(NetworkState.packNetwork()));
            } catch (e) {}
        },

        loadNetworkDraft: function() {
            try {
                var raw = localStorage.getItem(this.NET_DRAFT_KEY);
                if (raw) {
                    var d = JSON.parse(raw);
                    if (d && d.signals && d.blocks && d.schemaVersion >= 3) return d;
                }
            } catch (e) {}
            return null;
        },

        exportNetworkJson: function() {
            var data = NetworkState.packNetwork();
            var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = ((data.networkName || 'Network').replace(/[^a-zA-Z0-9]/g, '') || 'Network') + '.network.json';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        },

        importFile: function(file, callback) {
            var reader = new FileReader();
            reader.onload = function(e) {
                try {
                    var data = JSON.parse(e.target.result);
                    if (data && (data.version === 2 || (data.signals && data.blocks))) {
                        callback(null, data, true);
                    } else if (data && (data.lamps || data.shapes || data.script)) {
                        callback(null, data, false);
                    } else {
                        callback(new Error('Invalid railway signal or network JSON'));
                    }
                } catch (err) {
                    callback(err);
                }
            };
            reader.onerror = function() {
                callback(new Error('Failed to read file'));
            };
            reader.readAsText(file);
        }
    };

    window.SignalStorage = SignalStorage;
})(window);