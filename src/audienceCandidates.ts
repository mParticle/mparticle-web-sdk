import { isObject, isString } from './utils';
import { hasTargetingOptOut } from './targetingOptOut';
import { IAudienceMemberships } from './audienceManager';
import { IMParticleWebSDKInstance } from './mp-instance';
import { AsyncUploader, FetchUploader, XHRUploader } from './uploaders';

export interface IAudienceCandidateIdentity {
    type: string;
    value: string;
    encoding?: string;
    applicationId?: number;
}

/** Only explicitly supplied signals are sent. The SDK does not collect additional profile data. */
export interface IAudienceCandidatesOptions {
    userIdentities?: IAudienceCandidateIdentity[];
    deviceIdentities?: IAudienceCandidateIdentity[];
    userAttributes?: Record<string, string | string[] | null>;
    ip?: string;
    httpHeaderUserAgent?: string;
    roktClickId?: string;
}

export type AudienceCandidatesError =
    | 'disabled'
    | 'consent_denied'
    | 'invalid_options'
    | 'http_error'
    | 'network_error'
    | 'invalid_response'
    | 'user_changed';

export type IAudienceCandidatesResult = {
    /** Zero denotes a locally rejected, discarded or unanswered request. */
    httpCode: number;
} & (
    | (IAudienceMemberships & { error?: undefined })
    | { error: AudienceCandidatesError; currentAudienceMemberships?: undefined }
);

export type AudienceCandidatesCallback = (result: IAudienceCandidatesResult) => void;

type CandidatesInstance = Pick<
    IMParticleWebSDKInstance,
    '_Store' | '_Helpers' | '_CookieConsentManager' | 'Identity' | 'Logger'
>;

function targetingAllowed(instance: CandidatesInstance): boolean {
    const consent = instance._CookieConsentManager;
    const user = instance.Identity.getCurrentUser();
    const state = user && user.getConsentState();
    const ccpa = state && state.getCCPAConsentState();
    return (
        instance._Helpers.canLog() &&
        !(ccpa && ccpa.Consented === true) &&
        !hasTargetingOptOut(consent)
    );
}

function available(instance: CandidatesInstance): boolean {
    const store = instance._Store;
    return (
        !!store &&
        store.configurationLoaded &&
        !store.webviewBridgeEnabled &&
        store.isInitialized
    );
}

function validIdentities(identities: IAudienceCandidateIdentity[]): boolean {
    return (
        identities === undefined ||
        (Array.isArray(identities) &&
            Array.from(identities).every(
                identity =>
                    identity &&
                    isString(identity.type) &&
                    identity.type.length > 0 &&
                    isString(identity.value) &&
                    identity.value.length > 0 &&
                    (identity.encoding === undefined ||
                        (isString(identity.encoding) && identity.encoding.length > 0)) &&
                    (identity.applicationId === undefined ||
                        (Number.isInteger(identity.applicationId) && identity.applicationId > 0))
            ))
    );
}

