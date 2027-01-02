function Common() {
    this.forwardingSuspended = false;
    this.sharedResetDeferred = false;
    this.awaitingFilteredRecovery = false;
    this.resetSucceededAwaitingIdentity = false;
    this.resetSucceededSeq = -1;
    this.logoutHandled = false;
    this.pendingLogoutOps = null;
    this.pendingLogoutUser = null;
    this.pendingLogoutBeforeAttrs = null;
    this.lastMpid = null;
    this.identifiedMpid = null;
    this.postLogoutEventMpid = null;
    this.postLogoutStore = null;
    this.postLogoutStoreMpid = null;
}

var MAX_SAFE_MPID = 9007199254740991;

Common.hasMpidValue = function(mpid) {
    return mpid !== undefined && mpid !== null && mpid !== '' && mpid !== 0;
};

Common.isValidMpid = function(mpid) {
    if (typeof mpid === 'string') {
        return true;
    }
    if (typeof mpid === 'number') {
        return (
            isFinite(mpid) &&
            Math.floor(mpid) === mpid &&
            Math.abs(mpid) <= MAX_SAFE_MPID
        );
    }
    return false;
};

function toStoredAttrValue(value) {
    return Object.prototype.toString.call(value) === '[object Date]'
        ? value.toJSON()
        : value;
}

Common.attrValuesEqual = function(a, b) {
    a = toStoredAttrValue(a);
    b = toStoredAttrValue(b);
    if (a === b || (a !== a && b !== b)) {
        return true;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
        if (a.length !== b.length) {
            return false;
        }
        for (var i = 0; i < a.length; i++) {
            var ai = toStoredAttrValue(a[i]);
            var bi = toStoredAttrValue(b[i]);
            if (ai !== bi && !(ai !== ai && bi !== bi)) {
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
            this.sharedResetDeferred = false;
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
