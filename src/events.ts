import Types, {
    EventType,
    ProductActionType,
    PromotionActionType,
} from './types';
import Constants from './constants';
import { IEvents } from './events.interfaces';
import { IMParticleWebSDKInstance } from './mp-instance';
import {
    BaseEvent,
    SDKEvent,
    SDKEventCustomFlags,
    SDKImpression,
    SDKProduct,
    SDKProductActionType,
    SDKPromotion,
} from './sdkRuntimeModels';
import {
    SDKEventAttrs,
    SDKEventOptions,
    TransactionAttributes,
} from '@mparticle/web-sdk';
import { getHref, valueof, isObject, isEmpty } from './utils';
import { setPrivateForwardingRuleAttributes } from './forwarder-utils';
import {
    allowedQueryParams,
    autoPageViewAttribute,
    IPageViewOptions,
    paramsToAttributes,
} from './pageViewAttributes';

interface DOMHandlerElement extends HTMLElement {
    href?: string;
    target?: string;
    submit?: () => void;
    attachEvent?: (event: string, handler: EventListener) => void;
}

type TrackingCallback = (
    location?: {
        coords: { latitude: number | string; longitude: number | string };
    }
) => void;

const Messages = Constants.Messages;

export default function Events(
    this: IEvents,
    mpInstance: IMParticleWebSDKInstance
): void {
    const self = this;
    this.logEvent = function(
        event: BaseEvent,
        options?: SDKEventOptions,
        capturedAt?: number,
        forwardingRuleAttributes?: Record<string, unknown>
    ): void {
        mpInstance.Logger.verbose(
            Messages.InformationMessages.StartingLogEvent + ': ' + event.name
        );
        if (mpInstance._Helpers.canLog()) {
            const createEventObject = mpInstance._ServerModel
                .createEventObject as (
                event: BaseEvent,
                user?: undefined,
                capturedAt?: number
            ) => SDKEvent;
            const uploadObject = createEventObject(
                event,
                undefined,
                capturedAt
            );
            if (
                forwardingRuleAttributes &&
                uploadObject &&
                !isEmpty(uploadObject) &&
                isObject(forwardingRuleAttributes)
            ) {
                const sanitizedRuleAttributes = mpInstance._Helpers.sanitizeAttributes(
                    forwardingRuleAttributes as SDKEventAttrs,
                    event.name
                );
                if (sanitizedRuleAttributes) {
                    setPrivateForwardingRuleAttributes(
                        uploadObject,
                        sanitizedRuleAttributes
                    );
                }
            }
            mpInstance._APIClient.sendEventToServer(uploadObject, options);
        } else {
            mpInstance.Logger.verbose(
                Messages.InformationMessages.AbandonLogEvent
            );
        }
    } as IEvents['logEvent'];

    this.startTracking = function(callback: TrackingCallback): void {
        if (!mpInstance._Store.isTracking) {
            if ('geolocation' in navigator) {
                mpInstance._Store.watchPositionId = navigator.geolocation.watchPosition(
                    successTracking,
                    errorTracking
                );
            }
        } else {
            const position = {
                coords: {
                    latitude: mpInstance._Store.currentPosition.lat,
                    longitude: mpInstance._Store.currentPosition.lng,
                },
            };
            triggerCallback(callback, position);
        }

        function successTracking(position: GeolocationPosition): void {
            mpInstance._Store.currentPosition = {
                lat: position.coords.latitude,
                lng: position.coords.longitude,
            };

            triggerCallback(callback, position);
            // prevents callback from being fired multiple times
            callback = null;

            mpInstance._Store.isTracking = true;
        }

        function errorTracking(): void {
            triggerCallback(callback);
            // prevents callback from being fired multiple times
            callback = null;
            mpInstance._Store.isTracking = false;
        }

        function triggerCallback(
            callback: TrackingCallback | null,
            position?: {
                coords: {
                    latitude: number | string;
                    longitude: number | string;
                };
            } | GeolocationPosition
        ): void {
            if (callback) {
                try {
                    if (position) {
                        callback(position);
                    } else {
                        callback();
                    }
                } catch (e) {
                    mpInstance.Logger.error(
                        'Error invoking the callback passed to startTrackingLocation.'
                    );
                    mpInstance.Logger.error(e as string);
                }
            }
        }
    };

    this.stopTracking = function(): void {
        if (mpInstance._Store.isTracking) {
            navigator.geolocation.clearWatch(mpInstance._Store.watchPositionId);
            mpInstance._Store.currentPosition = null;
            mpInstance._Store.isTracking = false;
        }
    };

    this.logOptOut = function(): void {
        mpInstance.Logger.verbose(
            Messages.InformationMessages.StartingLogOptOut
        );

        const event = mpInstance._ServerModel.createEventObject({
            messageType: Types.MessageType.OptOut,
            eventType: Types.EventType.Other,
        });
        mpInstance._APIClient.sendEventToServer(event);
    };

    this.logAST = function(): void {
        self.logEvent({ messageType: Types.MessageType.AppStateTransition });
    };

    // The auto page view for the landing page. The SPA navigations that follow it
    // come from PageViewTracker instead, so both emitters attach the same
    // allowlisted query params.
    this.logPageView = function(options?: IPageViewOptions): void {
        self.logEvent({
            messageType: Types.MessageType.PageView,
            name: 'PageView',
            data: {
                // Params first so the core fields always win. See
                // buildPageViewEvent, which does the same for SPA views.
                ...paramsToAttributes(
                    allowedQueryParams(
                        getHref(),
                        mpInstance._Store.SDKConfig.autoLogPageViewQueryParams
                            ?.allowed
                    )
                ),
                hostname: window.location.hostname,
                title: window.document.title,
                ...autoPageViewAttribute(options && options.isAutoPageView),
            },
            eventType: Types.EventType.Unknown,
        });
    };

    this.logProductActionEvent = function(
        productActionType: valueof<typeof ProductActionType>,
        product: SDKProduct | SDKProduct[],
        customAttrs?: SDKEventAttrs,
        customFlags?: SDKEventCustomFlags,
        transactionAttributes?: TransactionAttributes,
        options?: SDKEventOptions
    ): void {
        const event = mpInstance._Ecommerce.createCommerceEventObject(
            customFlags,
            options
        );

        const productList = Array.isArray(product) ? product : [product];

        productList.forEach(function(product) {
            if (product.TotalAmount) {
                product.TotalAmount = mpInstance._Ecommerce.sanitizeAmount(
                    product.TotalAmount,
                    'TotalAmount'
                );
            }
            if (product.Position) {
                product.Position = mpInstance._Ecommerce.sanitizeAmount(
                    product.Position,
                    'Position'
                );
            }
            if (product.Price) {
                product.Price = mpInstance._Ecommerce.sanitizeAmount(
                    product.Price,
                    'Price'
                );
            }
            if (product.Quantity) {
                product.Quantity = mpInstance._Ecommerce.sanitizeAmount(
                    product.Quantity,
                    'Quantity'
                );
            }
        });

        if (event) {
            event.EventCategory = mpInstance._Ecommerce.convertProductActionToEventType(
                productActionType
            );
            event.EventName += mpInstance._Ecommerce.getProductActionEventName(
                productActionType
            );
            event.ProductAction = {
                ProductActionType: productActionType as SDKProductActionType,
                ProductList: productList,
            };

            if (
                Types.ProductActionType.isRoktCommerceType(
                    productActionType as number
                )
            ) {
                event.CustomFlags = event.CustomFlags || {};
                event.CustomFlags[
                    'Rokt.CommerceEventType'
                ] = Types.ProductActionType.getExpansionName(
                    productActionType as number
                );
            }

            if (isObject(transactionAttributes)) {
                mpInstance._Ecommerce.convertTransactionAttributesToProductAction(
                    transactionAttributes,
                    event.ProductAction
                );
            }

            self.logCommerceEvent(event, customAttrs, options);
        }
    };

    this.logPurchaseEvent = function(
        transactionAttributes: TransactionAttributes,
        product: SDKProduct | SDKProduct[],
        attrs?: SDKEventAttrs,
        customFlags?: SDKEventCustomFlags
    ): void {
        const event = mpInstance._Ecommerce.createCommerceEventObject(
            customFlags
        );

        if (event) {
            event.EventName += mpInstance._Ecommerce.getProductActionEventName(
                Types.ProductActionType.Purchase
            );
            event.EventCategory = Types.CommerceEventType.ProductPurchase;
            event.ProductAction = {
                ProductActionType: Types.ProductActionType
                    .Purchase as SDKProductActionType,
                ProductList: Array.isArray(product) ? product : [product],
            };

            mpInstance._Ecommerce.convertTransactionAttributesToProductAction(
                transactionAttributes,
                event.ProductAction
            );

            self.logCommerceEvent(event, attrs);
        }
    };

    this.logPromotionEvent = function(
        promotionType: valueof<typeof PromotionActionType>,
        promotion: SDKPromotion | SDKPromotion[],
        attrs?: SDKEventAttrs,
        customFlags?: SDKEventCustomFlags,
        eventOptions?: SDKEventOptions
    ): void {
        const event = mpInstance._Ecommerce.createCommerceEventObject(
            customFlags
        );

        if (event) {
            event.EventName += mpInstance._Ecommerce.getPromotionActionEventName(
                promotionType
            );
            event.EventCategory = mpInstance._Ecommerce.convertPromotionActionToEventType(
                promotionType
            );
            event.PromotionAction = {
                PromotionActionType: promotionType as unknown as string,
                PromotionList: Array.isArray(promotion)
                    ? promotion
                    : [promotion],
            };

            self.logCommerceEvent(event, attrs, eventOptions);
        }
    };

    this.logImpressionEvent = function(
        impression: SDKImpression | SDKImpression[],
        attrs?: SDKEventAttrs,
        customFlags?: SDKEventCustomFlags,
        options?: SDKEventOptions
    ): void {
        const event = mpInstance._Ecommerce.createCommerceEventObject(
            customFlags
        );

        if (event) {
            event.EventName += 'Impression';
            event.EventCategory = Types.CommerceEventType.ProductImpression;
            if (!Array.isArray(impression)) {
                impression = [impression];
            }

            event.ProductImpressions = [];

            impression.forEach(function(impression) {
                event.ProductImpressions.push({
                    ProductImpressionList: impression.Name,
                    ProductList: Array.isArray(impression.Product)
                        ? impression.Product
                        : [impression.Product],
                });
            });

            self.logCommerceEvent(event, attrs, options);
        }
    };

    this.logCommerceEvent = function(
        commerceEvent: SDKEvent,
        attrs?: SDKEventAttrs,
        options?: SDKEventOptions
    ): void {
        mpInstance.Logger.verbose(
            Messages.InformationMessages.StartingLogCommerceEvent
        );

        // If a developer typos the ProductActionType, the event category will be
        // null, resulting in kit forwarding errors on the server.
        // The check for `ProductAction` is required to denote that these are
        // ProductAction events, and not impression or promotions
        if (
            commerceEvent.ProductAction &&
            commerceEvent.EventCategory === null
        ) {
            mpInstance.Logger.error(
                'Commerce event not sent.  The mParticle.ProductActionType you passed was invalid. Re-check your code.'
            );
            return;
        }

        const sanitizedAttrs = mpInstance._Helpers.sanitizeAttributes(
            attrs,
            commerceEvent.EventName
        );

        if (mpInstance._Helpers.canLog()) {
            if (sanitizedAttrs) {
                commerceEvent.EventAttributes = sanitizedAttrs;
            }

            // When no transaction total (Revenue) was provided, derive it from
            // the products, shipping, and tax.
            if (commerceEvent.ProductAction) {
                mpInstance._Ecommerce.calculateProductActionTotalAmount(
                    commerceEvent.ProductAction
                );
            }

            mpInstance._APIClient.sendEventToServer(commerceEvent, options);

            // https://go.mparticle.com/work/SQDSDKS-6038
            mpInstance._Persistence.update();
        } else {
            mpInstance.Logger.verbose(
                Messages.InformationMessages.AbandonLogEvent
            );
        }
    };

    this.addEventHandler = function(
        domEvent: string,
        selector: string | Node,
        eventName:
            | ((element: HTMLLinkElement | HTMLFormElement) => string)
            | string,
        data:
            | ((element: HTMLLinkElement | HTMLFormElement) => SDKEventAttrs)
            | SDKEventAttrs,
        eventType: valueof<typeof EventType>
    ): void {
        let elements: ArrayLike<Element> | Element[] = [],
            handler = function(e: Event, element: DOMHandlerElement): void {
                const timeoutHandler = function(): void {
                    if (element.href) {
                        window.location.href = element.href;
                    } else if (element.submit) {
                        element.submit();
                    }
                };

                mpInstance.Logger.verbose(
                    'DOM event triggered, handling event'
                );

                self.logEvent({
                    messageType: Types.MessageType.PageEvent,
                    name:
                        typeof eventName === 'function'
                            ? eventName(element as HTMLLinkElement | HTMLFormElement)
                            : eventName,
                    data:
                        typeof data === 'function'
                            ? data(element as HTMLLinkElement | HTMLFormElement)
                            : data,
                    eventType: (eventType || Types.EventType.Other) as number,
                });

                // TODO: Handle middle-clicks and special keys (ctrl, alt, etc)
                if (
                    (element.href && element.target !== '_blank') ||
                    element.submit
                ) {
                    // Give xmlhttprequest enough time to execute before navigating a link or submitting form

                    if (e.preventDefault) {
                        e.preventDefault();
                    } else {
                        (e as any).returnValue = false;
                    }

                    setTimeout(
                        timeoutHandler,
                        mpInstance._Store.SDKConfig.timeout
                    );
                }
            },
            i: number;

        if (!selector) {
            mpInstance.Logger.error("Can't bind event, selector is required");
            return;
        }

        // Handle a css selector string or a dom element
        if (typeof selector === 'string') {
            elements = document.querySelectorAll(selector);
        } else if (selector.nodeType) {
            elements = [selector as Element];
        }

        if (elements.length) {
            mpInstance.Logger.verbose(
                'Found ' +
                    elements.length +
                    ' element' +
                    (elements.length > 1 ? 's' : '') +
                    ', attaching event handlers'
            );

            for (i = 0; i < elements.length; i++) {
                const element = elements[i] as DOMHandlerElement;
                const elementHandler = function(e: Event): void {
                    handler(e, element);
                };

                if (element.addEventListener) {
                    // Modern browsers
                    element.addEventListener(domEvent, elementHandler, false);
                } else if (element.attachEvent) {
                    // IE < 9
                    element.attachEvent('on' + domEvent, elementHandler);
                } else {
                    // All other browsers
                    (element as any)['on' + domEvent] = elementHandler;
                }
            }
        } else {
            mpInstance.Logger.verbose('No elements found');
        }
    };
}
