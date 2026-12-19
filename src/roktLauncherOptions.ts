import { Dictionary } from './utils';

export interface IRoktLauncherOptions extends Dictionary<any> {
    noDeviceId?: boolean;
    noDeviceID?: boolean;
    noFunctional?: boolean;
    // Rokt-only: the Rokt kit and launcher treat it as noFunctional, while
    // mParticle's own storage, identity and events are unaffected.
    noRoktFunctional?: boolean;
    noTargeting?: boolean;
    doNotShareOrSell?: boolean;
    sessionId?: string;
    sessionToken?: string;
}

export function normalizeRoktLauncherOptions(
    launcherOptions?: IRoktLauncherOptions
): IRoktLauncherOptions {
    const normalizedOptions = launcherOptions ? { ...launcherOptions } : {};
    const hasNoDeviceId =
        normalizedOptions.noDeviceId === true ||
        normalizedOptions.noDeviceID === true;

    if (hasNoDeviceId) {
        // noDeviceId is the strongest Rokt privacy flag and implies the newer flags.
        normalizedOptions.noDeviceId = true;
        normalizedOptions.noFunctional = true;
        normalizedOptions.noTargeting = true;
    }

    return normalizedOptions;
}
