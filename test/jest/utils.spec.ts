import { IKitConfigs } from '../../src/configAPIClient';
import { SDKInitConfig } from '../../src/sdkRuntimeModels';
import {
    queryStringParser,
    getCookies,
    getHref,
    replaceMPID,
    replaceAmpWithAmpersand,
    createCookieSyncUrl,
    encodeMPID,
    toWebSafeBase64,
    inArray,
    filterDictionaryWithHash,
    parseConfig,
    parseSettingsString,
    obfuscateData,
    obfuscateDevData,
    getErrorMessage,
} from '../../src/utils';
import { deleteAllCookies } from './utils';

describe('Utils', () => {
    describe('getCookies', () => {
        it('preserves equals signs in cookie values for validation', () => {
            document.cookie = 'msclkid=a=b';
            expect(getCookies(['msclkid'])).toEqual({ msclkid: 'a=b' });
        });

        beforeEach(() => {
            window.document.cookie = '_cookie1=1234';
            window.document.cookie = '_cookie2=39895811.9165333198';
            window.document.cookie = 'foo=bar';
            window.document.cookie = 'baz=qux';
        });

        afterEach(() => {
            deleteAllCookies();
        });

        it('returns all cookies as an object', () => {
            const expectedResult = {
                foo: 'bar',
                '_cookie1': '1234',
                '_cookie2': '39895811.9165333198',
                baz: 'qux',
            };

            expect(getCookies()).toEqual(expectedResult);
        });

        it('returns only the cookies that match the keys', () => {
            const expectedResult = {
                foo: 'bar',
                baz: 'qux',
            };

            expect(getCookies(['foo', 'baz'])).toEqual(expectedResult);
        });

        it('returns an empty object if no keys are found', () => {
            expect(getCookies(['quux', 'corge'])).toEqual({});
        });

        it('returns an empty object if there are no cookies', () => {
            deleteAllCookies();

            expect(getCookies()).toEqual({});
        });

        it('returns an empty object if window is undefined', () => {
            const originalWindow = global.window;
            delete global.window;

            expect(getCookies()).toEqual({});

            global.window = originalWindow
        });
    });

    describe('queryStringParser', () => {
        const url = 'https://www.example.com?q=z&foo=bar&baz=qux&narf=poit';

        describe('with URLSearchParams', () => {
            it('returns an object with the query string parameters that match an array of keys', () => {
                const keys = ['foo', 'narf'];
    
                const expectedResult = {
                    foo: 'bar',
                    narf: 'poit',
                };
    
                expect(queryStringParser(url, keys)).toEqual(expectedResult);
            });
    
            it('returns an empty object if no keys are found', () => {
                const keys = ['quux', 'corge'];
    
                expect(queryStringParser(url, keys)).toEqual({});
            });
    
            it('returns an empty object if the URL is empty', () => {
                const keys = ['foo', 'narf'];
    
                expect(queryStringParser('', keys)).toEqual({});
            });
    
            it('returns an empty object if there are no query parameters', () => {
                expect(queryStringParser('https://www.example.com', ['foo', 'narf'])).toEqual({});
            });

            it('returns an object with all the query string parameters if no keys are passed', () => {
                const expectedResult = {
                    q: 'z',
                    foo: 'bar',
                    baz: 'qux',
                    narf: 'poit',
                };

                expect(queryStringParser(url)).toEqual(expectedResult);
            });

            it('does not resolve a key naming an inherited prototype member', () => {
                expect(
                    queryStringParser(url, ['foo', 'constructor', '__proto__'])
                ).toEqual({ foo: 'bar' });
            });

            // Held inert by the lookup being lowercased (`toString` -> `tostring`),
            // not by the own-property guard. Pinned so that making the lookup
            // case-sensitive fails here rather than silently.
            it('does not resolve mixed-case prototype member names either', () => {
                expect(
                    queryStringParser(url, ['foo', 'toString', 'valueOf', 'hasOwnProperty'])
                ).toEqual({ foo: 'bar' });
            });

            it('still resolves a real query param sharing a prototype member name', () => {
                expect(
                    queryStringParser(
                        'https://www.example.com?constructor=legitimate',
                        ['constructor']
                    )
                ).toEqual({ constructor: 'legitimate' });
            });

            it('returns a plain object so callers can call hasOwnProperty on it', () => {
                // integrationCapture#applyProcessors calls .hasOwnProperty() on this
                // return value, so it must keep its prototype.
                const result = queryStringParser(url, ['foo']);

                expect(() => result.hasOwnProperty('foo')).not.toThrow();
                expect(result.hasOwnProperty('foo')).toBe(true);
            });
        });

        describe('without URLSearchParams', () => {
            beforeEach(() => {
                URL = undefined;
                URLSearchParams = undefined;
            });
    
            it('returns an object with the query string parameters that match an array of keys', () => {
                const keys = ['foo', 'narf'];
    
                const expectedResult = {
                    foo: 'bar',
                    narf: 'poit',
                };
                expect(queryStringParser(url, keys)).toEqual(expectedResult);
            });
    
            it('returns an empty object if no keys are found', () => {
                const keys = ['quux', 'corge'];
    
                expect(queryStringParser(url, keys)).toEqual({});
            });
    
            it('returns an empty object if the URL is empty', () => {
                const keys = ['foo', 'narf'];
    
                expect(queryStringParser('', keys)).toEqual({});
            });

            it('returns an empty object if there are no query parameters', () => {
                expect(queryStringParser('https://www.example.com', ['foo', 'narf'])).toEqual({});
            });

            it('returns an object with all the query string parameters if no keys are passed', () => {
                const expectedResult = {
                    q: 'z',
                    foo: 'bar',
                    baz: 'qux',
                    narf: 'poit',
                };

                expect(queryStringParser(url, [])).toEqual(expectedResult);
            });

            it('should handle non-standard characters or malformed urls', () => {
                const malformedUrl = 'https://www.example.com?foo=bar&baz=qux&mal=%E0%A4%A&narf=poit&param0=你好&*;<script>alert("hi")</script>&http://a.com/?c=7&d=8#!/asd+/%^^%zz%%%world你好&param1&param2=&param3=%E0%A4%A&param4=value1=value2&param5=a%AFc';
                const keys = [
                    'foo',
                    'narf',
                    'param0',
                    'param1',
                    'param2',
                    'param3',
                    'param4'
                ];

                const expectedResult = {
                    foo: 'bar',
                    narf: 'poit',
                    param0: '你好',
                };

                expect(queryStringParser(malformedUrl, keys)).toEqual(expectedResult);
            });

            it('should handle different params case sensitivity and return them as lowercased params', () => {
                const url = 'https://www.example.com?FoO=bar&bAz=qux&NARF=poit'
                const keys = [
                    'foo',
                    'baz',
                    'narf',
                ];

                const expectedResult = {
                    foo: 'bar',
                    narf: 'poit',
                    baz: 'qux',
                };

                expect(queryStringParser(url, keys)).toEqual(expectedResult);
            });

            // The fallback builds its param map from the URL, so a param NAMED
            // after a prototype method gives that map an own property shadowing
            // the method with a string. Calling it on the next iteration threw
            // `TypeError: params.hasOwnProperty is not a function` out of
            // queryStringParser — and this needs no configuration, just a URL.
            it('survives a query param named after a prototype method', () => {
                expect(
                    queryStringParser(
                        'https://www.example.com?hasOwnProperty=1&foo=bar',
                        ['foo']
                    )
                ).toEqual({ foo: 'bar' });
            });

            it('still returns a param named after a prototype method when asked for it', () => {
                expect(
                    queryStringParser(
                        'https://www.example.com?hasOwnProperty=1&foo=bar',
                        ['hasOwnProperty']
                    )
                ).toEqual({ hasOwnProperty: '1' });
            });
        });
    });

    describe('getHref', () => {
        it('returns the current URL', () => {
            expect(getHref()).toEqual(window.location.href);
        });

        it('returns an empty string if window is not defined', () => {
            const originalWindow = global.window;
            delete global.window;

            expect(getHref()).toEqual('');

            global.window = originalWindow;
        });
    });

    describe('#replaceMPID', () => {
        it('replaces the MPID in a string', () => {
            const mpid = '1234';
            const string = 'https://www.google.com?mpid=%%mpid%%&foo=bar';

            expect(replaceMPID(string, mpid)).toEqual(
                'https://www.google.com?mpid=1234&foo=bar'
            );
        });
    });

    describe('#replaceAmpWithAmpersand', () => {
        it('replaces all instances of amp with ampersand', () => {
            const string = 'https://www.google.com?mpid=%%mpid%%&amp;foo=bar';

            expect(replaceAmpWithAmpersand(string)).toEqual(
                'https://www.google.com?mpid=%%mpid%%&foo=bar'
            );
        });
    });

    describe('#createCookieSyncUrl', () => {
        const pixelUrl: string = 'https://abc.abcdex.net/ibs:exampleid=12345&amp;exampleuuid=%%mpid%%&amp;redir=';
        const redirectUrl: string = 'https://cookiesync.mparticle.com/v1/sync?esid=123456&amp;MPID=%%mpid%%&amp;ID=${DD_UUID}&amp;Key=mpApiKey&amp;env=2';

        it('should return a cookieSyncUrl when both pixelUrl and redirectUrl are not null', () => {
            expect(createCookieSyncUrl('testMPID', pixelUrl, redirectUrl)).toBe('https://abc.abcdex.net/ibs:exampleid=12345&exampleuuid=testMPID&redir=https%3A%2F%2Fcookiesync.mparticle.com%2Fv1%2Fsync%3Fesid%3D123456%26MPID%3DtestMPID%26ID%3D%24%7BDD_UUID%7D%26Key%3DmpApiKey%26env%3D2');
        });

        it('should return a cookieSyncUrl when pixelUrl is not null but redirectUrl is null', () => {
            expect(createCookieSyncUrl('testMPID', pixelUrl, null)).toBe('https://abc.abcdex.net/ibs:exampleid=12345&exampleuuid=testMPID&redir=');
        });

        it('should add domain parameter when provided', () => {
            const simplePixelUrl = 'https://test.com/pixel';
            expect(createCookieSyncUrl('testMPID', simplePixelUrl, null, 'example.com')).toBe('https://test.com/pixel?domain=example.com');
        });

        it('should handle domain parameter with hyphens and dots', () => {
            const simplePixelUrl = 'https://test.com/pixel';
            expect(createCookieSyncUrl('testMPID', simplePixelUrl, null, 'sub-domain.example.com')).toBe('https://test.com/pixel?domain=sub-domain.example.com');
        });

        it('should handle domain parameter with redirect URL', () => {
            const simplePixelUrl = 'https://test.com/pixel';
            const simpleRedirectUrl = 'https://redirect.com/callback';
            expect(createCookieSyncUrl('testMPID', simplePixelUrl, simpleRedirectUrl, 'example.com')).toBe('https://test.com/pixelhttps%3A%2F%2Fredirect.com%2Fcallback?domain=example.com');
        });

        it('should not add domain parameter when domain is undefined', () => {
            const simplePixelUrl = 'https://test.com/pixel';
            expect(createCookieSyncUrl('testMPID', simplePixelUrl, null, undefined)).toBe('https://test.com/pixel');
        });

        it('should not add domain parameter when domain is empty string', () => {
            const simplePixelUrl = 'https://test.com/pixel';
            expect(createCookieSyncUrl('testMPID', simplePixelUrl, null, '')).toBe('https://test.com/pixel');
        });

        it('should leave a numeric MPID unchanged in the pixel and redirect URLs', () => {
            expect(createCookieSyncUrl('-123456789012345678', pixelUrl, redirectUrl)).toBe('https://abc.abcdex.net/ibs:exampleid=12345&exampleuuid=-123456789012345678&redir=https%3A%2F%2Fcookiesync.mparticle.com%2Fv1%2Fsync%3Fesid%3D123456%26MPID%3D-123456789012345678%26ID%3D%24%7BDD_UUID%7D%26Key%3DmpApiKey%26env%3D2');
        });

        it('should encode an MPID that contains URL delimiters so it cannot add query parameters', () => {
            const simplePixelUrl = 'https://test.com/pixel?id=%%mpid%%';

            expect(createCookieSyncUrl('1&injected=1#x', simplePixelUrl, null)).toBe('https://test.com/pixel?id=1%26injected%3D1%23x');
        });

        it('should not expand replacement patterns contained in the MPID', () => {
            const simplePixelUrl = 'https://test.com/pixel?id=%%mpid%%';

            expect(createCookieSyncUrl("$`$'", simplePixelUrl, null)).toBe('https://test.com/pixel?id=%24%60%24\'');
        });

        it('should still build the URL when the MPID contains a lone UTF-16 surrogate', () => {
            const simplePixelUrl = 'https://test.com/pixel?id=%%mpid%%';

            expect(createCookieSyncUrl('1\ud800', simplePixelUrl, null)).toBe('https://test.com/pixel?id=1%EF%BF%BD');
        });
    });

    describe('#encodeMPID', () => {
        it('should leave numeric MPIDs unchanged', () => {
            expect(encodeMPID('-123456789012345678')).toBe('-123456789012345678');
            expect(encodeMPID('123456789012345678')).toBe('123456789012345678');
            expect(encodeMPID('0')).toBe('0');
        });

        it('should encode URL delimiters', () => {
            expect(encodeMPID('../identify?x=1#')).toBe('..%2Fidentify%3Fx%3D1%23');
        });

        it('should encode an MPID of exactly "." or ".." so it cannot become a dot path segment', () => {
            expect(encodeMPID('.')).toBe('%252E');
            expect(encodeMPID('..')).toBe('%252E%252E');
        });

        it('should keep a path built from a "." or ".." MPID under its parent path once resolved', () => {
            // Node's WHATWG URL; an earlier test in this file clears the global.
            const { URL: WhatwgURL } = require('url');

            ['.', '..'].forEach(mpid => {
                const url = new WhatwgURL(`https://test.com/v1/${encodeMPID(mpid)}/modify`);
                expect(url.pathname).toBe(`/v1/${encodeMPID(mpid)}/modify`);
            });
        });

        it('should leave dots unchanged when the MPID is more than a dot segment', () => {
            expect(encodeMPID('...')).toBe('...');
            expect(encodeMPID('1.2')).toBe('1.2');
        });

        it('should replace a lone high or low surrogate with U+FFFD instead of throwing', () => {
            expect(() => encodeMPID('\ud800')).not.toThrow();
            expect(encodeMPID('\ud800')).toBe('%EF%BF%BD');
            expect(encodeMPID('a\udc00b')).toBe('a%EF%BF%BDb');
            expect(encodeMPID('\udc00\ud800')).toBe('%EF%BF%BD%EF%BF%BD');
        });

        it('should keep a valid surrogate pair next to a lone surrogate', () => {
            // U+1F600 is the surrogate pair \ud83d\ude00
            expect(encodeMPID('\ud83d\ude00\ud800')).toBe('%F0%9F%98%80%EF%BF%BD');
        });
    });

    describe('#toWebSafeBase64', () => {
        it('should strip base64 padding', () => {
            // btoa values are 'dGVzdE1QSUQ=' and 'LTEyMzQ1Njc4OTAxMjM0NTY3ODk=' respectively
            expect(toWebSafeBase64('testMPID')).toBe('dGVzdE1QSUQ');
            expect(toWebSafeBase64('-1234567890123456789')).toBe(
                'LTEyMzQ1Njc4OTAxMjM0NTY3ODk'
            );
        });

        it('should replace + and / with web-safe - and _', () => {
            // btoa value is '+/AA'
            expect(toWebSafeBase64(String.fromCharCode(0xfb, 0xf0, 0x00))).toBe('-_AA');
        });

        it('should encode the whole Latin-1 range btoa accepts', () => {
            expect(toWebSafeBase64('1234567890123456789')).toBe(
                'MTIzNDU2Nzg5MDEyMzQ1Njc4OQ'
            );
            expect(
                toWebSafeBase64(String.fromCharCode(0x00, 0x80, 0xff))
            ).toBe('AID_');
        });

        it('should return undefined instead of throwing above the Latin-1 range', () => {
            const aboveLatin1 = String.fromCharCode(0x20ac);

            expect(() => toWebSafeBase64(aboveLatin1)).not.toThrow();
            expect(toWebSafeBase64(aboveLatin1)).toBeUndefined();
            expect(
                toWebSafeBase64('1234567890123456789'),
                'an encodable value must still be encoded'
            ).toBe('MTIzNDU2Nzg5MDEyMzQ1Njc4OQ');
        });

        it('should leave already web-safe values unchanged', () => {
            // btoa('123456') === 'MTIzNDU2' — Google's documented example
            expect(toWebSafeBase64('123456')).toBe('MTIzNDU2');
        });
    });

    describe('#inArray', () => {
        it('returns true if the item is in the array', () => {
            expect(inArray(['foo', 'bar', 'baz'], 'bar')).toBe(true);
        });

        it('returns false if the item is not in the array', () => {
            expect(inArray(['foo', 'bar', 'baz'], 'qux')).toBe(false);
        });

        it('returns false if the array is empty', () => {
            expect(inArray([], 'foo')).toBe(false);
        });

        it('returns false if the array is null', () => {
            expect(inArray(null, 'foo')).toBe(false);
        });

        it('returns false if the array is undefined', () => {
            expect(inArray(undefined, 'foo')).toBe(false);
        });

        it('should handle type-sensitive array membership checks', () => {
            expect(inArray([1, 2, 3], 2)).toBe(true);
            expect(inArray([1, '2', 3], 2)).toBe(false);
            expect(inArray([1, 2, 3], '2')).toBe(false);
            expect(inArray([1, '2', 3], '2')).toBe(true);
            expect(inArray([1, 2, 3], 4)).toBe(false);
            expect(inArray([1, 2, '', 3], NaN)).toBe(false);
            expect(inArray([1, 2, '', 3], null)).toBe(false);
            expect(inArray([1, 2, '', 3], undefined)).toBe(false);
        });
    });

    describe('#filterDictionaryWithHash', () => {
        it('should filter a dictionary based on a hash function and filter list', () => {
            const dictionary = {
                'foo': 'bar',
                'bar': 'baz',
                'baz': 'qux',
                'quux': 'corge',
            };
    
            const filterList = [
                98, // charCode for 'b'
                102, // charCode for 'f'
            ];
            const hashFn = (key: string): number => key.charCodeAt(0);

            const filtered = filterDictionaryWithHash(dictionary, filterList, hashFn);

            expect(filtered).toEqual({
                'quux': 'corge',
            });
        });

        it('should still apply the hash filter when the dictionary holds a key named after an Object.prototype member', () => {
            const dictionary = JSON.parse(
                '{"hasOwnProperty":"stored","foo":"bar","quux":"corge"}'
            );

            const filtered = filterDictionaryWithHash(
                dictionary,
                [102], // charCode for 'f'
                (key: string): number => key.charCodeAt(0)
            );

            expect(filtered).toEqual({ quux: 'corge' });
        });

        it('should keep a prototype entry while dropping the names a kit would call as methods', () => {
            const dictionary = JSON.parse(
                '{"hasOwnProperty":"stored","__proto__":{"inherited":"yes"},'
                    + '"constructor":"stored","prototype":"prototype value","quux":"corge"}'
            );

            const filtered = filterDictionaryWithHash(
                dictionary,
                [],
                (key: string): number => key.charCodeAt(0)
            );

            expect(filtered).toEqual({
                prototype: 'prototype value',
                quux: 'corge',
            });
            expect(() => filtered.hasOwnProperty('quux')).not.toThrow();
        });

        it('should not let a __proto__ entry become the prototype of the filtered dictionary', () => {
            const dictionary = JSON.parse(
                '{"__proto__":{"inherited":"yes"},"quux":"corge"}'
            );

            const filtered = filterDictionaryWithHash(
                dictionary,
                [],
                (key: string): number => key.charCodeAt(0)
            );

            expect(Object.getPrototypeOf(filtered)).toBe(Object.prototype);
            expect((filtered as Record<string, unknown>).inherited).toBeUndefined();
            expect(filtered.quux).toBe('corge');
        });
    });

    describe('#parseConfig', () => {
        it('should ONLY return the kit config for Rokt', () => {
            const roktKitConfig: Partial<IKitConfigs> = {
                name: 'Rokt',
                moduleId: 181,
            };

            const otherKitConfig: Partial<IKitConfigs> = {
                name: 'Other Kit',
                moduleId: 42,
            };

            const config: SDKInitConfig = {
                kitConfigs: [roktKitConfig as IKitConfigs, otherKitConfig as IKitConfigs],
            };

            const result = parseConfig(config, 'Rokt', 181);
            expect(result).toEqual(roktKitConfig);
        });

        it('should return null if no kit config is found', () => {
            const config: SDKInitConfig = {
                kitConfigs: [],
            };

            const result = parseConfig(config, 'Rokt', 181);
            expect(result).toBeNull();
        });
    });

    describe('#parseSettingsString', () => {
        it('should parse a settings string', () => {
            const settingsString = "[{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;f.name&quot;,&quot;maptype&quot;:&quot;UserAttributeClass.Name&quot;,&quot;value&quot;:&quot;firstname&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;last_name&quot;,&quot;maptype&quot;:&quot;UserAttributeClass.Name&quot;,&quot;value&quot;:&quot;lastname&quot;}]";
            expect(parseSettingsString(settingsString)).toEqual([
                { jsmap: null, map: 'f.name', maptype: 'UserAttributeClass.Name', value: 'firstname' },
                { jsmap: null, map: 'last_name', maptype: 'UserAttributeClass.Name', value: 'lastname' },
            ]);
        });

        it('should parse a settings string with a number value', () => {
            const settingsString = "[{&quot;jsmap&quot;:&quot;-1484452948&quot;,&quot;map&quot;:&quot;-5208850776883573773&quot;,&quot;maptype&quot;:&quot;EventClass.Id&quot;,&quot;value&quot;:&quot;abc&quot;},{&quot;jsmap&quot;:&quot;1838502119&quot;,&quot;map&quot;:&quot;1324617889422969328&quot;,&quot;maptype&quot;:&quot;EventClass.Id&quot;,&quot;value&quot;:&quot;bcd&quot;},{&quot;jsmap&quot;:&quot;-355458063&quot;,&quot;map&quot;:&quot;5878452521714063084&quot;,&quot;maptype&quot;:&quot;EventClass.Id&quot;,&quot;value&quot;:&quot;card_viewed_test&quot;}]";
            expect(parseSettingsString(settingsString)).toEqual([
                { jsmap: '-1484452948', map: '-5208850776883573773', maptype: 'EventClass.Id', value: 'abc' },
                { jsmap: '1838502119', map: '1324617889422969328', maptype: 'EventClass.Id', value: 'bcd' },
                { jsmap: '-355458063', map: '5878452521714063084', maptype: 'EventClass.Id', value: 'card_viewed_test' },
            ]);
        });
        
        it('returns an empty array if the settings string is null', () => {
            const settingsString = null;
            expect(parseSettingsString(settingsString)).toEqual([]);
        });

        it('returns an empty array if the settings string is empty', () => {
            const settingsString = "";
            expect(parseSettingsString(settingsString)).toEqual([]);
        });

        it('throws an error message if the settings string is not a valid JSON', () => {
            const settingsString = "not a valid JSON";
            expect(() => parseSettingsString(settingsString)).toThrow('Settings string contains invalid JSON');
        });
    });

    describe('#obfuscateData', () => {
        describe('primitives', () => {
            it('should replace string values with "string"', () => {
                expect(obfuscateData('user@email.com')).toBe('string');
                expect(obfuscateData('John Doe')).toBe('string');
                expect(obfuscateData('')).toBe('string');
            });

            it('should replace number values with "number"', () => {
                expect(obfuscateData(42)).toBe('number');
                expect(obfuscateData(0)).toBe('number');
                expect(obfuscateData(-123.456)).toBe('number');
                expect(obfuscateData(NaN)).toBe('number');
                expect(obfuscateData(Infinity)).toBe('number');
            });

            it('should replace boolean values with "boolean"', () => {
                expect(obfuscateData(true)).toBe('boolean');
                expect(obfuscateData(false)).toBe('boolean');
            });

            it('should preserve null', () => {
                expect(obfuscateData(null)).toBe(null);
            });

            it('should preserve undefined', () => {
                expect(obfuscateData(undefined)).toBe(undefined);
            });

            it('should replace function values with "function"', () => {
                const fn = () => {};
                expect(obfuscateData(fn)).toBe('function');
            });
        });

        describe('objects', () => {
            it('should obfuscate flat objects', () => {
                const input = {
                    email: 'user@email.com',
                    age: 30,
                    verified: true,
                };

                expect(obfuscateData(input)).toEqual({
                    email: 'string',
                    age: 'number',
                    verified: 'boolean',
                });
            });

            it('should recursively obfuscate nested objects', () => {
                const input = {
                    user: {
                        name: 'John Doe',
                        age: 30,
                        address: {
                            street: '123 Main St',
                            city: 'Springfield',
                        },
                    },
                };

                expect(obfuscateData(input)).toEqual({
                    user: {
                        name: 'string',
                        age: 'number',
                        address: {
                            street: 'string',
                            city: 'string',
                        },
                    },
                });
            });

            it('should preserve null values in objects', () => {
                const input = {
                    name: 'John',
                    metadata: null,
                    age: 30,
                };

                expect(obfuscateData(input)).toEqual({
                    name: 'string',
                    metadata: null,
                    age: 'number',
                });
            });

            it('should handle empty objects', () => {
                expect(obfuscateData({})).toEqual({});
            });
        });

        describe('arrays', () => {
            it('should obfuscate arrays of primitives', () => {
                expect(obfuscateData(['premium', 'verified'])).toEqual(['string', 'string']);
                expect(obfuscateData([1, 2, 3])).toEqual(['number', 'number', 'number']);
                expect(obfuscateData([true, false])).toEqual(['boolean', 'boolean']);
            });

            it('should obfuscate arrays of objects', () => {
                const input = [
                    { id: 123, name: 'Product A' },
                    { id: 456, name: 'Product B' },
                ];

                expect(obfuscateData(input)).toEqual([
                    { id: 'number', name: 'string' },
                    { id: 'number', name: 'string' },
                ]);
            });

            it('should handle arrays with mixed types', () => {
                const input = ['text', 42, true, null, undefined];

                expect(obfuscateData(input)).toEqual(['string', 'number', 'boolean', null, undefined]);
            });

            it('should recursively obfuscate nested arrays', () => {
                const input = [
                    ['a', 'b'],
                    ['c', 'd'],
                ];

                expect(obfuscateData(input)).toEqual([
                    ['string', 'string'],
                    ['string', 'string'],
                ]);
            });

            it('should handle empty arrays', () => {
                expect(obfuscateData([])).toEqual([]);
            });
        });

        describe('complex nested structures', () => {
            it('should obfuscate complex event-like structures', () => {
                const input = {
                    eventName: 'purchase',
                    user: {
                        email: 'user@email.com',
                        age: 30,
                        verified: true,
                        metadata: null,
                    },
                    tags: ['premium', 'verified'],
                    items: [
                        { id: 123, name: 'Product A', price: 29.99 },
                        { id: 456, name: 'Product B', price: 49.99 },
                    ],
                };

                expect(obfuscateData(input)).toEqual({
                    eventName: 'string',
                    user: {
                        email: 'string',
                        age: 'number',
                        verified: 'boolean',
                        metadata: null,
                    },
                    tags: ['string', 'string'],
                    items: [
                        { id: 'number', name: 'string', price: 'number' },
                        { id: 'number', name: 'string', price: 'number' },
                    ],
                });
            });

            it('should handle objects with arrays of nested objects', () => {
                const input = {
                    users: [
                        {
                            name: 'John',
                            contacts: [
                                { type: 'email', value: 'john@email.com' },
                                { type: 'phone', value: '555-1234' },
                            ],
                        },
                        {
                            name: 'Jane',
                            contacts: [
                                { type: 'email', value: 'jane@email.com' },
                            ],
                        },
                    ],
                };

                expect(obfuscateData(input)).toEqual({
                    users: [
                        {
                            name: 'string',
                            contacts: [
                                { type: 'string', value: 'string' },
                                { type: 'string', value: 'string' },
                            ],
                        },
                        {
                            name: 'string',
                            contacts: [
                                { type: 'string', value: 'string' },
                            ],
                        },
                    ],
                });
            });
        });

        describe('edge cases', () => {
            it('should handle objects with special values', () => {
                const input = {
                    nan: NaN,
                    infinity: Infinity,
                    negativeInfinity: -Infinity,
                };

                expect(obfuscateData(input)).toEqual({
                    nan: 'number',
                    infinity: 'number',
                    negativeInfinity: 'number',
                });
            });

            it('should not mutate the original object', () => {
                const input = {
                    email: 'user@email.com',
                    age: 30,
                };

                const original = { ...input };
                obfuscateData(input);

                expect(input).toEqual(original);
            });

            it('should not mutate the original array', () => {
                const input = ['test', 123, true];
                const original = [...input];

                obfuscateData(input);

                expect(input).toEqual(original);
            });
        });
    });

    describe('#obfuscateDevData', () => {
        it('returns data as-is when isDevelopmentMode is true', () => {
            expect(obfuscateDevData('sensitive', true)).toBe('sensitive');
            expect(obfuscateDevData(42, true)).toBe(42);
            expect(obfuscateDevData(null, true)).toBe(null);
            expect(obfuscateDevData(undefined, true)).toBe(undefined);

            const obj = { email: 'user@test.com', age: 30 };
            expect(obfuscateDevData(obj, true)).toBe(obj);
            expect(obfuscateDevData(obj, true)).toEqual({ email: 'user@test.com', age: 30 });

            const arr = [1, 'two', true];
            expect(obfuscateDevData(arr, true)).toBe(arr);
            expect(obfuscateDevData(arr, true)).toEqual([1, 'two', true]);
        });

        it('returns obfuscated data when isDevelopmentMode is false', () => {
            expect(obfuscateDevData('sensitive', false)).toBe('string');
            expect(obfuscateDevData(42, false)).toBe('number');
            expect(obfuscateDevData(null, false)).toBe(null);
            expect(obfuscateDevData(undefined, false)).toBe(undefined);

            const obj = { email: 'user@test.com', age: 30 };
            expect(obfuscateDevData(obj, false)).toEqual({
                email: 'string',
                age: 'number',
            });

            expect(obfuscateDevData([1, 'two', true], false)).toEqual(['number', 'string', 'boolean']);
        });

        it('treats undefined isDevelopmentMode as false and returns obfuscated data', () => {
            expect(obfuscateDevData({ email: 'a@b.com' }, undefined)).toEqual({ email: 'string' });
        });
    });

    describe('#getErrorMessage', () => {
        it('returns Error.message for Error instances', () => {
            expect(getErrorMessage(new Error('boom'))).toBe('boom');
        });

        it('returns the string when the caught value is a string', () => {
            expect(getErrorMessage('plain string')).toBe('plain string');
        });

        it('returns .message from plain objects (e.g. fetch-mock throws)', () => {
            expect(getErrorMessage({ message: 'server error' })).toBe(
                'server error'
            );
        });

        it('returns the default fallback for other values', () => {
            expect(getErrorMessage({ code: 1 })).toBe('unknown error');
            expect(getErrorMessage({ message: 42 })).toBe('unknown error');
            expect(getErrorMessage(42)).toBe('unknown error');
            expect(getErrorMessage(null)).toBe('unknown error');
            expect(getErrorMessage(undefined)).toBe('unknown error');
        });

        it('uses a custom fallback when provided', () => {
            expect(getErrorMessage({}, 'fallback')).toBe('fallback');
        });
    });
});
