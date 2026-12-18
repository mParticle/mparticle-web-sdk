import Constants, { HTTP_ACCEPTED, HTTP_BAD_REQUEST, HTTP_OK, HTTP_SERVER_ERROR } from './constants';
import {
    AsyncUploader,
    FetchUploader,
    XHRUploader,
    IFetchPayload,
} from './uploaders';
import { CACHE_HEADER, IKnownIdentities } from './identity-utils';
import { obfuscateData, parseNumber, valueof, getErrorMessage, encodeMPID } from './utils';
import {
    IAliasCallback,
    IAliasNetworkRequest,
    IdentityAPIMethod,
    IIdentity,
    IIdentityAPIRequestData,
    IIdentityAPIModifyRequestData,
} from './identity.interfaces';
import {
    IdentityApiData,
    MPID,
} from '@mparticle/web-sdk';
import {
    IdentityCallback,
    IdentityResultBody,
    IIdentityResponse,
} from './identity-user-interfaces';
import { IMParticleWebSDKInstance } from './mp-instance';
import { ErrorCodes, WSDKErrorSeverity } from './reporting/types';
import { onIdentityRequestSettled } from './privacyTransitions';

const { HTTPCodes, Messages, IdentityMethods } = Constants;

const { Modify, Logout } = IdentityMethods;

export interface IIdentityApiClient {
    sendAliasRequest: (
        aliasRequest: IAliasNetworkRequest,
        aliasCallback: IAliasCallback
    ) => Promise<void>;
    sendIdentityRequest: (
        identityApiRequest: IIdentityAPIRequestData | IIdentityAPIModifyRequestData,
        method: IdentityAPIMethod,
        callback: IdentityCallback,
        originalIdentityApiData: IdentityApiData,
        parseIdentityResponse: IIdentity['parseIdentityResponse'],
        mpid: MPID,
        knownIdentities?: IKnownIdentities
    ) => Promise<void>;
    getUploadUrl: (method: IdentityAPIMethod, mpid: MPID) => string;
    getIdentityResponseFromFetch: (
        response: Response,
        responseBody: IdentityResultBody
    ) => IIdentityResponse;
    getIdentityResponseFromXHR: (response: XMLHttpRequest) => IIdentityResponse;
}

// A successfull Alias request will return a 202 with no body
export interface IAliasResponseBody {}

interface IdentityApiRequestPayload extends IFetchPayload {
    headers: {
        Accept: string;
        'Content-Type': string;
        'x-mp-key': string;
    };
}

type HTTP_STATUS_CODES = typeof HTTP_OK | typeof HTTP_ACCEPTED;

interface IdentityApiError {
    code: string;
    message: string;
}

interface IdentityApiErrorResponse {
    Errors: IdentityApiError[],
    ErrorCode: string,
    StatusCode: valueof<HTTP_STATUS_CODES>;
    RequestId: string;
}

// All Identity Api Responses have the same structure, except for Alias
interface IAliasErrorResponse extends IdentityApiError {}

