import { IButtonClick } from './buttonDescription';
export type CheckoutIntentKind = 'commit' | 'wallet' | 'checkout_step' | 'frame' | 'cart';
export type PaymentFrameFamily = 'apple_pay' | 'google_pay' | 'amazon_pay' | 'shop_pay' | 'card';
export type CheckoutIntentSource = 'vendor' | 'label' | 'brand' | 'frame' | 'submit' | 'name' | 'api' | 'selector';
export interface ICheckoutIntentSelectors {
    commit?: readonly string[];
    checkout_step?: readonly string[];
    commit_labels?: readonly string[];
    step_beats_commit_labels?: boolean;
}
export interface ICheckoutIntent {
    kind: Exclude<CheckoutIntentKind, 'frame'>;
    source: CheckoutIntentSource;
    adds?: true;
}
export declare function classifyIntent(control: Element, pathname: string, selectors?: ICheckoutIntentSelectors): ICheckoutIntent | undefined;
export declare function namesWallet(control: Element, click?: IButtonClick): boolean;
export declare function classifyIntentControl(control: Element, pathname: string): Exclude<CheckoutIntentKind, 'frame'> | undefined;
export interface IPaymentFrame {
    kind: 'wallet' | 'frame';
    family?: PaymentFrameFamily;
}
export declare function classifyPaymentFrame(target: EventTarget | null, win: Window): IPaymentFrame | undefined;
