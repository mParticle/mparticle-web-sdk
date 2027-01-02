/*
The 'mParticleUser' is an object with methods get user Identities and set/get user attributes
Partners can determine what userIds are available to use in their SDK
Call mParticleUser.getUserIdentities() to return an object of userIdentities --> { userIdentities: {customerid: '1234', email: 'email@gmail.com'} }
For more identity types, see https://docs.mparticle.com/developers/sdk/web/idsync/#supported-identity-types
Call mParticleUser.getMPID() to get mParticle ID
For any additional methods, see https://docs.mparticle.com/developers/sdk/web/core-apidocs/classes/mParticle.Identity.getCurrentUser().html
*/

/*
identityApiRequest has the schema:
{
  userIdentities: {
    customerid: '123',
    email: 'abc'
  }
}
For more userIdentity types, see https://docs.mparticle.com/developers/sdk/web/idsync/#supported-identity-types
*/

var Common = require('./common');

function suspendAfterIdentifyError(common) {
    common.userAttributes = {};
    common.identifiedMpid = null;
    common.forwardingSuspended = true;
    common.sharedResetDeferred = true;
    common.resetSucceededAwaitingIdentity = false;
    common.resetSucceededSeq = -1;
}

function IdentityHandler(common) {
    this.common = common || {};
}
IdentityHandler.prototype.onUserIdentified = function(mParticleUser) {
    if (!mParticleUser || !mParticleUser.getUserIdentities()) {
        return;
    }

    if (this.common.pendingLogoutOps) {
        this.common.pendingLogoutUser = mParticleUser;
    }

    var mpid =
        typeof mParticleUser.getMPID === 'function'
            ? mParticleUser.getMPID()
            : null;
    var identitiesObject = mParticleUser.getUserIdentities();
    var identity =
        identitiesObject &&
        identitiesObject.userIdentities &&
        identitiesObject.userIdentities[this.common.userIdentificationType];

    if (
        this.common.lastMpid !== null &&
        this.common.lastMpid !== undefined &&
        mpid !== null &&
        mpid !== undefined &&
        mpid !== this.common.lastMpid
    ) {
        var nextUserAttributes = {};
        if (
            identity &&
            !this.common.forwardingSuspended &&
            this.common.userAttributes &&
            typeof mParticleUser.getAllUserAttributes === 'function'
        ) {
            try {
                var incomingAttributes = mParticleUser.getAllUserAttributes();
                if (
                    incomingAttributes &&
                    typeof incomingAttributes === 'object'
                ) {
                    var cachedKeys = Object.keys(this.common.userAttributes);
                    for (var i = 0; i < cachedKeys.length; i++) {
                        var key = cachedKeys[i];
                        if (
                            Object.prototype.hasOwnProperty.call(
                                incomingAttributes,
                                key
                            ) &&
                            Common.attrValuesEqual(
                                incomingAttributes[key],
                                this.common.userAttributes[key]
                            )
                        ) {
                            nextUserAttributes[
                                key
                            ] = this.common.userAttributes[key];
                        }
                    }
                }
            } catch (e) {
                nextUserAttributes = {};
            }
        }
        this.common.userAttributes = nextUserAttributes;
    }
    var userChanged =
        Common.hasMpidValue(this.common.lastMpid) &&
        Common.hasMpidValue(mpid) &&
        String(mpid) !== String(this.common.lastMpid);
    if (
        userChanged &&
        typeof this.common.clearDeferredIncomingAttrs === 'function'
    ) {
        this.common.clearDeferredIncomingAttrs(mpid);
    }
    if (
        userChanged &&
        !identity &&
        !this.common.pendingLogoutOps &&
        this.common.resolveUserChange
    ) {
        this.common.resolveUserChange();
        if (this.common.forwardingSuspended) {
            this.common.sharedResetDeferred = true;
        }
    }
    if (mpid !== null && mpid !== undefined) {
        this.common.lastMpid = mpid;
        this.common.identifiedMpid = mpid;
    }
    if (userChanged || this.common.postLogoutEventMpid !== null) {
        if (typeof this.common.recordPostLogoutEventGuard === 'function') {
            this.common.recordPostLogoutEventGuard(mpid);
        } else {
            this.common.postLogoutEventMpid = Common.hasMpidValue(mpid)
                ? mpid
                : null;
        }
    }

    if (identity) {
        if (
            this.common.forwardingSuspended ||
            this.common.sharedResetDeferred
        ) {
            this.common.userAttributes = {};
        }
        try {
            window.heap.identify(identity);
        } catch (e) {
            suspendAfterIdentifyError(this.common);
            throw e;
        }
        if (typeof this.common.onHeapIdentify === 'function') {
            this.common.onHeapIdentify();
        }
        if (
            this.common.forwardingSuspended ||
            this.common.sharedResetDeferred
        ) {
            this.common.forwardingSuspended = false;
            this.common.sharedResetDeferred = false;
            this.common.awaitingFilteredRecovery = false;
            this.common.resetSucceededAwaitingIdentity = false;
            this.common.resetSucceededSeq = -1;
        }
        if (typeof this.common.replayDeferredIncomingAttrs === 'function') {
            this.common.replayDeferredIncomingAttrs();
        }
    } else if (
        this.common.forwardingSuspended ||
        this.common.sharedResetDeferred
    ) {
        if (
            (this.common.shouldDeferSharedReset &&
                this.common.shouldDeferSharedReset()) ||
            (this.common.sharedResetDeferred &&
                this.common.isSharedHeapOwnedByOther &&
                this.common.isSharedHeapOwnedByOther())
        ) {
            if (typeof this.common.clearDeferredIncomingAttrs === 'function') {
                this.common.clearDeferredIncomingAttrs(mpid);
            }
            return;
        }
        if (
            this.common.canTrustResetSuccess &&
            this.common.canTrustResetSuccess()
        ) {
            this.common.resetSucceededAwaitingIdentity = false;
            this.common.resetSucceededSeq = -1;
            this.common.forwardingSuspended = false;
            this.common.sharedResetDeferred = false;
            this.common.awaitingFilteredRecovery = false;
            if (typeof this.common.replayDeferredIncomingAttrs === 'function') {
                this.common.replayDeferredIncomingAttrs();
            }
            return;
        }
        var result = this.common.resetSession();
        if (!result.ok) {
            throw result.error;
        }
        if (typeof this.common.replayDeferredIncomingAttrs === 'function') {
            this.common.replayDeferredIncomingAttrs();
        }
    } else if (typeof this.common.replayDeferredIncomingAttrs === 'function') {
        this.common.replayDeferredIncomingAttrs();
    }
};
IdentityHandler.prototype.onIdentifyComplete = function(
    mParticleUser,
    identityApiRequest
) {};
IdentityHandler.prototype.onLoginComplete = function(
    mParticleUser,
    identityApiRequest
) {};
IdentityHandler.prototype.onLogoutComplete = function(
    mParticleUser,
    identityApiRequest
) {
    if (this.common.pendingLogoutOps && mParticleUser) {
        this.common.pendingLogoutUser = mParticleUser;
    }
    var mpid = null;
    if (mParticleUser) {
        try {
            if (typeof mParticleUser.getMPID === 'function') {
                mpid = mParticleUser.getMPID();
            }
        } catch (e) {
            mpid = null;
        }
    }
    if (mpid !== null && mpid !== undefined) {
        this.common.lastMpid = mpid;
        this.common.identifiedMpid = mpid;
    }
    if (typeof this.common.recordPostLogoutEventGuard === 'function') {
        this.common.recordPostLogoutEventGuard(mpid);
    } else {
        this.common.postLogoutEventMpid = Common.hasMpidValue(mpid)
            ? mpid
            : null;
    }
    if (this.common.logoutHandled) {
        this.common.logoutHandled = false;
        return;
    }

    if (
        this.common.sharedResetDeferred &&
        this.common.isSharedHeapOwnedByOther &&
        this.common.isSharedHeapOwnedByOther()
    ) {
        this.common.userAttributes = {};
        return;
    }

    if (
        this.common.shouldDeferSharedReset &&
        this.common.shouldDeferSharedReset()
    ) {
        this.common.userAttributes = {};
        this.common.forwardingSuspended = true;
        this.common.awaitingFilteredRecovery = false;
        this.common.resetSucceededAwaitingIdentity = false;
        this.common.resetSucceededSeq = -1;
        return;
    }

    var result = this.common.resetSession();
    if (!result.ok) {
        throw result.error;
    }
};
IdentityHandler.prototype.onModifyComplete = function(
    mParticleUser,
    identityApiRequest
) {};

