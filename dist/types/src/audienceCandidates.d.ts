import { IAudienceMemberships } from './audienceManager';
import { IMParticleWebSDKInstance } from './mp-instance';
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
export type AudienceCandidatesError = 'disabled' | 'consent_denied' | 'invalid_options' | 'http_error' | 'network_error' | 'invalid_response' | 'user_changed';
export type IAudienceCandidatesResult = {
    /** Zero denotes a locally rejected, discarded or unanswered request. */
    httpCode: number;
} & ((IAudienceMemberships & {
    error?: undefined;
}) | {
    error: AudienceCandidatesError;
    currentAudienceMemberships?: undefined;
});
export type AudienceCandidatesCallback = (result: IAudienceCandidatesResult) => void;
type CandidatesInstance = Pick<IMParticleWebSDKInstance, '_Store' | '_Helpers' | '_CookieConsentManager' | 'Identity' | 'Logger'>;
/** Requests candidate audiences independently of getUserAudiences and the current user's MPID. */
export declare function getAudienceCandidates(instance: CandidatesInstance, options: IAudienceCandidatesOptions, callback: AudienceCandidatesCallback): Promise<void>;
export {};