/** Requests candidate audiences independently of getUserAudiences and the current user's MPID. */
export function getAudienceCandidates(
    instance: CandidatesInstance,
    options: IAudienceCandidatesOptions,
    callback: AudienceCandidatesCallback
): Promise<void> {
    if (typeof callback !== 'function') {
        if (instance.Logger) {
            instance.Logger.error('getAudienceCandidates requires a callback.');
        }
        return Promise.resolve();
    }

    const store = instance._Store;
    const manager = typeof window !== 'undefined' && window.mParticle;
    const netErr = (): IAudienceCandidatesResult => ({
        httpCode: 0,
        error: 'network_error',
    });
    const invokeCb = (res: IAudienceCandidatesResult): void => {
        try {
            callback(res);
        } catch (e) {
            if (instance.Logger) {
                instance.Logger.error(
                    'Error invoking audience candidates callback.'
                );
            }
        }
    };
    let result: IAudienceCandidatesResult | Promise<IAudienceCandidatesResult>;
    let stateError: () => AudienceCandidatesError | undefined;
    try {
        if (typeof window === 'undefined' || !available(instance)) {
            result = { httpCode: 0, error: 'disabled' };
        } else if (!targetingAllowed(instance)) {
            result = { httpCode: 0, error: 'consent_denied' };
        } else if (
            !options ||
            typeof options !== 'object' ||
            Array.isArray(options) ||
            !validIdentities(options.userIdentities) ||
            !validIdentities(options.deviceIdentities) ||
            ['ip', 'httpHeaderUserAgent', 'roktClickId'].some(
                key => options[key] !== undefined && !isString(options[key])
            ) ||
            (options.userAttributes !== undefined &&
                (!isObject(options.userAttributes) ||
                    Object.values(options.userAttributes).some(
                        value =>
                            value !== null &&
                            !isString(value) &&
                            !(Array.isArray(value) && Array.from(value).every(isString))
                    )))
        ) {
            result = { httpCode: 0, error: 'invalid_options' };
        } else {
            const mpid = store.mpid;
            const isLoggedIn = store.isLoggedIn;
            stateError = (): AudienceCandidatesError | undefined => {
                if (manager !== window.mParticle || store !== instance._Store || mpid !== store.mpid || isLoggedIn !== store.isLoggedIn) {
                    return 'user_changed';
                }
                if (!available(instance)) {
                    return 'disabled';
                }
                if (!targetingAllowed(instance)) {
                    return 'consent_denied';
                }
                return undefined;
            };
            const identities = (values: IAudienceCandidateIdentity[]) =>
                values &&
                values.map(identity => ({
                    type: identity.type,
                    value: identity.value,
                    encoding: identity.encoding,
                    application_id: identity.applicationId,
                }));
            const config = instance._Store.SDKConfig;
            const url = `https://${config.userAudienceUrl}${instance._Store.devToken}/audiencecandidates`;
            const api: AsyncUploader = window.fetch ? new FetchUploader(url) : new XHRUploader(url);
            const payload = {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    environment_type: config.isDevelopmentMode ? 'development' : 'production',
                    user_identities: identities(options.userIdentities),
                    device_identities: identities(options.deviceIdentities),
                    user_attributes: options.userAttributes,
                    ip: options.ip,
                    http_header_user_agent: options.httpHeaderUserAgent,
                    rokt_click_id: options.roktClickId,
                }),
            };
            const rejection = stateError();
            if (rejection) {
                result = { httpCode: 0, error: rejection };
            } else {
                result = api.upload(payload).then((response): IAudienceCandidatesResult | Promise<IAudienceCandidatesResult> => {
                    const httpCode = response.status;
                    if (httpCode !== 200) {
                        return { httpCode, error: httpCode === 0 ? 'network_error' : 'http_error' };
                    }
                    return Promise.resolve().then(() =>
                        typeof response.json === 'function'
                            ? response.json()
                            : JSON.parse(((response as unknown) as XMLHttpRequest).responseText)
                    ).then(body => {
                        if (!body || !Array.isArray(body.audience_memberships)) {
                            throw new Error();
                        }
                        return {
                            httpCode,
                            currentAudienceMemberships: body.audience_memberships.map(audience => {
                                if (!audience || !Number.isInteger(audience.audience_id) || audience.audience_id <= 0) {
                                    throw new Error();
                                }
                                return { audience_id: audience.audience_id };
                            }),
                        };
                    }).catch((): IAudienceCandidatesResult => ({ httpCode, error: 'invalid_response' }));
                });
            }
        }
        return Promise.resolve(result)
            .catch(netErr)
            .then((resolved) => {
                let finalResult = resolved;
                try {
                    const rejection = stateError && stateError();
                    if (rejection) {
                        finalResult = { httpCode: 0, error: rejection };
                    }
                } catch (e) {
                    finalResult = netErr();
                }
                invokeCb(finalResult);
            });
    } catch (e) {
        // Setup can fail before awaiting a request; callbacks must still be asynchronous.
        return Promise.resolve().then(() => invokeCb(netErr()));
    }
}
