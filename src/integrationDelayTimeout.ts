import Constants from './constants';

const MAX_SET_TIMEOUT_MS = 2147483647;

export function normalizeIntegrationDelayTimeout(value: unknown): number {
    let numericValue: number;
    if (typeof value === 'number') {
        numericValue = value;
    } else if (typeof value === 'string' && value.trim() !== '') {
        numericValue = Number(value);
    } else {
        return Constants.DefaultConfig.integrationDelayTimeout;
    }

    if (isFinite(numericValue)) {
        return Math.min(numericValue, MAX_SET_TIMEOUT_MS);
    }
    return Constants.DefaultConfig.integrationDelayTimeout;
}
