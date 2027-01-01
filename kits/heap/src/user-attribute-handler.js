/*
The 'mParticleUser' is an object with methods on it to get user Identities and set/get user attributes
Partners can determine what userIds are available to use in their SDK
Call mParticleUser.getUserIdentities() to return an object of userIdentities --> { userIdentities: {customerid: '1234', email: 'email@gmail.com'} }
For more identity types, see http://docs.mparticle.com/developers/sdk/javascript/identity#allowed-identity-types
Call mParticleUser.getMPID() to get mParticle ID
For any additional methods, see http://docs.mparticle.com/developers/sdk/javascript/apidocs/classes/mParticle.Identity.getCurrentUser().html
*/

function UserAttributeHandler(common) {
    this.common = common || {};
}
UserAttributeHandler.prototype.onRemoveUserAttribute = function(
    key,
    mParticleUser
) {
    if (
        this.common.forwardingSuspended ||
        (this.common.sharedResetDeferred &&
            !(
                this.common.hasVerifiedHeapReset &&
                this.common.hasVerifiedHeapReset()
            )) ||
        (this.common.pendingLogoutOps &&
            this.common.isSharedHeapOwnedByOther &&
            this.common.isSharedHeapOwnedByOther())
    ) {
        throw new Error('Heap forwarding suspended until identity is reset');
    }
    if (this.common.pendingLogoutOps) {
        this.common.pendingLogoutOps.push({ type: 'remove', key: key });
        return;
    }
    if (!this.common.userAttributes) {
        this.common.userAttributes = {};
    }

    delete this.common.userAttributes[key];
    window.heap.addUserProperties(this.common.userAttributes);
};
UserAttributeHandler.prototype.onSetUserAttribute = function(
    key,
    value,
    mParticleUser
) {
    if (
        this.common.forwardingSuspended ||
        (this.common.sharedResetDeferred &&
            !(
                this.common.hasVerifiedHeapReset &&
                this.common.hasVerifiedHeapReset()
            )) ||
        (this.common.pendingLogoutOps &&
            this.common.isSharedHeapOwnedByOther &&
            this.common.isSharedHeapOwnedByOther())
    ) {
        throw new Error('Heap forwarding suspended until identity is reset');
    }
    if (this.common.pendingLogoutOps) {
        this.common.pendingLogoutOps.push({
            type: 'set',
            key: key,
            value: value,
        });
        return;
    }
    if (!this.common.userAttributes) {
        this.common.userAttributes = {};
    }

    this.common.userAttributes[key] = value;
    window.heap.addUserProperties(this.common.userAttributes);
};
UserAttributeHandler.prototype.onConsentStateUpdated = function(
    oldState,
    newState,
    mParticleUser
) {};

module.exports = UserAttributeHandler;
