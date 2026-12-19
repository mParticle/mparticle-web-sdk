import { normalizeRoktLauncherOptions } from '../../src/roktLauncherOptions';

describe('normalizeRoktLauncherOptions', () => {
    it('should return an empty object when launcher options are not provided', () => {
        expect(normalizeRoktLauncherOptions()).toEqual({});
    });

    it('should leave launcher options unchanged when noDeviceId is not enabled', () => {
        const launcherOptions = {
            integrationName: 'customIntegration',
            noFunctional: false,
            noTargeting: true,
        };

        expect(normalizeRoktLauncherOptions(launcherOptions)).toEqual(
            launcherOptions
        );
    });

    it('should pass noRoktFunctional through without turning on noFunctional', () => {
        const launcherOptions = normalizeRoktLauncherOptions({
            noRoktFunctional: true,
        });

        expect(launcherOptions).toEqual({ noRoktFunctional: true });
    });

    it('should expand noDeviceId to noFunctional and noTargeting', () => {
        const launcherOptions = normalizeRoktLauncherOptions({
            integrationName: 'customIntegration',
            noDeviceId: true,
            noFunctional: false,
            noTargeting: false,
        });

        expect(launcherOptions.integrationName).toBe('customIntegration');
        expect(launcherOptions.noDeviceId).toBe(true);
        expect(launcherOptions.noFunctional).toBe(true);
        expect(launcherOptions.noTargeting).toBe(true);
    });

    it('should normalize legacy noDeviceID casing to canonical noDeviceId', () => {
        const launcherOptions = normalizeRoktLauncherOptions({
            integrationName: 'customIntegration',
            noDeviceID: true,
            noFunctional: false,
            noTargeting: false,
        });

        expect(launcherOptions.integrationName).toBe('customIntegration');
        expect(launcherOptions.noDeviceId).toBe(true);
        expect(launcherOptions.noDeviceID).toBe(true);
        expect(launcherOptions.noFunctional).toBe(true);
        expect(launcherOptions.noTargeting).toBe(true);
    });

    it('should preserve sessionId and sessionToken through normalization', () => {
        const launcherOptions = {
            sessionId: '0198c1a2-3b4c-7d5e-8f90-1a2b3c4d5e6f',
            sessionToken: 'header.payload.signature',
            noFunctional: false,
        };

        expect(normalizeRoktLauncherOptions(launcherOptions)).toEqual(
            launcherOptions
        );
    });

    it('should preserve sessionId and sessionToken when expanding noDeviceId', () => {
        const launcherOptions = normalizeRoktLauncherOptions({
            sessionId: '0198c1a2-3b4c-7d5e-8f90-1a2b3c4d5e6f',
            sessionToken: 'header.payload.signature',
            noDeviceId: true,
            noFunctional: false,
            noTargeting: false,
        });

        expect(launcherOptions.sessionId).toBe(
            '0198c1a2-3b4c-7d5e-8f90-1a2b3c4d5e6f'
        );
        expect(launcherOptions.sessionToken).toBe('header.payload.signature');
        expect(launcherOptions.noDeviceId).toBe(true);
        expect(launcherOptions.noFunctional).toBe(true);
        expect(launcherOptions.noTargeting).toBe(true);
    });
});
