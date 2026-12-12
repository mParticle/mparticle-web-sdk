var helpers = {
    arrayToObject: function(array, keyField) {
        var newObj = array.reduce(function(obj, item) {
            obj[item[keyField]] = item;
            return obj;
        }, {});
        return newObj;
    },
    hasOwn: function(obj, key) {
        return Boolean(obj && Object.prototype.hasOwnProperty.call(obj, key));
    },
    isOptedOut: function(common) {
        if (common && common.isOptedOut === true) {
            return true;
        }
        if (common && common.isOptedOut === false) {
            return false;
        }
        if (typeof window !== 'undefined' && window.mParticle) {
            if (
                window.mParticle._Store &&
                window.mParticle._Store.isEnabled === false
            ) {
                return true;
            }
            if (typeof window.mParticle.getInstance === 'function') {
                var instances = window.mParticle._instances;
                if (
                    !instances ||
                    typeof instances !== 'object' ||
                    Object.keys(instances).length <= 1
                ) {
                    try {
                        var instance = window.mParticle.getInstance();
                        if (
                            instance &&
                            instance._Store &&
                            instance._Store.isEnabled === false
                        ) {
                            return true;
                        }
                    } catch (e) {}
                }
            }
        }
        return false;
    },
    isForwardingDisabled: function(common) {
        return Boolean(
            (common && common.isConsentDisabled) || helpers.isOptedOut(common)
        );
    },
    cloneAttributes: function(attributes) {
        var copy = {};
        if (
            !attributes ||
            typeof attributes !== 'object' ||
            Array.isArray(attributes)
        ) {
            return copy;
        }
        for (var key in attributes) {
            if (Object.prototype.hasOwnProperty.call(attributes, key)) {
                copy[key] = attributes[key];
            }
        }
        return copy;
    },
    getUserAttributes: function(event) {
        return helpers.cloneAttributes(event && event.UserAttributes);
    },
    loadScript: function(src, callback, integrity, onError) {
        var script = document.createElement('script');
        script.type = 'text/javascript';
        script.onload = callback;
        if (onError) {
            script.onerror = onError;
        }
        if (integrity) {
            // The browser runs the script only if its bytes match this hash.
            script.integrity = integrity;
            script.crossOrigin = 'anonymous';
        }
        script.src = src;
        document.head.appendChild(script);
        return script;
    },
    getUserId: function(userIdField, event) {
        if (!event) {
            return null;
        }
        if (userIdField === 'mpid') {
            return event.MPID || event.DeviceId;
        }

        var types = window.mParticle && window.mParticle.IdentityType;
        var identityTypeMap = types
            ? {
                  customerId: types.CustomerId,
                  email: types.Email,
                  other: types.Other,
                  other2: types.Other2,
                  other3: types.Other3,
                  other4: types.Other4,
              }
            : null;
        var identityType =
            identityTypeMap && helpers.hasOwn(identityTypeMap, userIdField)
                ? identityTypeMap[userIdField]
                : null;
        var identities = event.UserIdentities || [];
        if (typeof identityType === 'number') {
            for (var i = 0; i < identities.length; i++) {
                if (
                    identities[i] &&
                    identities[i].Type === identityType &&
                    identities[i].Identity
                ) {
                    return identities[i].Identity;
                }
            }
        }

        return event.DeviceId;
    },
};

module.exports = helpers;
