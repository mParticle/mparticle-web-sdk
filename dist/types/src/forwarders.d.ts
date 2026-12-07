import { IMParticleWebSDKInstance } from './mp-instance';
import KitBlocker from './kitBlocking';
import { ConfiguredKit, IForwarders } from './forwarders.interfaces';
import { IMParticleUser } from './identity-user-interfaces';
export declare function notifyConsentChanged(mpInstance: IMParticleWebSDKInstance, forwarder: ConfiguredKit, user: IMParticleUser | null, isActive: boolean): void;
export declare function applyForwarderOptOut(mpInstance: IMParticleWebSDKInstance, forwarder: ConfiguredKit, user: IMParticleUser | null, isOptingOut: boolean): void;
export default function Forwarders(this: IForwarders, mpInstance: IMParticleWebSDKInstance, kitBlocker: KitBlocker): void;
