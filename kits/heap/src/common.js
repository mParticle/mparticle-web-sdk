function Common() {
    this.forwardingSuspended = false;
    this.awaitingFilteredRecovery = false;
    this.resetSucceededAwaitingIdentity = false;
    this.resetSucceededSeq = -1;
    this.logoutHandled = false;
    this.pendingLogoutOps = null;
    this.pendingLogoutUser = null;
    this.pendingLogoutBeforeAttrs = null;
    this.lastMpid = null;
}

Common.attrValuesEqual = function(a, b) {
    if (a === b) {
        return true;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
        if (a.length !== b.length) {
            return false;
        }
        for (var i = 0; i < a.length; i++) {
            if (a[i] !== b[i]) {
                return false;
            }
        }
        return true;
    }
    return false;
};

Common.prototype.exampleMethod = function() {
    return 'I am an example';
};

Common.prototype.resetSession = function() {
    this.userAttributes = {};
    this.awaitingFilteredRecovery = false;
    this.resetSucceededAwaitingIdentity = false;
    this.resetSucceededSeq = -1;
    try {
        if (
            typeof window !== 'undefined' &&
            window.heap &&
            typeof window.heap.resetIdentity === 'function'
        ) {
            window.heap.resetIdentity();
            if (typeof this.onHeapReset === 'function') {
                this.onHeapReset();
            }
            this.forwardingSuspended = false;
            return { ok: true };
        }
    } catch (e) {
        this.forwardingSuspended = true;
        return { ok: false, error: e };
    }
    this.forwardingSuspended = true;
    return {
        ok: false,
        error: new Error('Heap resetIdentity is unavailable'),
    };
};

module.exports = Common;
