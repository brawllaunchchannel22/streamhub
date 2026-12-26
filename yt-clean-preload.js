/**
 * Preload script injected ONLY into the isolated YouTube <webview> (nodeIntegration: false).
 * Prunes ad payloads (adPlacements, playerAds, adSlots) BEFORE YouTube's player reads them
 * (same mechanism as uBlock Origin / Brave) so videos start immediately with zero ads and zero black wait.
 */
(function () {
    'use strict';

    var AD_KEYS = ['adPlacements', 'playerAds', 'adSlots'];

    function stripAds(obj, depth) {
        if (!obj || typeof obj !== 'object' || depth > 4) return obj;
        for (var i = 0; i < AD_KEYS.length; i++) {
            var k = AD_KEYS[i];
            if (k in obj) {
                try {
                    if (Array.isArray(obj[k])) obj[k] = [];
                    else delete obj[k];
                } catch (_) {}
            }
        }
        if (obj.playerResponse && typeof obj.playerResponse === 'object') {
            stripAds(obj.playerResponse, depth + 1);
        }
        if (Array.isArray(obj)) {
            for (var j = 0; j < Math.min(obj.length, 10); j++) {
                if (obj[j] && obj[j].playerResponse) stripAds(obj[j].playerResponse, depth + 1);
            }
        }
        return obj;
    }

    // 1) Trap window.ytInitialPlayerResponse before YouTube's inline <script> executes
    try {
        var _ytInitPR;
        Object.defineProperty(window, 'ytInitialPlayerResponse', {
            configurable: true,
            get: function () { return _ytInitPR; },
            set: function (val) { _ytInitPR = stripAds(val, 0); }
        });
    } catch (_) {}

    // 2) Fast-path JSON.parse pruning (only inspects strings that actually contain YouTube ad/player keys)
    try {
        var origParse = JSON.parse;
        JSON.parse = function (text) {
            var res = origParse.apply(this, arguments);
            if (typeof text === 'string' && text.length > 200 && (
                text.indexOf('adPlacements') !== -1 ||
                text.indexOf('playerAds') !== -1 ||
                text.indexOf('adSlots') !== -1 ||
                text.indexOf('playerResponse') !== -1
            )) {
                if (res && typeof res === 'object') stripAds(res, 0);
            }
            return res;
        };
    } catch (_) {}

    // 3) Prune Response.prototype.json (for /youtubei/v1/player SPA navigations)
    try {
        var origJson = Response.prototype.json;
        Response.prototype.json = function () {
            return origJson.apply(this, arguments).then(function (data) {
                return stripAds(data, 0);
            });
        };
    } catch (_) {}

    // 4) Prune XHR JSON responses containing ad payloads
    try {
        var origOpen = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function (_method, url) {
            this.__shUrl = String(url || '');
            return origOpen.apply(this, arguments);
        };
        var origResponseDesc = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, 'responseText');
        if (origResponseDesc && origResponseDesc.get) {
            Object.defineProperty(XMLHttpRequest.prototype, 'responseText', {
                configurable: true,
                get: function () {
                    var txt = origResponseDesc.get.call(this);
                    if (txt && this.__shUrl && this.__shUrl.indexOf('/youtubei/v1/player') !== -1 &&
                        (txt.indexOf('adPlacements') !== -1 || txt.indexOf('playerAds') !== -1 || txt.indexOf('adSlots') !== -1)) {
                        try {
                            return JSON.stringify(stripAds(JSON.parse(txt), 0));
                        } catch (_) {}
                    }
                    return txt;
                }
            });
        }
    } catch (_) {}
})();