export default function IdentityAPIClient(
    this: IIdentityApiClient,
    mpInstance: IMParticleWebSDKInstance
) {
    const getUploader = (url: string): AsyncUploader =>
        window.fetch ? new FetchUploader(url) : new XHRUploader(url);

    this.sendAliasRequest = function(
        aliasRequest: IAliasNetworkRequest,
        aliasCallback: IAliasCallback
    ): Promise<void> {
        let uploadPayload: IFetchPayload;
        let uploader: AsyncUploader;
        const { Logger } = mpInstance;
        const { invokeAliasCallback } = mpInstance._Helpers;
        try {
            const { aliasUrl } = mpInstance._Store.SDKConfig;
            const { devToken: apiKey } = mpInstance._Store;

            Logger.verbose(Messages.InformationMessages.SendAliasHttp);

            // https://go.mparticle.com/work/SQDSDKS-6750
            uploader = getUploader(`https://${aliasUrl}${apiKey}/Alias`);

            // https://go.mparticle.com/work/SQDSDKS-6568
            uploadPayload = {
                method: 'post',
                headers: {
                    Accept: 'text/plain;charset=UTF-8',
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(aliasRequest),
            };
        } catch (e) {
            return Promise.reject(e);
        }

        const finish = (status: number, message: string, errorMessage?: string) => {
            Logger.verbose(message);
            invokeAliasCallback(aliasCallback, status, errorMessage);
        };

        const handleErr = (e: unknown) => {
            const errorMessage = getErrorMessage(e);
            Logger.error('Error sending alias request to mParticle servers. ' + errorMessage);
            invokeAliasCallback(
                aliasCallback,
                HTTPCodes.noHttpCoverage,
                errorMessage
            );
        };

        try {
            return Promise.resolve(uploader.upload(uploadPayload))
                .then((response: Response): Promise<void> | void => {
                    const status = response.status;
                    if (status === HTTP_ACCEPTED || status === HTTP_OK) {
                        // https://go.mparticle.com/work/SQDSDKS-6670
                        finish(
                            status,
                            'Received Alias Response from server: ' + JSON.stringify(status)
                        );
                        return undefined;
                    }
                    if (status === HTTP_BAD_REQUEST) {
                        const bodyPromise: Promise<IAliasResponseBody | undefined> = response.json
                            ? Promise.resolve()
                                  .then(() => response.json())
                                  .catch(() => {
                                      Logger.verbose('The request has no response body');
                                      return undefined;
                                  })
                            : Promise.resolve(
                                  ((response as unknown) as XMLHttpRequest).responseText
                                      ? JSON.parse(((response as unknown) as XMLHttpRequest).responseText)
                                      : ''
                              );
                        return bodyPromise.then((aliasResponseBody) => {
                            const errorResponse: IAliasErrorResponse = aliasResponseBody as unknown as IAliasErrorResponse;
                            const errorMessage =
                                errorResponse && errorResponse.message
                                    ? errorResponse.message
                                    : undefined;
                            let message =
                                'Issue with sending Alias Request to mParticle Servers, received HTTP Code of ' +
                                status;
                            if (errorResponse && errorResponse.code) {
                                message += ' - ' + errorResponse.code;
                            }
                            finish(status, message, errorMessage);
                        });
                    }
                    throw new Error('Received HTTP Code of ' + status);
                })
                .catch(handleErr);
        } catch (e) {
            handleErr(e);
            return Promise.resolve();
        }
    };

    this.sendIdentityRequest = function(
        identityApiRequest: IIdentityAPIRequestData | IIdentityAPIModifyRequestData,
        method: IdentityAPIMethod,
        callback: IdentityCallback,
        originalIdentityApiData: IdentityApiData,
        parseIdentityResponse: IIdentity['parseIdentityResponse'],
        mpid: MPID,
        knownIdentities?: IKnownIdentities
    ): Promise<void> {
        const store = mpInstance._Store;
        const rokt = mpInstance._RoktManager;
        const markTiming = (suffix: string) => {
            if (rokt && rokt.isInitialized) {
                mpInstance.captureTiming(
                    `${store.identifyRequestCount}-identityRequest${suffix}`
                );
            }
        };
        const { invokeCallback } = mpInstance._Helpers;
        const { Logger, _ErrorReportingDispatcher: errorReporter } = mpInstance;
        const failIdentity = (errorMessage: string, runFailureQueue?: boolean) => {
            if (rokt && rokt._onIdentityComplete) {
                rokt._onIdentityComplete(true, method === Logout);
            }
            invokeCallback(callback, HTTPCodes.noHttpCoverage, errorMessage);
            if (runFailureQueue && mpInstance.processQueueOnIdentityFailure) {
                mpInstance.processQueueOnIdentityFailure();
            }
            if (rokt && rokt.processMessageQueue) {
                rokt.processMessageQueue();
            }
        };

        let previousMPID: MPID | null;
        let uploader: AsyncUploader;
        let fetchPayload: IdentityApiRequestPayload;
        try {
            if (rokt && rokt.isInitialized) {
                store.identifyRequestCount = (store.identifyRequestCount || 0) + 1;
                markTiming('Start');
            }
            Logger.verbose(Messages.InformationMessages.SendIdentityBegin);
            if (!identityApiRequest) {
                Logger.error(Messages.ErrorMessages.APIRequestEmpty);
                return Promise.resolve();
            }
            Logger.verbose(Messages.InformationMessages.SendIdentityHttp);

            if (store.identityCallInFlight) {
                invokeCallback(
                    callback,
                    HTTPCodes.activeIdentityRequest,
                    'There is currently an Identity request processing. Please wait for this to return before requesting again'
                );
                return Promise.resolve();
            }

            previousMPID = mpid || null;
            uploader = getUploader(this.getUploadUrl(method, mpid));

            // https://go.mparticle.com/work/SQDSDKS-6568
            fetchPayload = {
                method: 'post',
                headers: {
                    Accept: 'text/plain;charset=UTF-8',
                    'Content-Type': 'application/json',
                    'x-mp-key': store.devToken,
                },
                body: JSON.stringify(identityApiRequest),
            };
        } catch (err) {
            return Promise.reject(err);
        }

        store.identityCallInFlight = true;

        const onError = (err: unknown) => {
            store.identityCallInFlight = false;
            store.identityCallFailed = true;
            markTiming('End');

            const errorMessage = getErrorMessage(err);
            const msg = 'Error sending identity request to servers - ' + errorMessage;
            Logger.error(msg);
            if (errorReporter) {
                errorReporter.report({
                    message: msg,
                    code: ErrorCodes.IDENTITY_REQUEST,
                    severity: WSDKErrorSeverity.ERROR,
                });
            }

            // Clear wait state before invokeCallback and drain after so a callback that
            // starts another identity request is not blocked by a queued selectPlacements.
            failIdentity(errorMessage, true);
        };

        const settle = () => {
            // An initial identify deferred behind this request can run now.
            onIdentityRequestSettled(mpInstance);
        };

        const handleParsed = (identityResponse: IIdentityResponse) => {
            let message: string | undefined;
            if (identityResponse.status === HTTP_BAD_REQUEST) {
                const errorResponse: IdentityApiErrorResponse = identityResponse.responseText as unknown as IdentityApiErrorResponse;
                message = 'Issue with sending Identity Request to mParticle Servers, received HTTP Code of ' + identityResponse.status;

                if (errorResponse && errorResponse.Errors) {
                    const errorMessage = errorResponse.Errors.map((error) => error.message).join(', ');
                    message += ' - ' + errorMessage;
                }
            } else if (Logger.isVerbose()) {
                const responseText = identityResponse.responseText;
                let responseToLog = responseText;
                if (!store.SDKConfig.isDevelopmentMode && responseText && responseText.matched_identities) {
                    responseToLog = {
                        ...responseText,
                        matched_identities: obfuscateData(responseText.matched_identities),
                    };
                }
                message = 'Received Identity Response from server: ' + JSON.stringify(responseToLog);
            }

            store.identityCallInFlight = false;
            store.identityCallFailed = false;

            if (message) {
                Logger.verbose(message);
            }
            markTiming('End');
            parseIdentityResponse(
                identityResponse,
                previousMPID,
                callback,
                originalIdentityApiData,
                method,
                knownIdentities,
                false
            );
        };

        try {
            return Promise.resolve(uploader.upload(fetchPayload))
                .then((response: Response): Promise<void> | void => {
                    const status = response.status;
                    if (status === HTTP_ACCEPTED || status === HTTP_OK || status === HTTP_BAD_REQUEST) {
                        if (response.json) {
                            // https://go.mparticle.com/work/SQDSDKS-6568
                            // FetchUploader returns the response as a JSON object that we have to await
                            return Promise.resolve(response.json()).then((responseBody: IdentityResultBody) =>
                                handleParsed(this.getIdentityResponseFromFetch(response, responseBody))
                            );
                        }
                        handleParsed(
                            this.getIdentityResponseFromXHR((response as unknown) as XMLHttpRequest)
                        );
                        return undefined;
                    }
                    const errorMessage = 'Received HTTP Code of ' + status;
                    if (status >= HTTP_SERVER_ERROR) {
                        throw new Error(errorMessage);
                    }

                    store.identityCallInFlight = false;
                    store.identityCallFailed = false;
                    Logger.error('Error sending identity request to servers - ' + errorMessage);
                    // Clear the failed request's wait state and notify the kit before invokeCallback
                    // so a callback that starts a retry gets a fresh wait, then drain after invokeCallback
                    // so a queued selectPlacements does not take the in-flight slot before the retry.
                    failIdentity(errorMessage);
                    return undefined;
                })
                .catch(onError)
                .then(settle, (err) => {
                    settle();
                    throw err;
                });
        } catch (err) {
            try {
                onError(err);
            } finally {
                settle();
            }
            return Promise.resolve();
        }
    };

    this.getUploadUrl = (method: IdentityAPIMethod, mpid: MPID) => {
        const uploadServiceUrl: string = mpInstance._Helpers.createServiceUrl(
            mpInstance._Store.SDKConfig.identityUrl
        );

        const uploadUrl: string =
            method === Modify
                ? uploadServiceUrl + encodeMPID(mpid) + '/' + method
                : uploadServiceUrl + method;

        return uploadUrl;
    };

    this.getIdentityResponseFromFetch = (
        response: Response,
        responseBody: IdentityResultBody
    ): IIdentityResponse => ({
        status: response.status,
        responseText: responseBody,
        cacheMaxAge: parseInt(response.headers.get(CACHE_HEADER)) || 0,
        expireTimestamp: 0,
    });

    this.getIdentityResponseFromXHR = (
        response: XMLHttpRequest
    ): IIdentityResponse => ({
        status: response.status,
        responseText: response.responseText
            ? JSON.parse(response.responseText)
            : {},
        cacheMaxAge: parseNumber(
            response.getResponseHeader(CACHE_HEADER) || ''
        ),
        expireTimestamp: 0,
    });
}
