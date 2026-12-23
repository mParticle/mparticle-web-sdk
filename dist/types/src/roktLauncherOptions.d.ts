import { Dictionary } from './utils';
export interface IRoktLauncherOptions extends Dictionary<any> {
    noDeviceId?: boolean;
    noDeviceID?: boolean;
    noFunctional?: boolean;
    noRoktFunctional?: boolean;
    noTargeting?: boolean;
    doNotShareOrSell?: boolean;
    sessionId?: string;
    sessionToken?: string;
}
export declare function normalizeRoktLauncherOptions(launcherOptions?: IRoktLauncherOptions): IRoktLauncherOptions;