/*  In previous versions of the mParticle web SDK, setting user identities on
    kits is only reachable via the onSetUserIdentity method below. We recommend
    filling out `onSetUserIdentity` for maximum compatibility
*/
IdentityHandler.prototype.onSetUserIdentity = function(
    forwarderSettings,
    id,
    type
) {
    if (this.common.userIdentificationType === type) {
        if (
            this.common.forwardingSuspended ||
            this.common.sharedResetDeferred
        ) {
            if (!id) {
                throw new Error(
                    'Heap forwarding suspended until identity is reset'
                );
            }
            this.common.userAttributes = {};
        }
        try {
            window.heap.identify(id);
        } catch (e) {
            suspendAfterIdentifyError(this.common);
            throw e;
        }
        if (typeof this.common.onHeapIdentify === 'function') {
            this.common.onHeapIdentify();
        }
        if (
            id &&
            (this.common.forwardingSuspended || this.common.sharedResetDeferred)
        ) {
            this.common.forwardingSuspended = false;
            this.common.sharedResetDeferred = false;
            this.common.awaitingFilteredRecovery = false;
            this.common.resetSucceededAwaitingIdentity = false;
            this.common.resetSucceededSeq = -1;
        }
        if (typeof this.common.replayDeferredIncomingAttrs === 'function') {
            this.common.replayDeferredIncomingAttrs();
        }
    }
};

module.exports = IdentityHandler;
