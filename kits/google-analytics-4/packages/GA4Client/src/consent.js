var googleConsentValues = {
    // Server Integration uses 'Unspecified' as a value when the setting is 'not set'.
    // However, this is not used by Google's Web SDK. We are referencing it here as a comment
    // as a record of this distinction and for posterity.
    // If Google ever adds this for web, the line can just be uncommented to support this.
    //
    // Docs:
    // Web: https://developers.google.com/tag-platform/gtagjs/reference#consent
    // S2S: https://developers.google.com/google-ads/api/reference/rpc/v15/ConsentStatusEnum.ConsentStatus
    //
    // Unspecified: 'unspecified',
    Denied: 'denied',
    Granted: 'granted',
};

// Declares list of valid Google Consent Properties
var googleConsentProperties = [
    'ad_storage',
    'ad_user_data',
    'ad_personalization',
    'analytics_storage',
    'functionality_storage',
    'personalization_storage',
    'security_storage',
];

function ConsentHandler(common) {
    this.common = common || {};
}

ConsentHandler.prototype.getUserConsentState = function(user) {
    var userConsentState = {};
    var currentUser = user;

    if (
        typeof user === 'undefined' &&
        typeof mParticle !== 'undefined' &&
        mParticle.Identity &&
        mParticle.Identity.getCurrentUser
    ) {
        currentUser = mParticle.Identity.getCurrentUser();
    }

    if (!currentUser || !currentUser.getConsentState) {
        return {};
    }

    var consentState = currentUser.getConsentState();

    if (consentState && consentState.getGDPRConsentState) {
        userConsentState = consentState.getGDPRConsentState();
    }

    return userConsentState;
};

ConsentHandler.prototype.getRevokedConsentPayload = function(user) {
    var payload = {};
    var i;
    var key;

    if (this.common.consentPayloadDefaults) {
        var defaultKeys = Object.keys(this.common.consentPayloadDefaults);
        for (i = 0; i < defaultKeys.length; i++) {
            key = defaultKeys[i];
            if (googleConsentProperties.indexOf(key) !== -1) {
                payload[key] = googleConsentValues.Denied;
            }
        }
    }

    if (this.common.sentConsentProperties) {
        var sentKeys = Object.keys(this.common.sentConsentProperties);
        for (i = 0; i < sentKeys.length; i++) {
            key = sentKeys[i];
            if (googleConsentProperties.indexOf(key) !== -1) {
                payload[key] = googleConsentValues.Denied;
            }
        }
    }

    if (this.common.consentPayloadAsString) {
        try {
            var previousPayload = JSON.parse(
                this.common.consentPayloadAsString
            );
            if (previousPayload && typeof previousPayload === 'object') {
                var previousKeys = Object.keys(previousPayload);
                for (i = 0; i < previousKeys.length; i++) {
                    key = previousKeys[i];
                    if (googleConsentProperties.indexOf(key) !== -1) {
                        payload[key] = googleConsentValues.Denied;
                    }
                }
            }
        } catch (e) {
            // Ignore malformed prior consent payload string
        }
    }

    var mappings = this.common.consentMappings;
    if (mappings && mappings.length > 0) {
        var consentState =
            arguments.length > 0
                ? this.getUserConsentState(user)
                : this.getUserConsentState();

        for (i = 0; i < mappings.length; i++) {
            var mappingEntry = mappings[i];
            var mpMappedConsentName = mappingEntry.map.toLowerCase();
            var googleMappedConsentName = mappingEntry.value;

            if (
                consentState[mpMappedConsentName] &&
                googleConsentProperties.indexOf(googleMappedConsentName) !== -1
            ) {
                payload[googleMappedConsentName] = googleConsentValues.Denied;
            }
        }
    }

    return payload;
};

ConsentHandler.prototype.getConsentSettings = function() {
    var consentSettings = {};

    var googleToMpConsentSettingsMapping = {
        ad_user_data: 'defaultAdUserDataConsentSDK',
        ad_personalization: 'defaultAdPersonalizationConsentSDK',
        ad_storage: 'defaultAdStorageConsentSDK',
        analytics_storage: 'defaultAnalyticsStorageConsentSDK',
        functionality_storage: 'defaultFunctionalityStorageConsentSDK',
        personalization_storage: 'defaultPersonalizationStorageConsentSDK',
        security_storage: 'defaultSecurityStorageConsentSDK',
    };

    var forwarderSettings = this.common.forwarderSettings;

    Object.keys(googleToMpConsentSettingsMapping).forEach(function(
        googleConsentKey
    ) {
        var mpConsentSettingKey =
            googleToMpConsentSettingsMapping[googleConsentKey];
        var googleConsentValuesKey = forwarderSettings[mpConsentSettingKey];

        if (googleConsentValuesKey && mpConsentSettingKey) {
            consentSettings[googleConsentKey] =
                googleConsentValues[googleConsentValuesKey];
        }
    });

    return consentSettings;
};

ConsentHandler.prototype.generateConsentStatePayloadFromMappings = function(
    consentState,
    mappings
) {
    if (!mappings) return {};

    var payload = this.common.cloneObject(this.common.consentPayloadDefaults);

    for (var i = 0; i <= mappings.length - 1; i++) {
        var mappingEntry = mappings[i];

        // Although consent purposes can be inputted into the UI in any casing
        // the SDK will automatically lowercase them to prevent pseudo-duplicate
        // consent purposes, so we call `toLowerCase` on the consentMapping purposes here
        var mpMappedConsentName = mappingEntry.map.toLowerCase();
        var googleMappedConsentName = mappingEntry.value;

        if (
            consentState[mpMappedConsentName] &&
            googleConsentProperties.indexOf(googleMappedConsentName) !== -1
        ) {
            payload[googleMappedConsentName] = consentState[mpMappedConsentName]
                .Consented
                ? googleConsentValues.Granted
                : googleConsentValues.Denied;
        }
    }

    return payload;
};

module.exports = ConsentHandler;
