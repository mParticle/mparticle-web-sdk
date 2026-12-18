import { SDKLoggerApi } from './sdkRuntimeModels';
import {
    FetchUploader,
    XHRUploader,
    AsyncUploader,
    IFetchPayload
} from './uploaders';
import Audience from './audience';
import { encodeMPID } from './utils';

export interface IAudienceMembershipsServerResponse {
    dt: 'cam';  // current audience memberships
    ct: number; // timestamp
    id: string;
    audience_memberships: Audience[];
}

export interface IAudienceMemberships {
    currentAudienceMemberships: Audience[];
}

export default class AudienceManager {
    public url: string = '';
    public userAudienceAPI: AsyncUploader;
    public logger: SDKLoggerApi;

    constructor(
        userAudienceUrl: string,
        apiKey: string,
        logger: SDKLoggerApi,
    ) {
        this.logger = logger;
        this.url = `https://${userAudienceUrl}${apiKey}/audience`;
        this.userAudienceAPI = window.fetch
            ? new FetchUploader(this.url)
            : new XHRUploader(this.url);
    }

    public sendGetUserAudienceRequest(
        mpid: string,
        callback: (userAudiences: IAudienceMemberships) => void
    ): Promise<void> {
        this.logger.verbose('Fetching user audiences from server');

        const fetchPayload: IFetchPayload = {
            method: 'GET',
            headers: {
                Accept: '*/*',
            },
        };
        const audienceURLWithMPID = `${this.url}?mpid=${encodeMPID(mpid)}`;

        const handleErr = (e: unknown): void => {
            this.logger.error(`Error retrieving audiences. ${e}`);
        };

        try {
            return Promise.resolve(
                this.userAudienceAPI.upload(fetchPayload, audienceURLWithMPID)
            )
                .then((userAudiencePromise: Response): Promise<void> | void => {
                    const status = userAudiencePromise.status;
                    if (status >= 200 && status < 300) {
                        this.logger.verbose(
                            `User Audiences successfully received`
                        );
                        return Promise.resolve(userAudiencePromise.json()).then(
                            (
                                userAudienceMembershipsServerResponse: IAudienceMembershipsServerResponse
                            ) => {
                                const parsedUserAudienceMemberships: IAudienceMemberships = {
                                    currentAudienceMemberships:
                                        userAudienceMembershipsServerResponse &&
                                        userAudienceMembershipsServerResponse.audience_memberships,
                                };

                                try {
                                    callback(parsedUserAudienceMemberships);
                                } catch (e) {
                                    throw new Error(
                                        'Error invoking callback on user audience response.'
                                    );
                                }
                            }
                        );
                    }
                    if (status === 401 || status === 403) {
                        throw new Error(
                            '`HTTP error status ${userAudiencePromise.status} while retrieving User Audiences - please verify your ' +
                                (status === 401
                                    ? 'API key.`'
                                    : 'workspace is enabled for audiences.`')
                        );
                    }
                    // In case there is an HTTP error we did not anticipate.
                    throw new Error(`Uncaught HTTP Error ${status}.`);
                })
                .catch(handleErr);
        } catch (e) {
            handleErr(e);
            return Promise.resolve();
        }
    }
}